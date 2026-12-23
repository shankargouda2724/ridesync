import { ProviderCode, VehicleCategory } from '@prisma/client';
import { env } from '../config/env';
import { BaseProviderAdapter } from './base.adapter';
import { FareQuoteRequest } from './types';

export class OlaAdapter extends BaseProviderAdapter {
  readonly code = ProviderCode.OLA;
  readonly name = 'Ola';
  readonly brandColor = '#65A30D';
  protected readonly baseDelayMs = 150;
  protected readonly surgeBias = 1.04;
  protected readonly etaBiasMins = 4;

  protected hasLiveCredentials(): boolean {
    return Boolean(env.OLA_API_KEY && env.OLA_CLIENT_ID);
  }

  getBookingLink(req: FareQuoteRequest, category: VehicleCategory): string {
    const params = new URLSearchParams({
      lat: String(req.pickup.lat),
      lng: String(req.pickup.lng),
      drop_lat: String(req.drop.lat),
      drop_lng: String(req.drop.lng),
      category: category.toLowerCase(),
    });
    return `https://book.olacabs.com/?${params.toString()}`;
  }
}
