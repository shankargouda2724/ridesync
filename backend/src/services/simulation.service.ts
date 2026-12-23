import { BookingStatus } from '@prisma/client';
import { Server as SocketIOServer } from 'socket.io';
import { prisma } from '../config/prisma';
import { calculateMultiStopRouteMetrics } from '../utils/geo';

let ioRef: SocketIOServer | null = null;
const activeSimulations = new Map<string, NodeJS.Timeout[]>();

export function registerSocketServer(io: SocketIOServer): void {
  ioRef = io;

  io.on('connection', (socket) => {
    socket.on('join:booking', (bookingId: string) => {
      if (bookingId) socket.join(`booking:${bookingId}`);
    });

    socket.on('leave:booking', (bookingId: string) => {
      if (bookingId) socket.leave(`booking:${bookingId}`);
    });

    socket.on('join:driver', (driverId: string) => {
      if (driverId) {
        socket.join(`driver:${driverId}`);
        socket.join('drivers:online');
      }
    });

    socket.on('join:user', (userId: string) => {
      if (userId) socket.join(`user:${userId}`);
    });
  });
}

export function emitToBooking(bookingId: string, event: string, payload: unknown): void {
  ioRef?.to(`booking:${bookingId}`).emit(event, payload);
}

export function emitToUser(userId: string, event: string, payload: unknown): void {
  ioRef?.to(`user:${userId}`).emit(event, payload);
}

export function emitToDrivers(event: string, payload: unknown): void {
  ioRef?.to('drivers:online').emit(event, payload);
}

export function stopRideSimulation(bookingId: string): void {
  const timers = activeSimulations.get(bookingId);
  if (timers) {
    timers.forEach(clearTimeout);
    activeSimulations.delete(bookingId);
  }
}

/**
 * Simulates progressive driver assignment, arrival, trip progress along route polyline,
 * and completion for RideSync Demo Mode bookings.
 */
