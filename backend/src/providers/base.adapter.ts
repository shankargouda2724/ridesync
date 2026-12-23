import crypto from 'crypto';
import { ProviderCode, ProviderMode, QuoteStatus, VehicleCategory } from '@prisma/client';
import { prisma } from '../config/prisma';
import {
  ExternalBookingResult,
  FareQuoteRequest,
  IRideProviderAdapter,
  ProviderHealthStatus,
  ProviderQuote,
  ProviderRideOption,
} from './types';

export abstract class BaseProviderAdapter implements IRideProviderAdapter {
  abstract readonly code: ProviderCode;
  abstract readonly name: string;
  abstract readonly brandColor: string;
  protected abstract readonly baseDelayMs: number;
  protected abstract readonly surgeBias: number;
  protected abstract readonly etaBiasMins: number;

  protected abstract hasLiveCredentials(): boolean;

  async getAvailability(_req: FareQuoteRequest, mode: ProviderMode): Promise<boolean> {
    if (mode === 'LIVE' && !this.hasLiveCredentials()) {
      return false;
    }
    return true;
  }

  async getRideOptions(): Promise<ProviderRideOption[]> {
    const provider = await prisma.provider.findUnique({
      where: { code: this.code },
      include: { capabilities: { where: { isAvailable: true } } },
    });
    if (!provider) return [];
    return provider.capabilities.map((cap) => ({
      vehicleCategory: cap.vehicleCategory,
      displayName: cap.displayName,
      seatingCapacity: cap.seatingCapacity,
      isElectric: cap.isElectric,
      supportsDirectBooking: cap.supportsDirectBooking,
      supportsDeepLink: cap.supportsDeepLink,
      cancellationPolicy: cap.cancellationPolicy,
    }));
  }

