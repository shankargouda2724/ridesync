export type UserRole = 'PASSENGER' | 'DRIVER' | 'ADMIN';
export type ProviderCode = 'UBER' | 'OLA' | 'RAPIDO' | 'NAMMA_YATRI' | 'RIDESYNC_DEMO';
export type VehicleCategory =
  | 'BIKE_TAXI'
  | 'AUTO'
  | 'MINI'
  | 'SEDAN'
  | 'SUV'
  | 'PREMIUM'
  | 'EV'
  | 'RENTALS'
  | 'AIRPORT'
  | 'OUTSTATION';

export type BookingStatus =
  | 'SEARCHING'
  | 'DRIVER_ASSIGNED'
  | 'DRIVER_ARRIVING'
  | 'DRIVER_ARRIVED'
  | 'RIDE_STARTED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED';

export type PaymentMethod = 'UPI' | 'CARD' | 'NETBANKING' | 'CASH' | 'WALLET';

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  role: UserRole;
  emailVerified: boolean;
  phoneVerified: boolean;
  preferredLanguage: 'en' | 'hi' | 'kn';
  preferredPaymentMethod: PaymentMethod;
  walletBalance: number;
  privacyShareTrip: boolean;
  privacyLocationHistory: boolean;
  pushNotifications: boolean;
  emailNotifications: boolean;
  priceDropAlertsConsent: boolean;
}

export interface RoutePoint {
  address: string;
  lat: number;
  lng: number;
}

export interface LocationSuggestion {
  id: string;
  name: string;
  address: string;
  area: string;
  city: string;
  lat: number;
  lng: number;
  category: string;
  source?: string;
}

export interface RouteAlternative {
  id: string;
  label: string;
  distanceKm: number;
  durationMins: number;
  polyline: [number, number][];
  source: 'OSRM' | 'SIMULATED';
}

export interface SimulatedVehicle {
  id: string;
  providerCode: ProviderCode;
  category: VehicleCategory;
  lat: number;
  lng: number;
  heading: number;
}

export interface ProviderQuote {
  id: string;
  providerId: string;
  providerCode: ProviderCode;
  providerName: string;
  providerColor: string;
  vehicleCategory: VehicleCategory;
  vehicleName: string;
  estimatedFare: number;
  minFare: number;
  maxFare: number;
  currency: 'INR';
  pickupEtaMins: number;
  tripDurationMins: number;
  distanceKm: number;
  seatingCapacity: number;
  isAvailable: boolean;
  unavailabilityReason?: string;
  baseFare: number;
  distanceCharge: number;
  timeCharge: number;
  surgeMultiplier: number;
  surgeCharge: number;
  taxesAndFees: number;
  includedCharges: string;
  excludedCharges: string;
  cancellationPolicy: string;
  offerText?: string;
  discountAmount: number;
  carbonGrams: number;
  isElectric: boolean;
  supportsDirectBooking: boolean;
  supportsDeepLink: boolean;
  deepLinkUrl: string;
  isDemo: boolean;
  quoteStatus: 'ACTIVE' | 'EXPIRED' | 'UNAVAILABLE';
  quoteUpdatedAt: string;
  expiresAt: string;
  tags: string[];
  savingsVsMax: number;
  savingsVsAvg: number;
  smartScore: number;
}

export interface ComparisonResult {
  searchSessionId: string;
  distanceKm: number;
  durationMins: number;
  quotes: ProviderQuote[];
  unavailableProviders: Array<{
    providerCode: ProviderCode;
    providerName: string;
    reason: string;
  }>;
  summary: {
    cheapestQuoteId?: string;
    fastestQuoteId?: string;
    bestValueQuoteId?: string;
    ecoFriendlyQuoteId?: string;
    lowestSurgeQuoteId?: string;
    maxPossibleSavings: number;
    averageFare: number;
    mode: 'DEMO' | 'LIVE';
    recommendationNote: string;
  };
  route: RouteAlternative;
  alternatives: RouteAlternative[];
  nearbyVehicles: SimulatedVehicle[];
  cached: boolean;
  generatedAt: string;
}

export interface Booking {
  id: string;
  bookingCode: string;
  userId: string;
  driverId?: string | null;
  providerCode: ProviderCode;
  vehicleCategory: VehicleCategory;
  vehicleName: string;
  pickupAddress: string;
  pickupLat: number;
  pickupLng: number;
  dropAddress: string;
  dropLat: number;
  dropLng: number;
  distanceKm: number;
  estimatedDurationMins: number;
  status: BookingStatus;
  bookingType: 'NOW' | 'SCHEDULED';
  scheduledFor?: string | null;
  isForSomeoneElse: boolean;
  riderName?: string | null;
  riderPhone?: string | null;
  driverInstructions?: string | null;
  baseFare: number;
  distanceCharge: number;
  timeCharge: number;
  surgeCharge: number;
  taxesAndFees: number;
  discountAmount: number;
  finalFare: number;
  estimatedSavings: number;
  couponCode?: string | null;
  paymentMethod: PaymentMethod;
  paymentStatus: string;
  rideOtp: string;
  isDemo: boolean;
  externalDeepLink?: string | null;
  shareToken: string;
  createdAt: string;
  completedAt?: string | null;
  driver?: {
    id: string;
    rating: number;
    user: { name: string; phone?: string | null };
    vehicles: Array<{
      registrationNumber: string;
      make: string;
      model: string;
      color: string;
      category: VehicleCategory;
    }>;
  } | null;
  stops?: Array<{ id: string; stopOrder: number; address: string; lat: number; lng: number }>;
  statusHistory?: Array<{ id: string; status: BookingStatus; note?: string; timestamp: string }>;
  review?: { id: string; rating: number; comment?: string; tags: string[] } | null;
}

export interface Coupon {
  id: string;
  code: string;
  title: string;
  description: string;
  discountType: 'FLAT' | 'PERCENT';
  discountValue: number;
  maxDiscount?: number | null;
  minFare: number;
  providerCode?: ProviderCode | null;
  vehicleCategory?: VehicleCategory | null;
  validUntil: string;
}
