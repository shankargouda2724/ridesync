import { Response } from 'express';
import { ProviderMode, TicketStatus, VerificationStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { getActiveAppMode } from '../providers/orchestrator';
import { toCsv } from '../utils/csv';

async function logAdmin(
  adminId: string,
  action: string,
  entityType: string,
  entityId?: string,
  details?: Record<string, unknown>
) {
  await prisma.adminLog.create({
    data: { adminId, action, entityType, entityId, details: details as object },
  });
}

export async function getDashboard(req: AuthenticatedRequest, res: Response): Promise<void> {
  const [
    totalUsers,
    totalDrivers,
    totalBookings,
    activeRides,
    completedRides,
    cancelledRides,
    bookings,
    popularLocations,
    mode,
  ] = await Promise.all([
    prisma.user.count({ where: { isDeleted: false } }),
    prisma.driver.count(),
    prisma.booking.count(),
    prisma.booking.count({
      where: {
        status: {
          in: ['SEARCHING', 'DRIVER_ASSIGNED', 'DRIVER_ARRIVING', 'DRIVER_ARRIVED', 'RIDE_STARTED', 'IN_PROGRESS'],
        },
      },
    }),
    prisma.booking.count({ where: { status: 'COMPLETED' } }),
    prisma.booking.count({ where: { status: 'CANCELLED' } }),
    prisma.booking.findMany({
      select: {
        providerCode: true,
        vehicleCategory: true,
        finalFare: true,
        status: true,
        createdAt: true,
      },
    }),
    prisma.location.findMany({
      where: { isPopular: true },
      orderBy: { searchCount: 'desc' },
      take: 6,
      select: { name: true, area: true, city: true, searchCount: true },
    }),
    getActiveAppMode(),
  ]);

  const totalRevenue = bookings
    .filter((b) => b.status === 'COMPLETED')
    .reduce((acc, b) => acc + b.finalFare, 0);

  const providerMap = new Map<string, { provider: string; bookings: number; revenue: number }>();
  const categoryMap = new Map<string, { category: string; count: number }>();

  for (const b of bookings) {
    const p = providerMap.get(b.providerCode) ?? {
      provider: b.providerCode,
      bookings: 0,
      revenue: 0,
    };
    p.bookings += 1;
    if (b.status === 'COMPLETED') p.revenue += Math.round(b.finalFare);
    providerMap.set(b.providerCode, p);

    const c = categoryMap.get(b.vehicleCategory) ?? { category: b.vehicleCategory, count: 0 };
    c.count += 1;
    categoryMap.set(b.vehicleCategory, c);
  }

  res.json({
    mode,
    kpis: {
      totalUsers,
      totalDrivers,
      totalBookings,
      activeRides,
      completedRides,
      cancelledRides,
      totalRevenue: Math.round(totalRevenue),
    },
    providerStats: Array.from(providerMap.values()),
    vehicleCategoryStats: Array.from(categoryMap.values()),
    popularDestinations: popularLocations,
  });
}

export async function listUsers(req: AuthenticatedRequest, res: Response): Promise<void> {
  const q = (req.query.q as string) || '';
  const users = await prisma.user.findMany({
    where: {
      isDeleted: false,
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { email: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      emailVerified: true,
      isBlocked: true,
      walletBalance: true,
      createdAt: true,
      _count: { select: { bookings: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ users });
}

export async function toggleBlockUser(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { isBlocked } = req.body as { isBlocked: boolean };
  const user = await prisma.user.update({
    where: { id: String(req.params.id) },
    data: { isBlocked },
    select: { id: true, name: true, email: true, isBlocked: true },
  });
  await logAdmin(req.user!.id, isBlocked ? 'BLOCK_USER' : 'UNBLOCK_USER', 'USER', user.id);
  res.json({ user });
}

export async function listDrivers(_req: AuthenticatedRequest, res: Response): Promise<void> {
  const drivers = await prisma.driver.findMany({
    include: {
      user: { select: { name: true, email: true, phone: true } },
      vehicles: true,
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ drivers });
}

export async function verifyDriver(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { verificationStatus, note } = req.body as {
    verificationStatus: VerificationStatus;
    note?: string;
  };
  const driver = await prisma.driver.update({
    where: { id: String(req.params.id) },
    data: {
      verificationStatus,
      documentStatusNote: note,
    },
    include: { user: { select: { name: true, email: true } }, vehicles: true },
  });
  await logAdmin(req.user!.id, `DRIVER_${verificationStatus}`, 'DRIVER', driver.id, { note });
  res.json({ driver });
}

export async function listBookings(req: AuthenticatedRequest, res: Response): Promise<void> {
  const status = req.query.status as string | undefined;
  const fromDate = req.query.fromDate as string | undefined;
  const toDate = req.query.toDate as string | undefined;

  const createdAtFilter: { gte?: Date; lte?: Date } = {};
  if (fromDate) createdAtFilter.gte = new Date(fromDate);
  if (toDate) {
    const end = new Date(toDate);
    end.setHours(23, 59, 59, 999);
    createdAtFilter.lte = end;
  }

  const bookings = await prisma.booking.findMany({
    where: {
      ...(status ? { status: status as never } : {}),
      ...(fromDate || toDate ? { createdAt: createdAtFilter } : {}),
    },
    include: {
      user: { select: { name: true, email: true } },
      driver: { include: { user: { select: { name: true } } } },
    },
    orderBy: { createdAt: 'desc' },
    take: 150,
  });
  res.json({ bookings });
}

export async function exportBookingsCsv(req: AuthenticatedRequest, res: Response): Promise<void> {
  const status = req.query.status as string | undefined;
  const fromDate = req.query.fromDate as string | undefined;
  const toDate = req.query.toDate as string | undefined;
  const createdAtFilter: { gte?: Date; lte?: Date } = {};
  if (fromDate) createdAtFilter.gte = new Date(fromDate);
  if (toDate) {
    const end = new Date(toDate);
    end.setHours(23, 59, 59, 999);
    createdAtFilter.lte = end;
  }

  const bookings = await prisma.booking.findMany({
    where: {
      ...(status ? { status: status as never } : {}),
      ...(fromDate || toDate ? { createdAt: createdAtFilter } : {}),
    },
    include: { user: { select: { email: true } } },
    orderBy: { createdAt: 'desc' },
  });

  const rows = bookings.map((b) => ({
    bookingCode: b.bookingCode,
    passengerEmail: b.user.email,
    provider: b.providerCode,
    vehicle: b.vehicleName,
    category: b.vehicleCategory,
    pickup: b.pickupAddress,
    drop: b.dropAddress,
    distanceKm: b.distanceKm,
    finalFareINR: b.finalFare,
    status: b.status,
    paymentMethod: b.paymentMethod,
    paymentStatus: b.paymentStatus,
    createdAt: b.createdAt.toISOString(),
  }));

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="ridesync-bookings.csv"');
  res.send(toCsv(rows));
}

export async function listProvidersAdmin(_req: AuthenticatedRequest, res: Response): Promise<void> {
  const providers = await prisma.provider.findMany({
    include: { capabilities: { orderBy: { baseFare: 'asc' } } },
    orderBy: { name: 'asc' },
  });
  res.json({ providers });
}

export async function updateProviderAdmin(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { isEnabled, mode } = req.body as { isEnabled?: boolean; mode?: ProviderMode };
  const provider = await prisma.provider.update({
    where: { id: String(req.params.id) },
    data: {
      ...(isEnabled !== undefined ? { isEnabled } : {}),
      ...(mode !== undefined ? { mode } : {}),
    },
  });
  await logAdmin(req.user!.id, 'UPDATE_PROVIDER', 'PROVIDER', provider.id, { isEnabled, mode });
  res.json({ provider });
}

export async function updateCapabilityFare(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { baseFare, perKmRate, minFare, isAvailable } = req.body as {
    baseFare?: number;
    perKmRate?: number;
    minFare?: number;
    isAvailable?: boolean;
  };
  const capability = await prisma.providerCapability.update({
    where: { id: String(req.params.capId) },
    data: {
      ...(baseFare !== undefined ? { baseFare } : {}),
      ...(perKmRate !== undefined ? { perKmRate } : {}),
      ...(minFare !== undefined ? { minFare } : {}),
      ...(isAvailable !== undefined ? { isAvailable } : {}),
    },
  });
  await logAdmin(req.user!.id, 'UPDATE_FARE_CONFIG', 'CAPABILITY', capability.id, req.body);
  res.json({ capability });
}

export async function listCouponsAdmin(_req: AuthenticatedRequest, res: Response): Promise<void> {
  const coupons = await prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } });
  res.json({ coupons });
}

export async function createCouponAdmin(req: AuthenticatedRequest, res: Response): Promise<void> {
  const body = req.body;
  const coupon = await prisma.coupon.create({
    data: {
      ...body,
      code: body.code.toUpperCase(),
      validUntil: new Date(body.validUntil),
    },
  });
  await logAdmin(req.user!.id, 'CREATE_COUPON', 'COUPON', coupon.id, { code: coupon.code });
  res.status(201).json({ coupon });
}

export async function toggleCouponAdmin(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { isActive } = req.body as { isActive: boolean };
  const coupon = await prisma.coupon.update({
    where: { id: String(req.params.id) },
    data: { isActive },
  });
  res.json({ coupon });
}

export async function listTicketsAdmin(_req: AuthenticatedRequest, res: Response): Promise<void> {
  const tickets = await prisma.supportTicket.findMany({
    include: {
      user: { select: { name: true, email: true } },
      booking: { select: { bookingCode: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ tickets });
}

export async function replyTicketAdmin(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { status, adminReply } = req.body as { status: TicketStatus; adminReply: string };
  const ticket = await prisma.supportTicket.update({
    where: { id: String(req.params.id) },
    data: { status, adminReply },
  });
  await logAdmin(req.user!.id, 'UPDATE_TICKET', 'SUPPORT_TICKET', ticket.id, { status });
  res.json({ ticket });
}

export async function listReviewsAdmin(_req: AuthenticatedRequest, res: Response): Promise<void> {
  const reviews = await prisma.review.findMany({
    include: {
      user: { select: { name: true, email: true } },
      booking: { select: { bookingCode: true, providerCode: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ reviews });
}

export async function toggleFlagReview(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { isFlagged } = req.body as { isFlagged: boolean };
  const review = await prisma.review.update({
    where: { id: String(req.params.id) },
    data: { isFlagged },
  });
  res.json({ review });
}

export async function listAdminLogs(_req: AuthenticatedRequest, res: Response): Promise<void> {
  const logs = await prisma.adminLog.findMany({
    include: { admin: { select: { name: true, email: true } } },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  res.json({ logs });
}

export async function getSettings(_req: AuthenticatedRequest, res: Response): Promise<void> {
  const mode = await getActiveAppMode();
  res.json({ appMode: mode });
}

export async function updateSettings(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { appMode } = req.body as { appMode: ProviderMode };
  await prisma.systemSetting.upsert({
    where: { key: 'APP_MODE' },
    update: { value: appMode },
    create: { key: 'APP_MODE', value: appMode },
  });
  await prisma.provider.updateMany({ data: { mode: appMode } });
  await logAdmin(req.user!.id, 'CHANGE_APP_MODE', 'SYSTEM', 'APP_MODE', { appMode });
  res.json({ appMode, message: `System switched to ${appMode} MODE` });
}