  async getFareEstimate(
    req: FareQuoteRequest,
    mode: ProviderMode,
    preloadedProvider?: {
      id: string;
      isEnabled: boolean;
      capabilities: Array<{
        vehicleCategory: VehicleCategory;
        displayName: string;
        seatingCapacity: number;
        baseFare: number;
        perKmRate: number;
        perMinRate: number;
        minFare: number;
        bookingFee: number;
        cancellationPolicy: string;
        isElectric: boolean;
        carbonGramsPerKm: number;
        supportsDirectBooking: boolean;
        supportsDeepLink: boolean;
        isAvailable: boolean;
      }>;
    }
  ): Promise<ProviderQuote[]> {
    const started = Date.now();

    if (req.simulateFailureProvider === this.code) {
      throw new Error(`${this.name} quote service timed out or returned 503 (simulated failure)`);
    }

    const provider =
      preloadedProvider ??
      (await prisma.provider.findUnique({
        where: { code: this.code },
        include: { capabilities: true },
      }));

    if (!provider || !provider.isEnabled) {
      return [];
    }

    const hasLiveCreds = this.hasLiveCredentials();
    const isSimulatedQuote = mode === 'DEMO' || !hasLiveCreds;

    // Realistic parallel provider latency simulation
    if (mode === 'DEMO') {
      await new Promise((r) => setTimeout(r, this.baseDelayMs + Math.floor(Math.random() * 80)));
    }

    const hour = req.scheduledFor ? new Date(req.scheduledFor).getHours() : new Date().getHours();
    const isPeakHour = (hour >= 8 && hour <= 11) || (hour >= 17 && hour <= 21);
    const isAirportTrip =
      req.pickup.address.toLowerCase().includes('airport') ||
      req.drop.address.toLowerCase().includes('airport') ||
      req.pickup.address.toLowerCase().includes('kempegowda') ||
      req.drop.address.toLowerCase().includes('kempegowda');

    const now = new Date();
    const expiresAt = new Date(now.getTime() + 5 * 60 * 1000);
    const quotes: ProviderQuote[] = [];

    for (const cap of provider.capabilities) {
      // Only show Airport rides for airport-related routes or > 18km, and Outstation for > 25km
      if (cap.vehicleCategory === 'AIRPORT' && !isAirportTrip && req.distanceKm < 16) {
        continue;
      }
      if (cap.vehicleCategory === 'OUTSTATION' && req.distanceKm < 20) {
        continue;
      }
      if (cap.vehicleCategory === 'BIKE_TAXI' && req.distanceKm > 38) {
        quotes.push({
          id: crypto.randomUUID(),
          providerId: provider.id,
          providerCode: this.code,
          providerName: this.name,
          providerColor: this.brandColor,
          vehicleCategory: cap.vehicleCategory,
          vehicleName: cap.displayName,
          estimatedFare: 0,
          minFare: 0,
          maxFare: 0,
          currency: 'INR',
          pickupEtaMins: 0,
          tripDurationMins: req.durationMins,
          distanceKm: req.distanceKm,
          seatingCapacity: cap.seatingCapacity,
          isAvailable: false,
          unavailabilityReason: 'Bike taxi unavailable for distances over 38 km',
          baseFare: cap.baseFare,
          distanceCharge: 0,
          timeCharge: 0,
          surgeMultiplier: 1,
          surgeCharge: 0,
          taxesAndFees: 0,
          includedCharges: 'N/A',
          excludedCharges: 'N/A',
          cancellationPolicy: cap.cancellationPolicy,
          discountAmount: 0,
          carbonGrams: Math.round(cap.carbonGramsPerKm * req.distanceKm),
          isElectric: cap.isElectric,
          supportsDirectBooking: cap.supportsDirectBooking,
          supportsDeepLink: cap.supportsDeepLink,
          deepLinkUrl: this.getBookingLink(req, cap.vehicleCategory),
          isDemo: mode === 'DEMO',
          quoteStatus: QuoteStatus.UNAVAILABLE,
          quoteUpdatedAt: now.toISOString(),
          expiresAt: expiresAt.toISOString(),
          tags: [],
          savingsVsMax: 0,
          savingsVsAvg: 0,
          smartScore: 0,
        });
        continue;
      }

      const rawBase = cap.baseFare;
      const distanceCharge = Number((req.distanceKm * cap.perKmRate).toFixed(2));
      const speedFactor =
        cap.vehicleCategory === 'BIKE_TAXI'
          ? 0.82
          : cap.vehicleCategory === 'AUTO'
          ? 0.94
          : 1.0;
      const tripDurationMins = Math.max(5, Math.round(req.durationMins * speedFactor));
      const timeCharge = Number((tripDurationMins * cap.perMinRate).toFixed(2));

      const deterministicSeed =
        (Math.abs(Math.round((req.pickup.lat + req.drop.lng) * 1000)) % 10) / 100;
      const surgeMultiplier =
        this.code === 'NAMMA_YATRI'
          ? Number((isPeakHour ? 1.05 : 1.0).toFixed(2))
          : Number(
              (
                (isPeakHour ? 1.15 : 1.0) *
                this.surgeBias *
                (1 + deterministicSeed * 0.4)
              ).toFixed(2)
            );

      const subtotal = Math.max(cap.minFare, rawBase + distanceCharge + timeCharge);
      const surgeCharge = Number((subtotal * Math.max(0, surgeMultiplier - 1)).toFixed(2));
      const taxesAndFees = Number(((subtotal + surgeCharge) * 0.05 + cap.bookingFee).toFixed(2));

      // Built-in provider promotional offer simulation
      let offerText: string | undefined;
      let discountAmount = 0;
      if (this.code === 'RAPIDO' && cap.vehicleCategory === 'BIKE_TAXI') {
        offerText = mode === 'DEMO' ? '10% off Bike Rides (Demo)' : '10% off Bike Rides (Est.)';
        discountAmount = Math.min(25, Math.round((subtotal + surgeCharge) * 0.1));
      } else if (this.code === 'NAMMA_YATRI' && cap.vehicleCategory === 'AUTO') {
        offerText = 'Zero Commission Fair Fare';
      } else if (this.code === 'UBER' && cap.isElectric) {
        offerText = mode === 'DEMO' ? 'Green Rider INR 20 Off (Demo)' : 'Green Rider INR 20 Off (Est.)';
        discountAmount = 20;
      }

      const estimatedFare = Math.max(
        cap.minFare,
        Math.round(subtotal + surgeCharge + taxesAndFees - discountAmount)
      );
      const minFare = Math.max(cap.minFare, Math.round(estimatedFare * 0.94));
      const maxFare = Math.round(estimatedFare * 1.08);

      const pickupEtaMins = Math.max(
        2,
        Math.round(
          this.etaBiasMins +
            (cap.vehicleCategory === 'BIKE_TAXI' ? 0 : cap.vehicleCategory === 'AUTO' ? 1 : 2) +
            (isPeakHour ? 2 : 0) +
            ((Math.round(req.pickup.lat * 100) + cap.seatingCapacity) % 3)
        )
      );

      quotes.push({
        id: crypto.randomUUID(),
        providerId: provider.id,
        providerCode: this.code,
        providerName: this.name,
        providerColor: this.brandColor,
        vehicleCategory: cap.vehicleCategory,
        vehicleName: cap.displayName,
        estimatedFare,
        minFare,
        maxFare,
        currency: 'INR',
        pickupEtaMins,
        tripDurationMins,
        distanceKm: req.distanceKm,
        seatingCapacity: cap.seatingCapacity,
        isAvailable: cap.isAvailable,
        baseFare: rawBase,
        distanceCharge,
        timeCharge,
        surgeMultiplier,
        surgeCharge,
        taxesAndFees,
        includedCharges:
          'Base fare, distance & ride time, platform fee, 5% GST' +
          (isAirportTrip ? ', airport pickup access' : ''),
        excludedCharges: 'Toll plazas, parking fees, and extra waiting beyond 3 mins',
        cancellationPolicy: cap.cancellationPolicy,
        offerText,
        discountAmount,
        carbonGrams: Math.round(cap.carbonGramsPerKm * req.distanceKm),
        isElectric: cap.isElectric,
        supportsDirectBooking: mode === 'DEMO' ? cap.supportsDirectBooking : hasLiveCreds,
        supportsDeepLink: cap.supportsDeepLink,
        deepLinkUrl: this.getBookingLink(req, cap.vehicleCategory),
        isDemo: isSimulatedQuote,
        quoteStatus: cap.isAvailable ? QuoteStatus.ACTIVE : QuoteStatus.UNAVAILABLE,
        quoteUpdatedAt: now.toISOString(),
        expiresAt: expiresAt.toISOString(),
        tags: [],
        savingsVsMax: 0,
        savingsVsAvg: 0,
        smartScore: 0,
      });
    }

    if (!preloadedProvider) {
      await prisma.provider.update({
        where: { id: provider.id },
        data: {
          avgLatencyMs: Math.max(40, Date.now() - started),
          lastCheckedAt: new Date(),
          healthStatus: 'HEALTHY',
        },
      });
    }

    return quotes;
  }

