import { Response } from 'express';
import { AddressLabel, NotificationType, TicketCategory, VehicleCategory } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AuthenticatedRequest } from '../middleware/auth.middleware';

export async function getProfile(req: AuthenticatedRequest, res: Response): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      emailVerified: true,
      phoneVerified: true,
      preferredLanguage: true,
      preferredPaymentMethod: true,
      walletBalance: true,
      privacyShareTrip: true,
      privacyLocationHistory: true,
      pushNotifications: true,
      emailNotifications: true,
      priceDropAlertsConsent: true,
      createdAt: true,
    },
  });
  res.json({ user });
}

export async function updateProfile(req: AuthenticatedRequest, res: Response): Promise<void> {
  const user = await prisma.user.update({
    where: { id: req.user!.id },
    data: req.body,
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      preferredLanguage: true,
      preferredPaymentMethod: true,
      walletBalance: true,
      privacyShareTrip: true,
      privacyLocationHistory: true,
      pushNotifications: true,
      emailNotifications: true,
      priceDropAlertsConsent: true,
    },
  });
  res.json({ user, message: 'Profile updated successfully' });
}

export async function deleteAccount(req: AuthenticatedRequest, res: Response): Promise<void> {
  await prisma.user.update({
    where: { id: req.user!.id },
    data: {
      isDeleted: true,
      refreshTokenHash: null,
      email: `deleted_${req.user!.id}@deleted.ridesync`,
      phone: null,
    },
  });
  res.clearCookie('refreshToken');
  res.json({ message: 'Account deleted and personal details anonymized.' });
}

export async function getSavedAddresses(req: AuthenticatedRequest, res: Response): Promise<void> {
  const addresses = await prisma.savedAddress.findMany({
    where: { userId: req.user!.id },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ addresses });
}

export async function addSavedAddress(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { label, customName, address, lat, lng } = req.body as {
    label: AddressLabel;
    customName?: string;
    address: string;
    lat: number;
    lng: number;
  };
  const saved = await prisma.savedAddress.create({
    data: { userId: req.user!.id, label, customName, address, lat, lng },
  });
  res.status(201).json({ address: saved });
}

export async function deleteSavedAddress(req: AuthenticatedRequest, res: Response): Promise<void> {
  await prisma.savedAddress.deleteMany({
    where: { id: String(req.params.id), userId: req.user!.id },
  });
  res.json({ message: 'Saved address removed' });
}

export async function getEmergencyContacts(req: AuthenticatedRequest, res: Response): Promise<void> {
  const contacts = await prisma.emergencyContact.findMany({
    where: { userId: req.user!.id },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ contacts });
}

export async function addEmergencyContact(req: AuthenticatedRequest, res: Response): Promise<void> {
  const contact = await prisma.emergencyContact.create({
    data: { userId: req.user!.id, ...req.body },
  });
  res.status(201).json({ contact });
}

export async function deleteEmergencyContact(req: AuthenticatedRequest, res: Response): Promise<void> {
  await prisma.emergencyContact.deleteMany({
    where: { id: String(req.params.id), userId: req.user!.id },
  });
  res.json({ message: 'Emergency contact removed' });
}

export async function triggerDemoSos(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { bookingId, note } = req.body as { bookingId?: string; note?: string };
  const contacts = await prisma.emergencyContact.findMany({ where: { userId: req.user!.id } });

  await prisma.notification.create({
    data: {
      userId: req.user!.id,
      title: 'SOS Safety Check Recorded (Demo)',
      message:
        `Demo SOS alert logged${bookingId ? ` for booking ${bookingId}` : ''}. ` +
        `Note: This is a RideSync demonstration feature — real emergency services (112/Police) were NOT contacted.`,
      type: NotificationType.SAFETY,
    },
  });

  res.json({
    isDemo: true,
    emergencyServicesContacted: false,
    notifiedDemoContacts: contacts.map((c) => ({ name: c.name, phone: c.phone })),
    note:
      note ||
      'Demo SOS logged. In a real emergency in India, please dial 112 directly. RideSync does not claim emergency dispatch in demo mode.',
  });
}

export async function getFavouriteRoutes(req: AuthenticatedRequest, res: Response): Promise<void> {
  const routes = await prisma.favouriteRoute.findMany({
    where: { userId: req.user!.id },
    include: { priceAlerts: true },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ routes });
}

export async function addFavouriteRoute(req: AuthenticatedRequest, res: Response): Promise<void> {
  const body = req.body as {
    name: string;
    pickupAddress: string;
    pickupLat: number;
    pickupLng: number;
    dropAddress: string;
    dropLat: number;
    dropLng: number;
    preferredCategory?: VehicleCategory;
    targetMaxFare?: number;
    priceAlertEnabled?: boolean;
  };

  const route = await prisma.favouriteRoute.create({
    data: { userId: req.user!.id, ...body },
  });

  if (body.priceAlertEnabled && body.targetMaxFare) {
    await prisma.priceAlert.create({
      data: {
        userId: req.user!.id,
        favouriteRouteId: route.id,
        targetFare: body.targetMaxFare,
        consentGiven: true,
      },
    });
  }

  res.status(201).json({ route });
}

