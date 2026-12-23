import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Download, ExternalLink, RotateCcw } from 'lucide-react';
import { ProviderBadge } from '../components/VehicleIllustration';
import { api } from '../services/api';
import { useAuthStore } from '../store/useAuthStore';
import { useRideStore } from '../store/useRideStore';
import { useUiStore } from '../store/useUiStore';
import { Booking } from '../types';

export function TripsPage() {
  const { user } = useAuthStore();
  const { setPickup, setDrop, compareRides } = useRideStore();
  const { addToast } = useUiStore();
  const navigate = useNavigate();

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [filter, setFilter] = useState<'ALL' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED'>('ALL');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    api
      .get('/rides/history')
      .then((res) => setBookings(res.data.bookings || []))
      .catch(() => addToast({ type: 'error', title: 'Could not load trips' }))
      .finally(() => setLoading(false));
  }, [user]);

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold">My Trips</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Sign in to view upcoming, active, and completed rides, rebook trips, and download invoices.
        </p>
        <Link
          to="/auth"
          className="mt-5 inline-block rounded-xl bg-[#2563EB] px-5 py-2.5 text-sm font-bold text-white"
        >
          Login / Demo Sign In
        </Link>
      </div>
    );
  }

  const filtered = bookings.filter((b) => {
    if (filter === 'ALL') return true;
    if (filter === 'COMPLETED') return b.status === 'COMPLETED';
    if (filter === 'CANCELLED') return b.status === 'CANCELLED';
    return b.status !== 'COMPLETED' && b.status !== 'CANCELLED';
  });

  const handleRebook = async (b: Booking) => {
    setPickup({ address: b.pickupAddress, lat: b.pickupLat, lng: b.pickupLng });
    setDrop({ address: b.dropAddress, lat: b.dropLat, lng: b.dropLng });
    await compareRides(true);
    navigate('/compare');
  };

  const handleInvoice = async (b: Booking) => {
    const res = await api.get(`/rides/${b.id}/invoice`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `RideSync-${b.bookingCode}.pdf`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-extrabold">My Trips</h1>
        <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          {(['ALL', 'ACTIVE', 'COMPLETED', 'CANCELLED'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                filter === tab
                  ? 'bg-white text-[#2563EB] shadow-sm dark:bg-slate-900 dark:text-blue-400'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="mt-6 space-y-3">
          <div className="skeleton h-28 rounded-2xl" />
          <div className="skeleton h-28 rounded-2xl" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="font-display text-lg font-bold">No trips found in this category</p>
          <Link to="/compare" className="mt-3 inline-block text-sm font-bold text-[#2563EB]">
            Compare rides &amp; book your first trip &rarr;
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {filtered.map((b) => (
            <div
              key={b.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-slate-500">{b.bookingCode}</span>
                  <ProviderBadge code={b.providerCode} />
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    {b.status.replace('_', ' ')}
                  </span>
                </div>
                <p className="mt-2 text-sm font-bold">
                  {b.pickupAddress.split(',')[0]} &rarr; {b.dropAddress.split(',')[0]}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {b.vehicleName} • {b.distanceKm} km • {new Date(b.createdAt).toLocaleString()}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="mr-2 text-right">
                  <p className="font-display text-lg font-extrabold">₹{b.finalFare}</p>
                  <p className="text-[11px] text-slate-500">{b.paymentMethod}</p>
                </div>
                <Link
                  to={`/track/${b.id}`}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Track
                </Link>
                <button
                  onClick={() => handleInvoice(b)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
                >
                  <Download className="h-3.5 w-3.5" /> Invoice
                </button>
                <button
                  onClick={() => handleRebook(b)}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#2563EB] px-3 py-2 text-xs font-bold text-white hover:bg-blue-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Rebook
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
