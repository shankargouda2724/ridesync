import {
  AddressLabel,
  BookingType,
  PaymentMethod,
  ProviderCode,
  ProviderMode,
  TicketCategory,
  TicketStatus,
  UserRole,
  VehicleCategory,
  VerificationStatus,
} from '@prisma/client';
import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  phone: z.string().min(8).max(20).optional(),
  password: z.string().min(6).max(100),
  role: z.enum([UserRole.PASSENGER, UserRole.DRIVER]).optional().default(UserRole.PASSENGER),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const googleAuthSchema = z.object({
  credential: z.string().optional(),
  email: z.string().email().optional(),
  name: z.string().optional(),
});

export const phoneLoginSendSchema = z.object({
  phone: z.string().min(8).max(20),
});

export const phoneLoginVerifySchema = z.object({
  phone: z.string().min(8).max(20),
  otp: z.string().min(4).max(8),
  name: z.string().min(2).max(80).optional(),
});

export const walletTopupSchema = z.object({
  amount: z.number().min(50).max(5000).default(500),
});

export const reportSafetySchema = z.object({
  bookingId: z.string().optional(),
  reason: z.string().min(4).max(400),
  blockDriver: z.boolean().optional().default(false),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(4),
  newPassword: z.string().min(6).max(100),
});

const pointSchema = z.object({
  address: z.string().min(2),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const compareRidesSchema = z.object({
  pickup: pointSchema,
  drop: pointSchema,
  stops: z.array(pointSchema).max(4).optional().default([]),
  scheduledFor: z.string().optional(),
  bypassCache: z.boolean().optional().default(false),
  simulateFailureProvider: z.nativeEnum(ProviderCode).optional(),
});

export const bookRideSchema = z.object({
  quoteId: z.string().optional(),
  providerCode: z.nativeEnum(ProviderCode),
  vehicleCategory: z.nativeEnum(VehicleCategory),
  vehicleName: z.string().min(2),
  pickup: pointSchema,
  drop: pointSchema,
  stops: z.array(pointSchema).max(4).optional().default([]),
  distanceKm: z.number().positive(),
  estimatedDurationMins: z.number().int().positive(),
  bookingType: z.nativeEnum(BookingType).optional().default(BookingType.NOW),
  scheduledFor: z.string().optional(),
  isForSomeoneElse: z.boolean().optional().default(false),
  riderName: z.string().max(80).optional(),
  riderPhone: z.string().max(20).optional(),
  driverInstructions: z.string().max(300).optional(),
  couponCode: z.string().max(40).optional(),
  paymentMethod: z.nativeEnum(PaymentMethod).optional().default(PaymentMethod.UPI),
  baseFare: z.number().nonnegative(),
  distanceCharge: z.number().nonnegative(),
  timeCharge: z.number().nonnegative(),
  surgeCharge: z.number().nonnegative().default(0),
  taxesAndFees: z.number().nonnegative(),
  finalFare: z.number().positive(),
  estimatedSavings: z.number().nonnegative().optional().default(0),
});

export const guestBookRideSchema = bookRideSchema.extend({
  guestName: z.string().min(2).max(80),
  guestPhone: z.string().min(8).max(20),
  guestEmail: z.string().email().optional(),
});

export const cancelBookingSchema = z.object({
  reason: z.string().min(2).max(300).optional().default('Cancelled by passenger'),
});

export const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(500).optional(),
  tags: z.array(z.string()).max(6).optional().default([]),
});

export const routeCalcSchema = z.object({
  points: z.array(z.object({ lat: z.number(), lng: z.number() })).min(2).max(6),
});

export const createPaymentOrderSchema = z.object({
  bookingId: z.string().min(1),
  method: z.nativeEnum(PaymentMethod),
});

export const verifyPaymentSchema = z.object({
  bookingId: z.string().min(1),
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().optional(),
  razorpaySignature: z.string().optional(),
  method: z.nativeEnum(PaymentMethod),
  upiId: z.string().max(100).optional(),
});

export const updateProfileSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  phone: z.string().min(8).max(20).optional(),
  preferredLanguage: z.enum(['en', 'hi', 'kn']).optional(),
  preferredPaymentMethod: z.nativeEnum(PaymentMethod).optional(),
  privacyShareTrip: z.boolean().optional(),
  privacyLocationHistory: z.boolean().optional(),
  pushNotifications: z.boolean().optional(),
  emailNotifications: z.boolean().optional(),
  priceDropAlertsConsent: z.boolean().optional(),
});

export const savedAddressSchema = z.object({
  label: z.nativeEnum(AddressLabel).default(AddressLabel.OTHER),
  customName: z.string().max(60).optional(),
  address: z.string().min(3).max(240),
  lat: z.number(),
  lng: z.number(),
});

export const emergencyContactSchema = z.object({
  name: z.string().min(2).max(80),
  phone: z.string().min(8).max(20),
  relationship: z.string().min(2).max(40),
});

export const favouriteRouteSchema = z.object({
  name: z.string().min(2).max(80),
  pickupAddress: z.string().min(3),
  pickupLat: z.number(),
  pickupLng: z.number(),
  dropAddress: z.string().min(3),
  dropLat: z.number(),
  dropLng: z.number(),
  preferredCategory: z.nativeEnum(VehicleCategory).optional(),
  targetMaxFare: z.number().positive().optional(),
  priceAlertEnabled: z.boolean().optional().default(false),
});

export const supportTicketSchema = z.object({
  bookingId: z.string().optional(),
  category: z.nativeEnum(TicketCategory).default(TicketCategory.GENERAL),
  subject: z.string().min(4).max(140),
  description: z.string().min(10).max(1500),
});

export const driverRegisterSchema = z.object({
  licenseNumber: z.string().min(6).max(40),
  aadharLast4: z.string().length(4),
  registrationNumber: z.string().min(5).max(25),
  make: z.string().min(2).max(40),
  model: z.string().min(1).max(40),
  color: z.string().min(2).max(30),
  category: z.nativeEnum(VehicleCategory),
  capacity: z.number().int().min(1).max(8).default(4),
  isElectric: z.boolean().optional().default(false),
  fuelType: z.string().default('Petrol'),
});

export const driverUpdateStatusSchema = z.object({
  bookingId: z.string().min(1),
  status: z.enum([
    'DRIVER_ARRIVING',
    'DRIVER_ARRIVED',
    'RIDE_STARTED',
    'IN_PROGRESS',
    'COMPLETED',
  ]),
  otp: z.string().optional(),
});

export const adminVerifyDriverSchema = z.object({
  verificationStatus: z.nativeEnum(VerificationStatus),
  note: z.string().max(240).optional(),
});

export const adminCouponSchema = z.object({
  code: z.string().min(3).max(30),
  title: z.string().min(3).max(100),
  description: z.string().min(5).max(240),
  discountType: z.enum(['FLAT', 'PERCENT']),
  discountValue: z.number().positive(),
  maxDiscount: z.number().positive().optional(),
  minFare: z.number().nonnegative().default(0),
  providerCode: z.nativeEnum(ProviderCode).optional().nullable(),
  vehicleCategory: z.nativeEnum(VehicleCategory).optional().nullable(),
  validUntil: z.string(),
});

export const adminTicketReplySchema = z.object({
  status: z.nativeEnum(TicketStatus),
  adminReply: z.string().min(2).max(1000),
});

export const adminSettingsSchema = z.object({
  appMode: z.nativeEnum(ProviderMode),
});