export async function deleteFavouriteRoute(req: AuthenticatedRequest, res: Response): Promise<void> {
  await prisma.favouriteRoute.deleteMany({
    where: { id: String(req.params.id), userId: req.user!.id },
  });
  res.json({ message: 'Favourite route deleted' });
}

export async function getPriceAlerts(req: AuthenticatedRequest, res: Response): Promise<void> {
  const alerts = await prisma.priceAlert.findMany({
    where: { userId: req.user!.id },
    include: { favouriteRoute: true },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ alerts });
}

export async function deletePriceAlert(req: AuthenticatedRequest, res: Response): Promise<void> {
  await prisma.priceAlert.deleteMany({
    where: { id: String(req.params.id), userId: req.user!.id },
  });
  res.json({ message: 'Price alert removed' });
}

export async function getNotifications(req: AuthenticatedRequest, res: Response): Promise<void> {
  const notifications = await prisma.notification.findMany({
    where: { userId: req.user!.id },
    orderBy: { createdAt: 'desc' },
    take: 30,
  });
  const unreadCount = await prisma.notification.count({
    where: { userId: req.user!.id, isRead: false },
  });
  res.json({ notifications, unreadCount });
}

export async function markNotificationRead(req: AuthenticatedRequest, res: Response): Promise<void> {
  await prisma.notification.updateMany({
    where: { id: String(req.params.id), userId: req.user!.id },
    data: { isRead: true },
  });
  res.json({ message: 'Notification marked as read' });
}

export async function markAllNotificationsRead(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  await prisma.notification.updateMany({
    where: { userId: req.user!.id, isRead: false },
    data: { isRead: true },
  });
  res.json({ message: 'All notifications marked as read' });
}

export async function getPassengerStats(req: AuthenticatedRequest, res: Response): Promise<void> {
  const bookings = await prisma.booking.findMany({
    where: { userId: req.user!.id },
    orderBy: { createdAt: 'desc' },
  });

  const completed = bookings.filter((b) => b.status === 'COMPLETED');
  const cancelled = bookings.filter((b) => b.status === 'CANCELLED');
  const active = bookings.filter((b) => !['COMPLETED', 'CANCELLED'].includes(b.status));

  const totalSpent = completed.reduce((acc, b) => acc + b.finalFare, 0);
  const totalEstimatedSavings = bookings.reduce((acc, b) => acc + b.estimatedSavings, 0);
  const totalDistanceKm = completed.reduce((acc, b) => acc + b.distanceKm, 0);

  const byProvider: Record<string, number> = {};
  for (const b of bookings) {
    byProvider[b.providerCode] = (byProvider[b.providerCode] ?? 0) + 1;
  }

  res.json({
    totalTrips: bookings.length,
    completedTrips: completed.length,
    cancelledTrips: cancelled.length,
    activeTrips: active.length,
    totalSpent: Math.round(totalSpent),
    totalEstimatedSavings: Math.round(totalEstimatedSavings),
    totalDistanceKm: Number(totalDistanceKm.toFixed(1)),
    byProvider,
  });
}

export async function topupDemoWallet(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { amount } = req.body as { amount: number };
  const updated = await prisma.user.update({
    where: { id: req.user!.id },
    data: { walletBalance: { increment: amount } },
    select: { walletBalance: true },
  });
  res.json({
    walletBalance: updated.walletBalance,
    message: `Added ₹${amount} demo credits to your RideSync Wallet`,
  });
}

export async function reportSafetyIssue(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { bookingId, reason, blockDriver } = req.body as {
    bookingId?: string;
    reason: string;
    blockDriver?: boolean;
  };

  const ticketCode = `SAF-${Math.floor(1000 + Math.random() * 9000)}`;
  const ticket = await prisma.supportTicket.create({
    data: {
      ticketCode,
      userId: req.user!.id,
      bookingId: bookingId || null,
      category: TicketCategory.RIDE_COMPLAINT,
      subject: blockDriver ? 'Safety Report & Driver Block Request' : 'Safety / Trip Issue Report',
      description: reason,
      priority: 'HIGH',
    },
  });

  await prisma.notification.create({
    data: {
      userId: req.user!.id,
      title: `Safety Report Logged (${ticketCode})`,
      message: blockDriver
        ? 'Your safety report was recorded and the demo driver has been flagged from future matching.'
        : 'Your safety report was recorded with high priority.',
      type: NotificationType.SAFETY,
      link: '/support',
    },
  });

  res.status(201).json({ ticket, message: `Safety report ${ticketCode} submitted.` });
}
