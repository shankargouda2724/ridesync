import { ProviderCode, ProviderMode } from '@prisma/client';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { generateRouteKey } from '../utils/geo';
import { NammaYatriAdapter } from './nammayatri.adapter';
import { OlaAdapter } from './ola.adapter';
import { RapidoAdapter } from './rapido.adapter';
import {
  FareQuoteRequest,
  IRideProviderAdapter,
  ProviderHealthStatus,
  ProviderQuote,
} from './types';
import { UberAdapter } from './uber.adapter';

interface CacheEntry {
  expiresAt: number;
  result: ComparisonResponse;
}

export interface ProviderFailureNotice {
  providerCode: ProviderCode;
  providerName: string;
  reason: string;
}

export interface ComparisonSummary {
  cheapestQuoteId?: string;
  fastestQuoteId?: string;
  bestValueQuoteId?: string;
  ecoFriendlyQuoteId?: string;
  lowestSurgeQuoteId?: string;
  maxPossibleSavings: number;
  averageFare: number;
  mode: ProviderMode;
  recommendationNote: string;
}

export interface ComparisonResponse {
  searchSessionId: string;
  distanceKm: number;
  durationMins: number;
  quotes: ProviderQuote[];
  unavailableProviders: ProviderFailureNotice[];
  summary: ComparisonSummary;
  cached: boolean;
  generatedAt: string;
}

const adapters: IRideProviderAdapter[] = [
  new UberAdapter(),
  new OlaAdapter(),
  new RapidoAdapter(),
  new NammaYatriAdapter(),
];

const quoteCache = new Map<string, CacheEntry>();
const PROVIDER_TIMEOUT_MS = 8000;

export function getAdapterByCode(code: ProviderCode): IRideProviderAdapter | undefined {
  return adapters.find((a) => a.code === code);
}

