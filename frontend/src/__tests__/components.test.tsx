import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FareCard } from '../components/FareCard';
import { ProviderBadge, VehicleIllustration } from '../components/VehicleIllustration';
import { ProviderQuote } from '../types';
import { t } from '../utils/i18n';

const sampleQuote: ProviderQuote = {
  id: 'q1',
  providerId: 'p1',
  providerCode: 'NAMMA_YATRI',
  providerName: 'Namma Yatri',
  providerColor: '#059669',
  vehicleCategory: 'AUTO',
  vehicleName: 'Namma Yatri Auto',
  estimatedFare: 120,
  minFare: 112,
  maxFare: 130,
  currency: 'INR',
  pickupEtaMins: 3,
  tripDurationMins: 18,
  distanceKm: 6.2,
  seatingCapacity: 3,
  isAvailable: true,
  baseFare: 30,
  distanceCharge: 80,
  timeCharge: 10,
  surgeMultiplier: 1,
  surgeCharge: 0,
  taxesAndFees: 0,
  includedCharges: 'Base, Distance, Time',
  excludedCharges: 'Parking',
  cancellationPolicy: 'Free cancellation',
  discountAmount: 0,
  carbonGrams: 396,
  isElectric: false,
  supportsDirectBooking: true,
  supportsDeepLink: true,
  deepLinkUrl: 'https://nammayatri.in',
  isDemo: true,
  quoteStatus: 'ACTIVE',
  quoteUpdatedAt: new Date().toISOString(),
  expiresAt: new Date(Date.now() + 60000).toISOString(),
  tags: ['Cheapest Ride', 'Best Value'],
  savingsVsMax: 45,
  savingsVsAvg: 22,
  smartScore: 94,
};

describe('RideSync Frontend Components', () => {
  it('renders FareCard with transparent demo estimate badge and savings', () => {
    render(
      <FareCard
        quote={sampleQuote}
        onSelectBook={vi.fn()}
        onInspectBreakdown={vi.fn()}
      />
    );
    expect(screen.getByText('Namma Yatri Auto')).toBeInTheDocument();
    expect(screen.getByText('₹120')).toBeInTheDocument();
    expect(screen.getByText('Demo Estimate')).toBeInTheDocument();
    expect(screen.getByText('Cheapest Ride')).toBeInTheDocument();
    expect(screen.getByText(/Save ₹45/)).toBeInTheDocument();
  });

  it('renders vehicle SVG illustration and provider badge', () => {
    const { container } = render(
      <>
        <ProviderBadge code="RAPIDO" />
        <VehicleIllustration category="EV" />
      </>
    );
    expect(screen.getByText('Rapido')).toBeInTheDocument();
    expect(container.querySelector('svg[aria-label="EV"]')).toBeInTheDocument();
  });

  it('supports English, Hindi, and Kannada translations', () => {
    expect(t('en', 'compareRides')).toBe('Compare Rides');
    expect(t('hi', 'compareRides')).toBe('किराया तुलना करें');
    expect(t('kn', 'compareRides')).toBe('ದರ ಹೋಲಿಸಿ');
  });
});
