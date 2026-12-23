import { ProviderCode, ProviderMode, QuoteStatus, VehicleCategory } from '@prisma/client';

export interface RoutePoint {
  address: string;
  lat: number;
  lng: number;
}

export interface FareQuoteRequest {
  searchSessionId: string;
  pickup: RoutePoint;
  drop: RoutePoint;
  stops?: RoutePoint[];
  distanceKm: number;
  durationMins: number;
  scheduledFor?: string;
  simulateFailureProvider?: ProviderCode;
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
  quoteStatus: QuoteStatus;
  quoteUpdatedAt: string;
  expiresAt: string;
  tags: string[];
  savingsVsMax: number;
  savingsVsAvg: number;
  smartScore: number;
}

export interface ProviderRideOption {
  vehicleCategory: VehicleCategory;
  displayName: string;
  seatingCapacity: number;
  isElectric: boolean;
  supportsDirectBooking: boolean;
  supportsDeepLink: boolean;
  cancellationPolicy: string;
}

export interface ProviderHealthStatus {
  code: ProviderCode;
  name: string;
  mode: ProviderMode;
  isEnabled: boolean;
  healthStatus: 'HEALTHY' | 'DEGRADED' | 'UNAVAILABLE';
  latencyMs: number;
  hasLiveCredentials: boolean;
  lastCheckedAt: string;
  note: string;
}

export interface ExternalBookingResult {
  success: boolean;
  providerBookingRef?: string;
  deepLinkUrl?: string;
  isDemo: boolean;
  message: string;
}

export interface IRideProviderAdapter {
  readonly code: ProviderCode;
  readonly name: string;
  readonly brandColor: string;
  getAvailability(req: FareQuoteRequest, mode: ProviderMode): Promise<boolean>;
  getRideOptions(): Promise<ProviderRideOption[]>;
  getFareEstimate(req: FareQuoteRequest, mode: ProviderMode, preloadedProvider?: unknown): Promise<ProviderQuote[]>;
  getBookingLink(req: FareQuoteRequest, category: VehicleCategory): string;
  bookRide(
    req: FareQuoteRequest,
    category: VehicleCategory,
    mode: ProviderMode
  ): Promise<ExternalBookingResult>;
  getRideStatus(bookingCode: string, mode: ProviderMode): Promise<{ status: string; isDemo: boolean }>;
  cancelRide(bookingCode: string, mode: ProviderMode): Promise<{ cancelled: boolean; message: string }>;
  healthCheck(mode: ProviderMode): Promise<ProviderHealthStatus>;
}