  abstract getBookingLink(req: FareQuoteRequest, category: VehicleCategory): string;

  async bookRide(
    req: FareQuoteRequest,
    category: VehicleCategory,
    mode: ProviderMode
  ): Promise<ExternalBookingResult> {
    const deepLinkUrl = this.getBookingLink(req, category);
    if (mode === 'LIVE' && !this.hasLiveCredentials()) {
      return {
        success: false,
        deepLinkUrl,
        isDemo: false,
        message: `${this.name} direct API booking requires official partner credentials. Use the verified deep link to complete booking on ${this.name}.`,
      };
    }
    return {
      success: true,
      providerBookingRef: `${this.code}-DEMO-${Date.now().toString().slice(-6)}`,
      deepLinkUrl,
      isDemo: true,
      message: `Simulated ${this.name} booking confirmed in RideSync Demo Mode.`,
    };
  }

  async getRideStatus(
    _bookingCode: string,
    mode: ProviderMode
  ): Promise<{ status: string; isDemo: boolean }> {
    return { status: 'ACTIVE', isDemo: mode === 'DEMO' };
  }

  async cancelRide(
    _bookingCode: string,
    _mode: ProviderMode
  ): Promise<{ cancelled: boolean; message: string }> {
    return { cancelled: true, message: `Cancelled with ${this.name} demo adapter.` };
  }

  async healthCheck(mode: ProviderMode): Promise<ProviderHealthStatus> {
    const hasCreds = this.hasLiveCredentials();
    const provider = await prisma.provider.findUnique({ where: { code: this.code } });
    return {
      code: this.code,
      name: this.name,
      mode,
      isEnabled: provider?.isEnabled ?? true,
      healthStatus:
        mode === 'LIVE' && !hasCreds ? 'UNAVAILABLE' : (provider?.healthStatus as 'HEALTHY') ?? 'HEALTHY',
      latencyMs: provider?.avgLatencyMs ?? this.baseDelayMs,
      hasLiveCredentials: hasCreds,
      lastCheckedAt: new Date().toISOString(),
      note:
        mode === 'DEMO'
          ? 'Running RideSync Demo Simulator (transparently labelled simulated quotes)'
          : hasCreds
          ? 'Official API credentials detected'
          : 'Live mode active — using estimated reference fares & official provider deep links',
    };
  }
}
