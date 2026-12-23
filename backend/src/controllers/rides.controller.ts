import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { Request, Response } from 'express';
import {
  BookingStatus,
  DiscountType,
  NotificationType,
  PaymentMethod,
  PaymentStatus,
  ProviderCode,
  UserRole,
} from '@prisma/client';
import { prisma } from '../config/prisma';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import {
  compareRidesAcrossProviders,
  getActiveAppMode,
  getAdapterByCode,
} from '../providers/orchestrator';
import { calculateRoute } from '../services/location.service';
import {
  emitToBooking,
  emitToDrivers,
  startDemoRideSimulation,
  stopRideSimulation,
} from '../services/simulation.service';
import { generateBookingCode, generateOtp, generateRouteKey } from '../utils/geo';
import { generateInvoicePdf } from '../utils/invoice';
import { hashToken, signAccessToken, signRefreshToken } from '../utils/jwt';
import { normalizeIndianPhone } from './auth.controller';

export async function compareRides(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { pickup, drop, stops, scheduledFor, bypassCache, simulateFailureProvider } = req.body as {
    pickup: { address: string; lat: number; lng: number };
    drop: { address: string; lat: number; lng: number };
    stops: Array<{ address: string; lat: number; lng: number }>;
    scheduledFor?: string;
    bypassCache?: boolean;
    simulateFailureProvider?: ProviderCode;
  };

  const points = [pickup, ...(stops || []), drop].map((p) => ({ lat: p.lat, lng: p.lng }));
  const routeResult = await calculateRoute(points);
  const searchSessionId = crypto.randomUUID();

  const comparison = await compareRidesAcrossProviders(
    {
      searchSessionId,
      pickup,
      drop,
      stops,
      distanceKm: routeResult.primary.distanceKm,
      durationMins: routeResult.primary.durationMins,
      scheduledFor,
      simulateFailureProvider,
    },
    Boolean(bypassCache)
  );

  // Trigger price alerts for authenticated user if matching route drops below target
  if (req.user && comparison.quotes.length > 0) {
    const activeFares = comparison.quotes.filter((q) => q.isAvailable).map((q) => q.estimatedFare);
    if (activeFares.length > 0) {
      const bestFare = Math.min(...activeFares);
      const alerts = await prisma.priceAlert.findMany({
        where: { userId: req.user.id, isActive: true, consentGiven: true },
        include: { favouriteRoute: true },
      });
      for (const alert of alerts) {
        if (bestFare <= alert.targetFare && !alert.isTriggered) {
          await prisma.priceAlert.update({
            where: { id: alert.id },
            data: { isTriggered: true, currentBestFare: bestFare, triggeredAt: new Date() },
          });
          await prisma.notification.create({
            data: {
              userId: req.user.id,
              title: `Price Alert: ${alert.favouriteRoute.name}`,
              message: `Best fare is now INR ${bestFare} (target INR ${alert.targetFare}).`,
              type: NotificationType.PRICE_ALERT,
              link: '/compare',
            },
          });
        }
      }
    }
  }

  res.json({
    ...comparison,
    route: routeResult.primary,
    alternatives: routeResult.alternatives,
    nearbyVehicles: comparison.summary.mode === 'DEMO' ? routeResult.nearbyVehicles : [],
  });
}

