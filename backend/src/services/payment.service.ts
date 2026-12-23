import crypto from 'crypto';
import Razorpay from 'razorpay';
import { PaymentMethod, PaymentStatus } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../config/prisma';

function getRazorpayClient(): Razorpay | null {
  if (env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET) {
    return new Razorpay({
      key_id: env.RAZORPAY_KEY_ID,
      key_secret: env.RAZORPAY_KEY_SECRET,
    });
  }
  return null;
}

export async function createPaymentOrder(params: {
  bookingId: string;
  userId: string;
  method: PaymentMethod;
}) {
  const booking = await prisma.booking.findUnique({ where: { id: params.bookingId } });
  if (!booking) throw new Error('Booking not found');
  if (booking.userId !== params.userId) throw new Error('Unauthorized booking payment');

  const amountPaise = Math.round(booking.finalFare * 100);
  const rzp = getRazorpayClient();

  if (rzp) {
    const order = await rzp.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt: booking.bookingCode,
      notes: { bookingId: booking.id, mode: 'TEST' },
    });

    const payment = await prisma.payment.create({
      data: {
        bookingId: booking.id,
        userId: params.userId,
        amount: booking.finalFare,
        method: params.method,
        status: PaymentStatus.CREATED,
        razorpayOrderId: order.id,
        isDemo: false,
      },
    });

    return {
      payment,
      orderId: order.id,
      amount: amountPaise,
      currency: 'INR',
      keyId: env.RAZORPAY_KEY_ID,
      isSimulated: false,
    };
  }

  // Demo Test-Mode Order Simulation
  const demoOrderId = `order_demo_${crypto.randomBytes(6).toString('hex')}`;
  const payment = await prisma.payment.create({
    data: {
      bookingId: booking.id,
      userId: params.userId,
      amount: booking.finalFare,
      method: params.method,
      status: PaymentStatus.CREATED,
      razorpayOrderId: demoOrderId,
      isDemo: true,
      metadata: { note: 'RideSync Razorpay Test-Mode Simulation' },
    },
  });

  return {
    payment,
    orderId: demoOrderId,
    amount: amountPaise,
    currency: 'INR',
    keyId: 'rzp_test_ridesync_demo',
    isSimulated: true,
  };
}

export async function verifyAndCapturePayment(params: {
  bookingId: string;
  userId: string;
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  method: PaymentMethod;
  upiId?: string;
}) {
  const paymentRecord = await prisma.payment.findUnique({
    where: { razorpayOrderId: params.razorpayOrderId },
  });

  if (!paymentRecord || paymentRecord.userId !== params.userId) {
    throw new Error('Payment order not found');
  }

  if (params.method === PaymentMethod.WALLET) {
    const user = await prisma.user.findUnique({ where: { id: params.userId } });
    if (!user || user.walletBalance < paymentRecord.amount) {
      throw new Error('Insufficient RideSync Demo Wallet balance');
    }
    await prisma.user.update({
      where: { id: params.userId },
      data: { walletBalance: { decrement: paymentRecord.amount } },
    });
  }

  const secret = env.RAZORPAY_KEY_SECRET || 'ridesync_demo_razorpay_secret';
  const paymentId =
    params.razorpayPaymentId || `pay_demo_${crypto.randomBytes(6).toString('hex')}`;

  // Always retrieve order_id from the server-stored payment record (never trust client order_id alone)
  const serverOrderId = paymentRecord.razorpayOrderId;
  if (!serverOrderId) {
    throw new Error('Server order ID missing for payment record');
  }

  if (!paymentRecord.isDemo && env.RAZORPAY_KEY_SECRET) {
    const expected = crypto
      .createHmac('sha256', secret)
      .update(`${serverOrderId}|${paymentId}`)
      .digest('hex');

    if (!params.razorpaySignature || expected !== params.razorpaySignature) {
      await prisma.payment.update({
        where: { id: paymentRecord.id },
        data: { status: PaymentStatus.FAILED },
      });
      throw new Error('Invalid Razorpay payment signature');
    }
  }

  const computedSig =
    params.razorpaySignature ||
    crypto
      .createHmac('sha256', secret)
      .update(`${serverOrderId}|${paymentId}`)
      .digest('hex');

  const updatedPayment = await prisma.payment.update({
    where: { id: paymentRecord.id },
    data: {
      method: params.method,
      status: params.method === PaymentMethod.CASH ? PaymentStatus.AUTHORIZED : PaymentStatus.CAPTURED,
      razorpayPaymentId: paymentId,
      razorpaySignature: computedSig,
      metadata: params.upiId ? { upiId: params.upiId } : undefined,
    },
  });

  await prisma.booking.update({
    where: { id: params.bookingId },
    data: {
      paymentMethod: params.method,
      paymentStatus: params.method === PaymentMethod.CASH ? PaymentStatus.PENDING : PaymentStatus.PAID,
    },
  });

  return updatedPayment;
}

export function verifyWebhookSignature(rawBody: string, signature: string): boolean {
  const secret = env.RAZORPAY_WEBHOOK_SECRET || 'ridesync_demo_webhook_secret';
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  return expected === signature;
}

const pendingWalletOrders = new Map<
  string,
  { userId: string; amountInr: number; isSimulated: boolean; expiresAt: number }
>();

export async function createWalletTopupOrder(userId: string, amountInr: number) {
  const amountPaise = Math.round(amountInr * 100);
  const rzp = getRazorpayClient();

  if (rzp) {
    const order = await rzp.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt: `wlt_${Date.now().toString().slice(-8)}`,
      notes: { userId, purpose: 'WALLET_TOPUP' },
    });
    pendingWalletOrders.set(order.id, {
      userId,
      amountInr,
      isSimulated: false,
      expiresAt: Date.now() + 30 * 60 * 1000,
    });
    return {
      orderId: order.id,
      amount: amountPaise,
      currency: 'INR',
      keyId: env.RAZORPAY_KEY_ID,
      isSimulated: false,
    };
  }

  const demoOrderId = `order_wlt_demo_${crypto.randomBytes(6).toString('hex')}`;
  pendingWalletOrders.set(demoOrderId, {
    userId,
    amountInr,
    isSimulated: true,
    expiresAt: Date.now() + 30 * 60 * 1000,
  });
  return {
    orderId: demoOrderId,
    amount: amountPaise,
    currency: 'INR',
    keyId: 'rzp_test_ridesync_demo',
    isSimulated: true,
  };
}

export async function verifyWalletTopupOrder(params: {
  userId: string;
  orderId: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
}) {
  const pending = pendingWalletOrders.get(params.orderId);
  if (!pending || pending.userId !== params.userId || pending.expiresAt < Date.now()) {
    throw new Error('Wallet top-up order not found or expired');
  }

  if (!pending.isSimulated && env.RAZORPAY_KEY_SECRET) {
    const expected = crypto
      .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
      .update(`${params.orderId}|${params.razorpayPaymentId || ''}`)
      .digest('hex');
    if (!params.razorpaySignature || expected !== params.razorpaySignature) {
      throw new Error('Invalid Razorpay signature for wallet top-up');
    }
  }

  pendingWalletOrders.delete(params.orderId);
  const updated = await prisma.user.update({
    where: { id: params.userId },
    data: { walletBalance: { increment: pending.amountInr } },
    select: { walletBalance: true },
  });
  return {
    walletBalance: updated.walletBalance,
    creditedAmount: pending.amountInr,
    isSimulated: pending.isSimulated,
  };
}
