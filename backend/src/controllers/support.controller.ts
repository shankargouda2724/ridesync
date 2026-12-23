import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { AuthenticatedRequest } from '../middleware/auth.middleware';

const FAQS = [
  {
    id: 'faq-1',
    category: 'Fare Comparison',
    question: 'Are the fares shown for Uber, Ola, Rapido, and Namma Yatri real-time or demo?',
    answer:
      'In RideSync Demo Mode, fares, ETAs, and drivers are transparently simulated and labelled as Demo Estimates. When official partner API credentials are configured in Live Mode, RideSync fetches authorized provider quotes or links directly to the provider app.',
  },
  {
    id: 'faq-2',
    category: 'Bookings',
    question: 'How does RideSync calculate savings?',
    answer:
      'Savings are calculated by comparing a ride’s estimated fare against the highest and average fare of equivalent vehicle categories returned for your exact route.',
  },
  {
    id: 'faq-3',
    category: 'Payments & Refunds',
    question: 'What happens if I cancel a prepaid demo ride?',
    answer:
      'Prepaid Demo Wallet or Razorpay test-mode bookings cancelled before ride start are automatically refunded to your RideSync Demo Wallet.',
  },
  {
    id: 'faq-4',
    category: 'Safety',
    question: 'Does the SOS button call emergency services automatically?',
    answer:
      'No. In Demo Mode, the SOS button logs a safety test event and shows your saved emergency contacts. In a real emergency in India, always dial 112 directly.',
  },
  {
    id: 'faq-5',
    category: 'Drivers',
    question: 'Are RideSync drivers employees of Uber or Ola?',
    answer:
      'No. Drivers in the RideSync Driver Dashboard belong exclusively to RideSync’s independent Demo Driver module and are never represented as employees of external ride providers.',
  },
];

export async function getFaqs(_req: Request, res: Response): Promise<void> {
  res.json({ faqs: FAQS });
}

export async function listUserTickets(req: AuthenticatedRequest, res: Response): Promise<void> {
  const tickets = await prisma.supportTicket.findMany({
    where: { userId: req.user!.id },
    include: { booking: { select: { bookingCode: true } } },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ tickets });
}

export async function createTicket(req: AuthenticatedRequest, res: Response): Promise<void> {
  const body = req.body as {
    bookingId?: string;
    category: 'LOST_ITEM' | 'PAYMENT_ISSUE' | 'RIDE_COMPLAINT' | 'CANCELLATION' | 'GENERAL';
    subject: string;
    description: string;
  };

  const ticketCode = `SUP-${Math.floor(1000 + Math.random() * 9000)}`;
  const ticket = await prisma.supportTicket.create({
    data: {
      ticketCode,
      userId: req.user!.id,
      bookingId: body.bookingId || null,
      category: body.category,
      subject: body.subject,
      description: body.description,
    },
  });

  res.status(201).json({ ticket, message: `Support ticket ${ticketCode} created.` });
}

export async function chatbotReply(req: Request, res: Response): Promise<void> {
  const message = String(req.body?.message || '').toLowerCase();

  let reply =
    'I can help with fare comparison, cancellations, refunds, lost items, promo codes, or demo mode details. What would you like help with?';
  let suggestedRoute: string | undefined;

  if (message.includes('cancel') || message.includes('refund')) {
    reply =
      'You can cancel any active trip from the Live Tracking page or My Trips. Prepaid demo rides are refunded automatically to your RideSync Demo Wallet.';
    suggestedRoute = '/trips';
  } else if (message.includes('lost') || message.includes('item') || message.includes('bag') || message.includes('phone')) {
    reply =
      'For a lost item, please submit a Lost Item support ticket with your Booking ID (e.g. RS-BLR101) so our support team can assist you.';
    suggestedRoute = '/support';
  } else if (message.includes('coupon') || message.includes('promo') || message.includes('offer') || message.includes('discount')) {
    reply =
      'Try promo codes RIDESYNC50 (INR 50 off), GREEN20 (20% off EV rides), or BIKE15 (INR 15 off bike taxis) on the Booking Review page!';
    suggestedRoute = '/offers';
  } else if (message.includes('driver') || message.includes('earn') || message.includes('otp')) {
    reply =
      'RideSync includes an independent Demo Driver Dashboard. Drivers verify passengers using the 4-digit trip OTP before starting a ride.';
    suggestedRoute = '/driver';
  } else if (message.includes('demo') || message.includes('live') || message.includes('api')) {
    reply =
      'RideSync currently highlights simulated Demo Mode quotes for Uber, Ola, Rapido, and Namma Yatri. Admins can toggle Live Mode once official API keys are configured.';
  } else if (message.includes('sos') || message.includes('emergency') || message.includes('safety')) {
    reply =
      'You can manage Emergency Contacts and Share Trip links from your Profile or Live Tracking screen. In a real emergency, please call 112 directly.';
    suggestedRoute = '/dashboard';
  }

  res.json({ reply, suggestedRoute, timestamp: new Date().toISOString() });
}
