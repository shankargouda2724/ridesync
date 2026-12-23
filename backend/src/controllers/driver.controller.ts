import { Response } from 'express';
import { BookingStatus, UserRole, VehicleCategory, VerificationStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { emitToBooking, stopRideSimulation } from '../services/simulation.service';

export async function registerDriver(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = req.user!.id;
  const body = req.body as {
    licenseNumber: string;
    aadharLast4: string;
    registrationNumber: string;
    make: string;
    model: string;
    color: string;
    category: VehicleCategory;
    capacity: number;
    isElectric: boolean;
    fuelType: string;
  };

  const existing = await prisma.driver.findUnique({ where: { userId } });
  if (existing) {
    res.status(409).json({ error: 'Driver profile already exists for this account' });
    return;
  }

  await prisma.user.update({
    where: { id: userId },
    data: { role: UserRole.DRIVER },
  });

  const driver = await prisma.driver.create({
    data: {
      userId,
      licenseNumber: body.licenseNumber,
      aadharLast4: body.aadharLast4,
      documentStatusNote: 'Submitted for RideSync Demo admin verification',
      verificationStatus: VerificationStatus.PENDING,
      isDemoDriver: true,
      currentLat: 12.9716,
      currentLng: 77.5946,
      vehicles: {
        create: {
          registrationNumber: body.registrationNumber.toUpperCase(),
          make: body.make,
          model: body.model,
          color: body.color,
          category: body.category,
          capacity: body.capacity,
          isElectric: body.isElectric,
          fuelType: body.fuelType,
        },
      },
    },
    include: { vehicles: true },
  });

  res.status(201).json({
    driver,
    message: 'RideSync Demo Driver application submitted for admin verification.',
  });
}

export async function getDriverProfile(req: AuthenticatedRequest, res: Response): Promise<void> {
  const driver = await prisma.driver.findUnique({
    where: { userId: req.user!.id },
    include: {
      user: { select: { name: true, email: true, phone: true } },
      vehicles: true,
      reviews: { orderBy: { createdAt: 'desc' }, take: 10 },
    },
  });

  if (!driver) {
    res.status(404).json({ error: 'Driver profile not found. Please complete driver onboarding.' });
    return;
  }

  res.json({ driver });
}

export async function updateAvailability(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { isOnline, lat, lng } = req.body as { isOnline: boolean; lat?: number; lng?: number };
  const driver = await prisma.driver.findUnique({ where: { userId: req.user!.id } });
  if (!driver) {
    res.status(404).json({ error: 'Driver profile not found' });
    return;
  }
  if (isOnline && driver.verificationStatus !== VerificationStatus.VERIFIED) {
    res.status(403).json({
      error: 'Your driver account is pending admin verification before going online.',
    });
    return;
  }

  const updated = await prisma.driver.update({
    where: { id: driver.id },
    data: {
      isOnline,
      ...(lat !== undefined && lng !== undefined ? { currentLat: lat, currentLng: lng } : {}),
    },
  });

  res.json({ driver: updated });
}

export async function getIncomingRequests(req: AuthenticatedRequest, res: Response): Promise<void> {
  const driver = await prisma.driver.findUnique({ where: { userId: req.user!.id } });
  if (!driver) {
    res.status(404).json({ error: 'Driver profile not found' });
    return;
  }

  const openRequests = await prisma.booking.findMany({
    where: {
      status: BookingStatus.SEARCHING,
      driverId: null,
    },
    include: {
      user: { select: { name: true, phone: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 10,
  });

  const activeTrips = await prisma.booking.findMany({
    where: {
      driverId: driver.id,
      status: {
        in: [
          BookingStatus.DRIVER_ASSIGNED,
          BookingStatus.DRIVER_ARRIVING,
          BookingStatus.DRIVER_ARRIVED,
          BookingStatus.RIDE_STARTED,
          BookingStatus.IN_PROGRESS,
        ],
      },
    },
    include: { user: { select: { name: true, phone: true } } },
    orderBy: { createdAt: 'desc' },
  });

  res.json({ openRequests, activeTrips });
}

export async function acceptRide(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { bookingId } = req.body as { bookingId: string };
  const driver = await prisma.driver.findUnique({
    where: { userId: req.user!.id },
    include: { user: { select: { name: true, phone: true } }, vehicles: true },
  });
  if (!driver) {
    res.status(404).json({ error: 'Driver profile not found' });
    return;
  }

  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking || booking.status !== BookingStatus.SEARCHING) {
    res.status(400).json({ error: 'Ride request is no longer available' });
    return;
  }

  stopRideSimulation(bookingId);

  const updated = await prisma.booking.update({
    where: { id: bookingId },
    data: {
      driverId: driver.id,
      status: BookingStatus.DRIVER_ASSIGNED,
      statusHistory: {
        create: {
          status: BookingStatus.DRIVER_ASSIGNED,
          note: `Accepted by RideSync demo driver ${driver.user.name}`,
          lat: driver.currentLat,
          lng: driver.currentLng,
        },
      },
    },
    include: {
      user: { select: { name: true, phone: true } },
      driver: { include: { user: { select: { name: true, phone: true } }, vehicles: true } },
    },
  });

  emitToBooking(bookingId, 'ride:status', {
    bookingId,
    status: BookingStatus.DRIVER_ASSIGNED,
    driver: updated.driver,
    etaMins: 4,
    isDemo: true,
  });

  res.json({ booking: updated });
}

export async function rejectRide(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { bookingId } = req.body as { bookingId: string };
  res.json({ rejected: true, bookingId });
}

export async function updateRideStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { bookingId, status, otp } = req.body as {
    bookingId: string;
    status: BookingStatus;
    otp?: string;
  };

  const driver = await prisma.driver.findUnique({ where: { userId: req.user!.id } });
  if (!driver) {
    res.status(404).json({ error: 'Driver profile not found' });
    return;
  }

  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking || booking.driverId !== driver.id) {
    res.status(404).json({ error: 'Assigned trip not found' });
    return;
  }

  if (status === BookingStatus.RIDE_STARTED) {
    if (!otp || otp !== booking.rideOtp) {
      res.status(400).json({ error: 'Invalid passenger trip verification OTP' });
      return;
    }
  }

  const updated = await prisma.booking.update({
    where: { id: bookingId },
    data: {
      status,
      ...(status === BookingStatus.COMPLETED
        ? { completedAt: new Date(), paymentStatus: 'PAID' }
        : {}),
      statusHistory: {
        create: {
          status,
          note: `Updated by driver to ${status.replace('_', ' ')}`,
          lat: status === BookingStatus.COMPLETED ? booking.dropLat : driver.currentLat,
          lng: status === BookingStatus.COMPLETED ? booking.dropLng : driver.currentLng,
        },
      },
    },
  });

  if (status === BookingStatus.COMPLETED) {
    await prisma.driver.update({
      where: { id: driver.id },
      data: {
        totalTrips: { increment: 1 },
        totalEarnings: { increment: Number((booking.finalFare * 0.85).toFixed(2)) },
      },
    });
  }

  emitToBooking(bookingId, 'ride:status', {
    bookingId,
    status,
    isDemo: true,
  });

  res.json({ booking: updated });
}

export async function getEarningsAndHistory(req: AuthenticatedRequest, res: Response): Promise<void> {
  const driver = await prisma.driver.findUnique({ where: { userId: req.user!.id } });
  if (!driver) {
    res.status(404).json({ error: 'Driver profile not found' });
    return;
  }

  const trips = await prisma.booking.findMany({
    where: { driverId: driver.id },
    include: { user: { select: { name: true } }, review: true },
    orderBy: { createdAt: 'desc' },
    take: 30,
  });

  const completed = trips.filter((t) => t.status === BookingStatus.COMPLETED);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const dailyEarnings = completed
    .filter((t) => t.completedAt && t.completedAt >= today)
    .reduce((acc, t) => acc + t.finalFare * 0.85, 0);

  const monthlyEarnings = completed.reduce((acc, t) => acc + t.finalFare * 0.85, 0);

  res.json({
    summary: {
      totalTrips: driver.totalTrips,
      totalEarnings: Math.round(driver.totalEarnings),
      dailyEarnings: Math.round(dailyEarnings),
      monthlyEarnings: Math.round(monthlyEarnings),
      rating: driver.rating,
    },
    trips,
  });
}