async function executeRideBooking(userId: string, body: any, res: Response) {
  const mode = await getActiveAppMode();

  const provider = await prisma.provider.findUnique({
    where: { code: body.providerCode },
  });
  if (!provider) {
    res.status(404).json({ error: 'Selected ride provider not found' });
    return null;
  }

  // Coupon discount check
  let discountAmount = 0;
  let appliedCoupon: string | null = null;
  if (body.couponCode) {
    const coupon = await prisma.coupon.findUnique({
      where: { code: body.couponCode.toUpperCase() },
    });
    if (
      coupon &&
      coupon.isActive &&
      coupon.validUntil > new Date() &&
      coupon.usedCount < coupon.usageLimit &&
      body.finalFare >= coupon.minFare &&
      (!coupon.providerCode || coupon.providerCode === body.providerCode) &&
      (!coupon.vehicleCategory || coupon.vehicleCategory === body.vehicleCategory)
    ) {
      discountAmount =
        coupon.discountType === DiscountType.FLAT
          ? coupon.discountValue
          : Math.round((body.finalFare * coupon.discountValue) / 100);
      if (coupon.maxDiscount) {
        discountAmount = Math.min(discountAmount, coupon.maxDiscount);
      }
      appliedCoupon = coupon.code;
      await prisma.coupon.update({
        where: { id: coupon.id },
        data: { usedCount: { increment: 1 } },
      });
    }
  }

  const finalFare = Math.max(20, Math.round(body.finalFare - discountAmount));

  // Verify external provider adapter capability
  const adapter = getAdapterByCode(body.providerCode);
  const externalBooking = adapter
    ? await adapter.bookRide(
        {
          searchSessionId: crypto.randomUUID(),
          pickup: body.pickup,
          drop: body.drop,
          stops: body.stops,
          distanceKm: body.distanceKm,
          durationMins: body.estimatedDurationMins,
        },
        body.vehicleCategory,
        mode
      )
    : { success: true, isDemo: true, message: 'Demo booking' };

  const isExternalHandoff = mode === 'LIVE' && !externalBooking.success;

  // Wallet balance check if paying with RideSync Demo Wallet (only for direct in-app rides)
  if (!isExternalHandoff && body.paymentMethod === PaymentMethod.WALLET) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.walletBalance < finalFare) {
      res.status(400).json({ error: 'Insufficient RideSync Demo Wallet balance' });
      return null;
    }
    await prisma.user.update({
      where: { id: userId },
      data: { walletBalance: { decrement: finalFare } },
    });
  }

  const booking = await prisma.booking.create({
    data: {
      bookingCode: generateBookingCode(),
      userId,
      providerId: provider.id,
      providerCode: body.providerCode,
      vehicleCategory: body.vehicleCategory,
      vehicleName: body.vehicleName,
      pickupAddress: body.pickup.address,
      pickupLat: body.pickup.lat,
      pickupLng: body.pickup.lng,
      dropAddress: body.drop.address,
      dropLat: body.drop.lat,
      dropLng: body.drop.lng,
      distanceKm: body.distanceKm,
      estimatedDurationMins: body.estimatedDurationMins,
      status: BookingStatus.SEARCHING,
      bookingType: body.bookingType,
      scheduledFor: body.scheduledFor ? new Date(body.scheduledFor) : null,
      isForSomeoneElse: Boolean(body.isForSomeoneElse),
      riderName: body.riderName || null,
      riderPhone: body.riderPhone || null,
      driverInstructions: body.driverInstructions || null,
      baseFare: body.baseFare,
      distanceCharge: body.distanceCharge,
      timeCharge: body.timeCharge,
      surgeCharge: body.surgeCharge || 0,
      taxesAndFees: body.taxesAndFees,
      discountAmount,
      finalFare,
      estimatedSavings: body.estimatedSavings || 0,
      couponCode: appliedCoupon,
      paymentMethod: body.paymentMethod,
      paymentStatus:
        body.paymentMethod === PaymentMethod.WALLET ? PaymentStatus.PAID : PaymentStatus.PENDING,
      rideOtp: generateOtp(),
      isDemo: mode === 'DEMO',
      externalDeepLink: externalBooking.deepLinkUrl || null,
      stops: {
        create: (body.stops || []).map(
          (s: { address: string; lat: number; lng: number }, idx: number) => ({
            stopOrder: idx + 1,
            address: s.address,
            lat: s.lat,
            lng: s.lng,
          })
        ),
      },
      statusHistory: {
        create: {
          status: BookingStatus.SEARCHING,
          note: isExternalHandoff
            ? `Redirected to official ${body.providerCode.replace('_', ' ')} app/web to complete real booking`
            : mode === 'DEMO'
            ? 'Searching for nearby RideSync demo driver...'
            : 'Booking request submitted',
          lat: body.pickup.lat,
          lng: body.pickup.lng,
        },
      },
    },
    include: {
      stops: true,
      statusHistory: true,
      provider: true,
    },
  });

  await prisma.notification.create({
    data: {
      userId,
      title: `Booking Confirmed: ${booking.bookingCode}`,
      message: `${booking.providerCode.replace('_', ' ')} ${booking.vehicleName} (INR ${booking.finalFare}) is searching for a driver.`,
      type: NotificationType.BOOKING,
      link: `/track/${booking.id}`,
    },
  });

  emitToDrivers('driver:new-request', {
    bookingId: booking.id,
    bookingCode: booking.bookingCode,
    pickupAddress: booking.pickupAddress,
    dropAddress: booking.dropAddress,
    vehicleCategory: booking.vehicleCategory,
    finalFare: booking.finalFare,
    distanceKm: booking.distanceKm,
  });

  if (booking.bookingType === 'NOW' && mode === 'DEMO' && !isExternalHandoff) {
    startDemoRideSimulation(booking.id);
  }

  return { booking, isExternalHandoff, deepLinkUrl: externalBooking.deepLinkUrl };
}

