import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { RideMap } from '../components/RideMap';
import { ProviderBadge } from '../components/VehicleIllustration';
import { api } from '../services/api';

export function SharedTripPage() {
  const { shareToken } = useParams<{ shareToken: string }>();
  const [trip, setTrip] = useState<{
    bookingCode: string;
    providerCode: 'UBER' | 'OLA' | 'RAPIDO' | 'NAMMA_YATRI';
    vehicleName: string;
    pickupAddress: string;
    pickupLat: number;
    pickupLng: number;
    dropAddress: string;
    dropLat: number;
    dropLng: number;
    status: string;
    isDemo: boolean;
    driver?: {
      rating: number;
      user: { name: string };
      vehicles: Array<{ make: string; model: string; registrationNumber: string }>;
    } | null;
  } | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    api
      .get(`/rides/shared/${shareToken}`)
      .then((res) => setTrip(res.data.trip))
      .catch(() => setError(true));
  }, [shareToken]);

  if (error) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold">Shared Trip Link Unavailable</h1>
        <p className="mt-2 text-sm text-slate-500">This trip link is invalid or expired.</p>
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <div className="skeleton h-80 rounded-2xl" />
      </div>
    );
  }

  const veh = trip.driver?.vehicles?.[0];

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h1 className="font-display text-2xl font-extrabold">Shared Trip • {trip.bookingCode}</h1>
        <ProviderBadge code={trip.providerCode} />
        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
          {trip.status}
        </span>
      </div>

      <RideMap
        pickup={{ address: trip.pickupAddress, lat: trip.pickupLat, lng: trip.pickupLng }}
        drop={{ address: trip.dropAddress, lat: trip.dropLat, lng: trip.dropLng }}
        draggablePins={false}
        heightClass="h-[360px]"
      />

      <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-5 text-sm dark:border-slate-800 dark:bg-slate-900">
        <p><strong>Pickup:</strong> {trip.pickupAddress}</p>
        <p className="mt-1"><strong>Drop-off:</strong> {trip.dropAddress}</p>
        {trip.driver && (
          <p className="mt-2 text-xs text-slate-500">
            Driver: {trip.driver.user.name} ({trip.driver.rating.toFixed(1)}★) •{' '}
            {veh ? `${veh.make} ${veh.model} (${veh.registrationNumber})` : trip.vehicleName}
          </p>
        )}
      </div>
    </div>
  );
}
