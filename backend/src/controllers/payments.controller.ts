import { Request, Response } from 'express';
import { PaymentMethod, PaymentStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import {
  createPaymentOrder,
  createWalletTopupOrder,
  verifyAndCapturePayment,
  verifyWalletTopupOrder,
  verifyWebhookSignature,
} from '../services/payment.service';

export async function createOrder(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { bookingId, method } = req.body as { bookingId: string; method: PaymentMethod };
  const result = await createPaymentOrder({
    bookingId,
    userId: req.user!.id,
    method,
  });
  res.status(201).json(result);
}

export async function verifyPayment(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { bookingId, razorpayOrderId, razorpayPaymentId, razorpaySignature, method, upiId } =
    req.body as {
      bookingId: string;
      razorpayOrderId: string;
      razorpayPaymentId?: string;
      razorpaySignature?: string;
      method: PaymentMethod;
      upiId?: string;
    };

  const payment = await verifyAndCapturePayment({
    bookingId,
    userId: req.user!.id,
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
    method,
    upiId,
  });

  res.json({ payment, verified: true, message: 'Payment verified and recorded' });
}

export async function webhook(req: Request, res: Response): Promise<void> {
  const signature = (req.headers['x-razorpay-signature'] as string) || '';
  const rawBody = JSON.stringify(req.body);

  if (!verifyWebhookSignature(rawBody, signature)) {
    res.status(400).json({ error: 'Invalid webhook signature' });
    return;
  }

  const event = req.body as {
    event?: string;
    payload?: {
      payment?: { entity?: { order_id?: string; id?: string } };
      order?: { entity?: { id?: string } };
    };
  };
  const orderId =
    event.payload?.payment?.entity?.order_id || event.payload?.order?.entity?.id;
  const paymentId = event.payload?.payment?.entity?.id;

  if (orderId && (event.event === 'payment.captured' || event.event === 'order.paid')) {
    await prisma.payment.updateMany({
      where: { razorpayOrderId: orderId },
      data: {
        status: PaymentStatus.CAPTURED,
        ...(paymentId ? { razorpayPaymentId: paymentId } : {}),
      },
    });
  } else if (orderId && event.event === 'payment.failed') {
    await prisma.payment.updateMany({
      where: { razorpayOrderId: orderId },
      data: {
        status: PaymentStatus.FAILED,
        ...(paymentId ? { razorpayPaymentId: paymentId } : {}),
      },
    });
  }

  res.json({ received: true });
}

export async function createWalletOrder(req: AuthenticatedRequest, res: Response): Promise<void> {
  const amount = Number(req.body?.amount ?? 500);
  if (Number.isNaN(amount) || amount < 50 || amount > 10000) {
    res.status(400).json({ error: 'Top-up amount must be between INR 50 and INR 10,000' });
    return;
  }
  const order = await createWalletTopupOrder(req.user!.id, amount);
  res.status(201).json(order);
}

export async function verifyWalletOrder(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body as {
    razorpayOrderId: string;
    razorpayPaymentId?: string;
    razorpaySignature?: string;
  };
  const result = await verifyWalletTopupOrder({
    userId: req.user!.id,
    orderId: razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
  });
  res.json({
    ...result,
    verified: true,
    message: `Added ₹${result.creditedAmount} to your RideSync Wallet`,
  });
}

export async function history(req: AuthenticatedRequest, res: Response): Promise<void> {
  const payments = await prisma.payment.findMany({
    where: { userId: req.user!.id },
    include: {
      booking: {
        select: {
          bookingCode: true,
          providerCode: true,
          vehicleName: true,
          pickupAddress: true,
          dropAddress: true,
          createdAt: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ payments });
}