export async function bookRide(req: AuthenticatedRequest, res: Response): Promise<void> {
  const result = await executeRideBooking(req.user!.id, req.body, res);
  if (!result) return;
  res.status(201).json({
    booking: result.booking,
    externalHandoffRequired: result.isExternalHandoff,
    deepLinkUrl: result.deepLinkUrl,
    message: result.isExternalHandoff
      ? 'Trip saved! Continue in the official provider page to confirm your real ride.'
      : 'Ride booked successfully',
  });
}

export async function bookRideGuest(req: Request, res: Response): Promise<void> {
  const { guestName, guestPhone, guestEmail, ...bookingBody } = req.body as {
    guestName: string;
    guestPhone: string;
    guestEmail?: string;
    [key: string]: unknown;
  };

  const normalizedPhone = normalizeIndianPhone(guestPhone);
  const digits = normalizedPhone.replace(/\D/g, '');
  const fallbackEmail = guestEmail?.toLowerCase() || `guest_${digits}@ridesync.phone`;

  let user = await prisma.user.findFirst({
    where: {
      OR: [
        { phone: normalizedPhone },
        { email: fallbackEmail },
        ...(guestEmail ? [{ email: guestEmail.toLowerCase() }] : []),
      ],
    },
  });

  if (!user) {
    try {
      user = await prisma.user.create({
        data: {
          name: guestName.trim(),
          email: fallbackEmail,
          phone: normalizedPhone,
          passwordHash: await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10),
          role: UserRole.PASSENGER,
          walletBalance: 500,
        },
      });
    } catch {
      // Handle concurrent identical guest requests safely
      user = await prisma.user.findFirst({
        where: { OR: [{ phone: normalizedPhone }, { email: fallbackEmail }] },
      });
      if (!user) throw new Error('Unable to create guest passenger session');
    }
  }

  const result = await executeRideBooking(user.id, bookingBody, res);
  if (!result) return;

  const payload = { userId: user.id, email: user.email, role: user.role };
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);
  await prisma.user.update({
    where: { id: user.id },
    data: { refreshTokenHash: hashToken(refreshToken) },
  });

  res.status(201).json({
    booking: result.booking,
    externalHandoffRequired: result.isExternalHandoff,
    deepLinkUrl: result.deepLinkUrl,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      walletBalance: user.walletBalance,
    },
    accessToken,
    refreshToken,
    message: result.isExternalHandoff
      ? 'Trip saved! Complete your real booking on the official provider page.'
      : 'Guest ride booked and session started!',
  });
}

export async function startScheduledDemoNow(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const booking = await prisma.booking.findUnique({ where: { id: String(req.params.id) } });
  if (!booking || booking.userId !== req.user!.id) {
    res.status(404).json({ error: 'Booking not found' });
    return;
  }
  if (booking.status !== BookingStatus.SEARCHING) {
    res.status(400).json({ error: 'Simulation already started or finished' });
    return;
  }
  startDemoRideSimulation(booking.id);
  res.json({ message: 'Live demo simulation started for scheduled ride' });
}

