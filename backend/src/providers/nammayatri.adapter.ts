import { ProviderCode, VehicleCategory } from '@prisma/client';
import { env } from '../config/env';
import { BaseProviderAdapter } from './base.adapter';
import { FareQuoteRequest } from './types';

export class NammaYatriAdapter extends BaseProviderAdapter {
  readonly code = ProviderCode.NAMMA_YATRI;
  readonly name = 'Namma Yatri';
  readonly brandColor = '#059669';
  protected readonly baseDelayMs = 110;
  protected readonly surgeBias = 1.0;
  protected readonly etaBiasMins = 3;

  protected hasLiveCredentials(): boolean {
    return Boolean(env.NAMMA_YATRI_BECKN_BAP_ID && env.NAMMA_YATRI_API_KEY);
  }

  getBookingLink(req: FareQuoteRequest, _category: VehicleCategory): string {
    const params = new URLSearchParams({
      pickup: `${req.pickup.lat},${req.pickup.lng}`,
      drop: `${req.drop.lat},${req.drop.lng}`,
    });
    return `https://nammayatri.in/?${params.toString()}`;
  }
}
