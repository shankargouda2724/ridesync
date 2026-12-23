import { ProviderCode, VehicleCategory } from '@prisma/client';
import { env } from '../config/env';
import { BaseProviderAdapter } from './base.adapter';
import { FareQuoteRequest } from './types';

export class UberAdapter extends BaseProviderAdapter {
  readonly code = ProviderCode.UBER;
  readonly name = 'Uber';
  readonly brandColor = '#111827';
  protected readonly baseDelayMs = 120;
  protected readonly surgeBias = 1.06;
  protected readonly etaBiasMins = 3;

  protected hasLiveCredentials(): boolean {
    return Boolean(env.UBER_SERVER_TOKEN || (env.UBER_CLIENT_ID && env.UBER_CLIENT_SECRET));
  }

  getBookingLink(req: FareQuoteRequest, _category: VehicleCategory): string {
    const params = new URLSearchParams({
      action: 'setPickup',
      'pickup[latitude]': String(req.pickup.lat),
      'pickup[longitude]': String(req.pickup.lng),
      'pickup[formatted_address]': req.pickup.address,
      'dropoff[latitude]': String(req.drop.lat),
      'dropoff[longitude]': String(req.drop.lng),
      'dropoff[formatted_address]': req.drop.address,
    });
    return `https://m.uber.com/ul/?${params.toString()}`;
  }
}