export async function getRideHistory(req: AuthenticatedRequest, res: Response): Promise<void> {
  const status = req.query.status as BookingStatus | undefined;
  const bookings = await prisma.booking.findMany({
    where: {
      userId: req.user!.id,
      ...(status ? { status } : {}),
    },
    include: {
      provider: true,
      driver: { include: { user: { select: { name: true, phone: true } }, vehicles: true } },
      review: true,
      stops: { orderBy: { stopOrder: 'asc' } },
    },
    orderBy: { createdAt: 'desc' },
  });

  res.json({ bookings });
}

export async function getBookingById(req: AuthenticatedRequest, res: Response): Promise<void> {
  const booking = await prisma.booking.findUnique({
    where: { id: String(req.params.id) },
    include: {
      provider: true,
      driver: { include: { user: { select: { name: true, phone: true, avatarUrl: true } }, vehicles: true } },
      stops: { orderBy: { stopOrder: 'asc' } },
      statusHistory: { orderBy: { timestamp: 'asc' } },
      payments: { orderBy: { createdAt: 'desc' } },
      review: true,
    },
  });

  if (!booking) {
    res.status(404).json({ error: 'Booking not found' });
    return;
  }

  if (
    booking.userId !== req.user!.id &&
    req.user!.role !== 'ADMIN' &&
    req.user!.role !== 'DRIVER'
  ) {
    res.status(403).json({ error: 'Access denied for this booking' });
    return;
  }

  res.json({ booking });
}

export async function getBookingStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
  const booking = await prisma.booking.findUnique({
    where: { id: String(req.params.id) },
    select: {
      id: true,
      bookingCode: true,
      userId: true,
      status: true,
      rideOtp: true,
      isDemo: true,
      driver: { include: { user: { select: { name: true, phone: true } }, vehicles: true } },
      statusHistory: { orderBy: { timestamp: 'desc' }, take: 5 },
    },
  });

  if (!booking) {
    res.status(404).json({ error: 'Booking not found' });
    return;
  }
  if (booking.userId !== req.user!.id && req.user!.role !== 'ADMIN') {
    res.status(403).json({ error: 'Access denied' });
    return;
  }

  res.json({ status: booking });
}

export async function cancelBooking(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { reason } = req.body as { reason: string };
  const booking = await prisma.booking.findUnique({ where: { id: String(req.params.id) } });

  if (!booking) {
    res.status(404).json({ error: 'Booking not found' });
    return;
  }
  if (booking.userId !== req.user!.id && req.user!.role !== 'ADMIN') {
    res.status(403).json({ error: 'Unauthorized to cancel this booking' });
    return;
  }
  if (booking.status === BookingStatus.COMPLETED || booking.status === BookingStatus.CANCELLED) {
    res.status(400).json({ error: `Cannot cancel booking already in ${booking.status} state` });
    return;
  }

  stopRideSimulation(booking.id);

  let paymentStatus = booking.paymentStatus;
  if (booking.paymentStatus === PaymentStatus.PAID) {
    paymentStatus = PaymentStatus.REFUNDED;
    await prisma.user.update({
      where: { id: booking.userId },
      data: { walletBalance: { increment: booking.finalFare } },
    });
    await prisma.payment.updateMany({
      where: { bookingId: booking.id, status: PaymentStatus.CAPTURED },
      data: {
        status: PaymentStatus.REFUNDED,
        refundId: `rfnd_demo_${Date.now()}`,
        refundStatus: 'PROCESSED',
      },
    });
  }

  const updated = await prisma.booking.update({
    where: { id: booking.id },
    data: {
      status: BookingStatus.CANCELLED,
      cancelledBy: req.user!.role,
      cancellationReason: reason,
      paymentStatus,
      statusHistory: {
        create: {
          status: BookingStatus.CANCELLED,
          note: `Cancelled: ${reason}`,
        },
      },
    },
  });

  emitToBooking(booking.id, 'ride:status', {
    bookingId: booking.id,
    status: BookingStatus.CANCELLED,
    reason,
  });

  res.json({ booking: updated, message: 'Ride cancelled successfully' });
}