export async function getActiveAppMode(): Promise<ProviderMode> {
  const setting = await prisma.systemSetting.findUnique({ where: { key: 'APP_MODE' } });
  if (setting?.value === 'LIVE') return ProviderMode.LIVE;
  if (setting?.value === 'DEMO') return ProviderMode.DEMO;
  return env.APP_MODE === 'LIVE' ? ProviderMode.LIVE : ProviderMode.DEMO;
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    promise
      .then((res) => {
        clearTimeout(timer);
        resolve(res);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

/**
 * Transparent Smart Scoring algorithm:
 * Weighted composite score (0-100) from Fare (50%), Pickup ETA (25%), Duration (15%), Surge & Eco (10%).
 */
function enrichAndScoreQuotes(quotes: ProviderQuote[], mode: ProviderMode): {
  quotes: ProviderQuote[];
  summary: ComparisonSummary;
} {
  const active = quotes.filter((q) => q.isAvailable && q.quoteStatus === 'ACTIVE');
  if (active.length === 0) {
    return {
      quotes,
      summary: {
        maxPossibleSavings: 0,
        averageFare: 0,
        mode,
        recommendationNote: 'No active quotes available for this route right now.',
      },
    };
  }

  const fares = active.map((q) => q.estimatedFare);
  const etas = active.map((q) => q.pickupEtaMins);
  const durations = active.map((q) => q.tripDurationMins);

  const minFare = Math.min(...fares);
  const maxFare = Math.max(...fares);
  const avgFare = Math.round(fares.reduce((a, b) => a + b, 0) / fares.length);
  const minEta = Math.min(...etas);
  const maxEta = Math.max(...etas);
  const minDur = Math.min(...durations);
  const maxDur = Math.max(...durations);

  // Group by vehicle category so savings compare equivalent rides fairly
  const categoryMaxMap = new Map<string, number>();
  const categoryAvgMap = new Map<string, number>();
  for (const q of active) {
    const sameCat = active.filter((x) => x.vehicleCategory === q.vehicleCategory);
    categoryMaxMap.set(q.vehicleCategory, Math.max(...sameCat.map((x) => x.estimatedFare)));
    categoryAvgMap.set(
      q.vehicleCategory,
      Math.round(sameCat.reduce((acc, x) => acc + x.estimatedFare, 0) / sameCat.length)
    );
  }

  for (const q of active) {
    const priceNorm = maxFare === minFare ? 1 : 1 - (q.estimatedFare - minFare) / (maxFare - minFare);
    const etaNorm = maxEta === minEta ? 1 : 1 - (q.pickupEtaMins - minEta) / (maxEta - minEta);
    const durNorm = maxDur === minDur ? 1 : 1 - (q.tripDurationMins - minDur) / (maxDur - minDur);
    const surgeNorm = q.surgeMultiplier <= 1.02 ? 1 : Math.max(0, 1 - (q.surgeMultiplier - 1));
    const ecoNorm = q.isElectric || q.vehicleCategory === 'BIKE_TAXI' ? 1 : 0.4;

    q.smartScore = Math.round(
      (priceNorm * 0.5 + etaNorm * 0.25 + durNorm * 0.15 + surgeNorm * 0.06 + ecoNorm * 0.04) * 100
    );
    const catMax = categoryMaxMap.get(q.vehicleCategory) ?? maxFare;
    const catAvg = categoryAvgMap.get(q.vehicleCategory) ?? avgFare;
    q.savingsVsMax = Math.max(0, catMax - q.estimatedFare);
    q.savingsVsAvg = Math.max(0, catAvg - q.estimatedFare);
  }

  const cheapest = [...active].sort((a, b) => a.estimatedFare - b.estimatedFare)[0];
  const fastest = [...active].sort((a, b) => a.pickupEtaMins - b.pickupEtaMins)[0];
  const bestValue = [...active].sort((a, b) => b.smartScore - a.smartScore)[0];
  const ecoPool = active.filter(
    (q) => q.isElectric || q.vehicleCategory === 'BIKE_TAXI' || q.vehicleCategory === 'AUTO'
  );
  const ecoFriendly =
    [...ecoPool].sort((a, b) => a.carbonGrams - b.carbonGrams)[0] ??
    [...active].sort((a, b) => a.carbonGrams - b.carbonGrams)[0];
  const lowestSurge = [...active].sort((a, b) => a.surgeMultiplier - b.surgeMultiplier)[0];

  cheapest?.tags.push('Cheapest Ride');
  fastest?.tags.push('Fastest Pickup');
  bestValue?.tags.push('Best Value');
  ecoFriendly?.tags.push('Eco-Friendly');
  lowestSurge?.tags.push('Lowest Surge');

  const maxPossibleSavings = Math.max(...active.map((q) => q.savingsVsMax), maxFare - minFare);

  return {
    quotes: quotes.sort((a, b) => {
      if (a.isAvailable !== b.isAvailable) return a.isAvailable ? -1 : 1;
      return b.smartScore - a.smartScore;
    }),
    summary: {
      cheapestQuoteId: cheapest?.id,
      fastestQuoteId: fastest?.id,
      bestValueQuoteId: bestValue?.id,
      ecoFriendlyQuoteId: ecoFriendly?.id,
      lowestSurgeQuoteId: lowestSurge?.id,
      maxPossibleSavings,
      averageFare: avgFare,
      mode,
      recommendationNote: bestValue
        ? `${bestValue.providerName} ${bestValue.vehicleName} scores ${bestValue.smartScore}/100 (INR ${bestValue.estimatedFare}, ${bestValue.pickupEtaMins} min pickup). Estimated metrics — not guaranteed.`
        : 'Compare available rides below.',
    },
  };
}

export async function compareRidesAcrossProviders(
  req: FareQuoteRequest,
  bypassCache = false
): Promise<ComparisonResponse> {
  const mode = await getActiveAppMode();
  const cacheKey = `${mode}:${req.pickup.lat.toFixed(3)},${req.pickup.lng.toFixed(3)}:${req.drop.lat.toFixed(
    3
  )},${req.drop.lng.toFixed(3)}:${req.simulateFailureProvider ?? 'none'}`;

  if (!bypassCache) {
    const cached = quoteCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return { ...cached.result, cached: true };
    }
  }

  const dbProviders = await prisma.provider.findMany({
    include: { capabilities: true },
  });
  const providerMap = new Map(dbProviders.map((p) => [p.code, p]));
  const enabledMap = new Map(dbProviders.map((p) => [p.code, p.isEnabled]));

  const results = await Promise.allSettled(
    adapters
      .filter((adapter) => enabledMap.get(adapter.code) !== false)
      .map((adapter) =>
        withTimeout(
          adapter.getFareEstimate(req, mode, providerMap.get(adapter.code)),
          PROVIDER_TIMEOUT_MS,
          adapter.name
        )
      )
  );

  const allQuotes: ProviderQuote[] = [];
  const unavailableProviders: ProviderFailureNotice[] = [];
  const activeAdapters = adapters.filter((adapter) => enabledMap.get(adapter.code) !== false);

  results.forEach((res, idx) => {
    const adapter = activeAdapters[idx];
    if (res.status === 'fulfilled') {
      allQuotes.push(...res.value);
    } else {
      unavailableProviders.push({
        providerCode: adapter.code,
        providerName: adapter.name,
        reason: res.reason instanceof Error ? res.reason.message : 'Provider unavailable',
      });
    }
  });

  const { quotes, summary } = enrichAndScoreQuotes(allQuotes, mode);

  // Persist FareEstimates & FareHistory sample asynchronously for analytics & historical trends
  if (quotes.length > 0) {
    const activeQuotes = quotes.filter((q) => q.isAvailable).slice(0, 20);
    const routeKey = generateRouteKey(req.pickup.address, req.drop.address);

    await Promise.allSettled([
      prisma.fareEstimate.createMany({
        data: activeQuotes.map((q) => ({
          id: q.id,
          searchSessionId: req.searchSessionId,
          providerId: q.providerId,
          vehicleCategory: q.vehicleCategory,
          vehicleName: q.vehicleName,
          estimatedFare: q.estimatedFare,
          minFare: q.minFare,
          maxFare: q.maxFare,
          currency: q.currency,
          pickupEtaMins: q.pickupEtaMins,
          tripDurationMins: q.tripDurationMins,
          distanceKm: q.distanceKm,
          seatingCapacity: q.seatingCapacity,
          isAvailable: q.isAvailable,
          baseFare: q.baseFare,
          distanceCharge: q.distanceCharge,
          timeCharge: q.timeCharge,
          surgeMultiplier: q.surgeMultiplier,
          surgeCharge: q.surgeCharge,
          taxesAndFees: q.taxesAndFees,
          includedCharges: q.includedCharges,
          excludedCharges: q.excludedCharges,
          cancellationPolicy: q.cancellationPolicy,
          offerText: q.offerText,
          discountAmount: q.discountAmount,
          carbonGrams: q.carbonGrams,
          isDemo: q.isDemo,
          quoteStatus: q.quoteStatus,
          expiresAt: new Date(q.expiresAt),
        })),
      }),
      prisma.fareHistory.createMany({
        data: activeQuotes.slice(0, 8).map((q) => ({
          routeKey,
          originName: req.pickup.address.split(',')[0],
          destName: req.drop.address.split(',')[0],
          providerCode: q.providerCode,
          vehicleCategory: q.vehicleCategory,
          fare: q.estimatedFare,
          surgeMultiplier: q.surgeMultiplier,
        })),
      }),
    ]);
  }

  const response: ComparisonResponse = {
    searchSessionId: req.searchSessionId,
    distanceKm: req.distanceKm,
    durationMins: req.durationMins,
    quotes,
    unavailableProviders,
    summary,
    cached: false,
    generatedAt: new Date().toISOString(),
  };

  if (quotes.length > 0 && unavailableProviders.length === 0) {
    quoteCache.set(cacheKey, {
      expiresAt: Date.now() + 45_000,
      result: response,
    });
  }

  return response;
}

export async function getAllProviderHealth(): Promise<ProviderHealthStatus[]> {
  const mode = await getActiveAppMode();
  return Promise.all(adapters.map((a) => a.healthCheck(mode)));
}