export function startDemoRideSimulation(bookingId: string): void {
  stopRideSimulation(bookingId);
  if (process.env.NODE_ENV === 'test') return;

  const timers: NodeJS.Timeout[] = [];

  const scheduleStep = (delayMs: number, fn: () => Promise<void>) => {
    const t = setTimeout(() => {
      fn().catch((err) => console.error('[Simulation Error]', err));
    }, delayMs);
    timers.push(t);
  };

  scheduleStep(2500, async () => {
    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking || booking.status === BookingStatus.CANCELLED || booking.status === BookingStatus.COMPLETED) {
      return;
    }

    let driverId = booking.driverId;
    if (!driverId) {
      const driver = await prisma.driver.findFirst({
        where: { verificationStatus: 'VERIFIED', isOnline: true },
        include: { user: { select: { name: true, phone: true } }, vehicles: true },
      });
      if (driver) driverId = driver.id;
    }

    const updated = await prisma.booking.update({
      where: { id: bookingId },
      data: {
        driverId,
        status: BookingStatus.DRIVER_ASSIGNED,
        statusHistory: {
          create: {
            status: BookingStatus.DRIVER_ASSIGNED,
            note: 'Demo driver assigned to your trip',
            lat: booking.pickupLat + 0.008,
            lng: booking.pickupLng - 0.006,
          },
        },
      },
      include: {
        driver: { include: { user: { select: { name: true, phone: true } }, vehicles: true } },
      },
    });

    emitToBooking(bookingId, 'ride:status', {
      bookingId,
      status: updated.status,
      driver: updated.driver,
      etaMins: 3,
      driverLocation: { lat: booking.pickupLat + 0.008, lng: booking.pickupLng - 0.006 },
      isDemo: true,
    });
  });

  scheduleStep(5500, async () => {
    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking || booking.status === BookingStatus.CANCELLED) return;

    await prisma.booking.update({
      where: { id: bookingId },
      data: {
        status: BookingStatus.DRIVER_ARRIVING,
        statusHistory: {
          create: {
            status: BookingStatus.DRIVER_ARRIVING,
            note: 'Driver is 400m away from pickup',
            lat: booking.pickupLat + 0.003,
            lng: booking.pickupLng - 0.002,
          },
        },
      },
    });

    emitToBooking(bookingId, 'ride:status', {
      bookingId,
      status: BookingStatus.DRIVER_ARRIVING,
      etaMins: 1,
      driverLocation: { lat: booking.pickupLat + 0.003, lng: booking.pickupLng - 0.002 },
      isDemo: true,
    });
  });

  scheduleStep(8500, async () => {
    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking || booking.status === BookingStatus.CANCELLED) return;

    await prisma.booking.update({
      where: { id: bookingId },
      data: {
        status: BookingStatus.DRIVER_ARRIVED,
        statusHistory: {
          create: {
            status: BookingStatus.DRIVER_ARRIVED,
            note: `Driver arrived at pickup. Share OTP ${booking.rideOtp} to start trip.`,
            lat: booking.pickupLat,
            lng: booking.pickupLng,
          },
        },
      },
    });

    emitToBooking(bookingId, 'ride:status', {
      bookingId,
      status: BookingStatus.DRIVER_ARRIVED,
      etaMins: 0,
      driverLocation: { lat: booking.pickupLat, lng: booking.pickupLng },
      isDemo: true,
    });
  });

  scheduleStep(12000, async () => {
    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking || booking.status === BookingStatus.CANCELLED) return;

    await prisma.booking.update({
      where: { id: bookingId },
      data: {
        status: BookingStatus.RIDE_STARTED,
        statusHistory: {
          create: {
            status: BookingStatus.RIDE_STARTED,
            note: 'OTP verified (Demo). Trip started towards destination.',
            lat: booking.pickupLat,
            lng: booking.pickupLng,
          },
        },
      },
    });

    emitToBooking(bookingId, 'ride:status', {
      bookingId,
      status: BookingStatus.RIDE_STARTED,
      etaMins: booking.estimatedDurationMins,
      driverLocation: { lat: booking.pickupLat, lng: booking.pickupLng },
      isDemo: true,
    });
  });

  // Stream 4 intermediate IN_PROGRESS GPS ticks along polyline
  for (let step = 1; step <= 4; step++) {
    scheduleStep(12000 + step * 3500, async () => {
      const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
      if (!booking || booking.status === BookingStatus.CANCELLED || booking.status === BookingStatus.COMPLETED) {
        return;
      }

      const route = calculateMultiStopRouteMetrics([
        { lat: booking.pickupLat, lng: booking.pickupLng },
        { lat: booking.dropLat, lng: booking.dropLng },
      ]);
      const idx = Math.min(
        route.polyline.length - 1,
        Math.floor((step / 5) * route.polyline.length)
      );
      const [lat, lng] = route.polyline[idx];

      if (step === 1) {
        await prisma.booking.update({
          where: { id: bookingId },
          data: {
            status: BookingStatus.IN_PROGRESS,
            statusHistory: {
              create: {
                status: BookingStatus.IN_PROGRESS,
                note: 'En route to destination',
                lat,
                lng,
              },
            },
          },
        });
      }

      emitToBooking(bookingId, 'ride:location', {
        bookingId,
        status: BookingStatus.IN_PROGRESS,
        etaMins: Math.max(1, Math.round(booking.estimatedDurationMins * (1 - step / 5))),
        driverLocation: { lat, lng },
        progressPercent: step * 20,
        isDemo: true,
      });
    });
  }

  scheduleStep(29500, async () => {
    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking || booking.status === BookingStatus.CANCELLED || booking.status === BookingStatus.COMPLETED) {
      return;
    }

    await prisma.booking.update({
      where: { id: bookingId },
      data: {
        status: BookingStatus.COMPLETED,
        paymentStatus: 'PAID',
        completedAt: new Date(),
        statusHistory: {
          create: {
            status: BookingStatus.COMPLETED,
            note: 'Arrived at destination. Trip completed.',
            lat: booking.dropLat,
            lng: booking.dropLng,
          },
        },
      },
    });

    if (booking.driverId) {
      await prisma.driver.update({
        where: { id: booking.driverId },
        data: {
          totalTrips: { increment: 1 },
          totalEarnings: { increment: Number((booking.finalFare * 0.85).toFixed(2)) },
        },
      });
    }

    emitToBooking(bookingId, 'ride:status', {
      bookingId,
      status: BookingStatus.COMPLETED,
      etaMins: 0,
      driverLocation: { lat: booking.dropLat, lng: booking.dropLng },
      isDemo: true,
    });

    stopRideSimulation(bookingId);
  });

  activeSimulations.set(bookingId, timers);
}
