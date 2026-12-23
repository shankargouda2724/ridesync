import { ProviderCode, VehicleCategory } from '@prisma/client';
import { env } from '../config/env';
import { BaseProviderAdapter } from './base.adapter';
import { FareQuoteRequest } from './types';

export class RapidoAdapter extends BaseProviderAdapter {
  readonly code = ProviderCode.RAPIDO;
  readonly name = 'Rapido';
  readonly brandColor = '#F59E0B';
  protected readonly baseDelayMs = 95;
  protected readonly surgeBias = 1.0;
  protected readonly etaBiasMins = 2;

  protected hasLiveCredentials(): boolean {
    return Boolean(env.RAPIDO_PARTNER_API_KEY);
  }

  getBookingLink(req: FareQuoteRequest, category: VehicleCategory): string {
    const params = new URLSearchParams({
      pickupLat: String(req.pickup.lat),
      pickupLng: String(req.pickup.lng),
      dropLat: String(req.drop.lat),
      dropLng: String(req.drop.lng),
      service: category.toLowerCase(),
    });
    return `https://www.rapido.bike/?${params.toString()}`;
  }
}