export async function reviewBooking(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { rating, comment, tags } = req.body as {
    rating: number;
    comment?: string;
    tags: string[];
  };

  const booking = await prisma.booking.findUnique({ where: { id: String(req.params.id) } });
  if (!booking || booking.userId !== req.user!.id) {
    res.status(404).json({ error: 'Booking not found' });
    return;
  }

  const review = await prisma.review.upsert({
    where: { bookingId: booking.id },
    update: { rating, comment, tags },
    create: {
      bookingId: booking.id,
      userId: req.user!.id,
      driverId: booking.driverId,
      rating,
      comment,
      tags,
    },
  });

  if (booking.driverId) {
    const agg = await prisma.review.aggregate({
      where: { driverId: booking.driverId },
      _avg: { rating: true },
    });
    if (agg._avg.rating) {
      await prisma.driver.update({
        where: { id: booking.driverId },
        data: { rating: Number(agg._avg.rating.toFixed(2)) },
      });
    }
  }

  res.status(201).json({ review });
}

export async function downloadInvoice(req: AuthenticatedRequest, res: Response): Promise<void> {
  const booking = await prisma.booking.findUnique({
    where: { id: String(req.params.id) },
    include: {
      user: { select: { name: true, email: true, phone: true } },
      driver: { include: { user: { select: { name: true, phone: true } }, vehicles: true } },
    },
  });

  if (!booking) {
    res.status(404).json({ error: 'Booking not found' });
    return;
  }
  if (booking.userId !== req.user!.id && req.user!.role !== 'ADMIN') {
    res.status(403).json({ error: 'Access denied' });
    return;
  }

  const pdfBuffer = await generateInvoicePdf(booking);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="RideSync-${booking.bookingCode}.pdf"`);
  res.send(pdfBuffer);
}

export async function getSharedTrip(req: AuthenticatedRequest, res: Response): Promise<void> {
  const booking = await prisma.booking.findUnique({
    where: { shareToken: String(req.params.shareToken) },
    select: {
      id: true,
      bookingCode: true,
      providerCode: true,
      vehicleName: true,
      pickupAddress: true,
      pickupLat: true,
      pickupLng: true,
      dropAddress: true,
      dropLat: true,
      dropLng: true,
      status: true,
      isDemo: true,
      estimatedDurationMins: true,
      driver: {
        select: {
          rating: true,
          user: { select: { name: true } },
          vehicles: { select: { make: true, model: true, registrationNumber: true, color: true } },
        },
      },
      statusHistory: { orderBy: { timestamp: 'desc' }, take: 5 },
    },
  });

  if (!booking) {
    res.status(404).json({ error: 'Shared trip link not found or expired' });
    return;
  }
  res.json({ trip: booking });
}

export async function getFareTrends(req: AuthenticatedRequest, res: Response): Promise<void> {
  const origin = (req.query.origin as string) || '';
  const dest = (req.query.dest as string) || '';
  const routeKey = origin && dest ? generateRouteKey(origin, dest) : 'indiranagar-koramangala';

  let rows = await prisma.fareHistory.findMany({
    where: { routeKey },
    orderBy: { recordedAt: 'asc' },
    take: 40,
  });

  if (rows.length === 0) {
    rows = await prisma.fareHistory.findMany({
      where: { routeKey: 'indiranagar-koramangala' },
      orderBy: { recordedAt: 'asc' },
      take: 40,
    });
  }

  // Group into time-of-day buckets for clean multi-series chart
  const buckets = new Map<string, Record<string, number | string>>();
  for (const r of rows) {
    const label = `${String(new Date(r.recordedAt).getHours()).padStart(2, '0')}:00`;
    const entry = buckets.get(label) ?? { time: label };
    entry[r.providerCode] = Math.round(r.fare);
    buckets.set(label, entry);
  }

  res.json({
    routeKey,
    trends: Array.from(buckets.values()),
    disclaimer:
      'Historical fare trends are estimated from RideSync demo/logged quotes and are not guaranteed future prices.',
  });
}
