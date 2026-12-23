import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { io, Socket } from 'socket.io-client';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Flag,
  Phone,
  Play,
  Share2,
  Shield,
  Star,
  X,
  XCircle,
} from 'lucide-react';
import { RideMap } from '../components/RideMap';
import { ProviderBadge } from '../components/VehicleIllustration';
import { api } from '../services/api';
import { useUiStore } from '../store/useUiStore';
import { Booking, BookingStatus } from '../types';

const STATUS_STEPS: Array<{ key: BookingStatus; label: string }> = [
  { key: 'SEARCHING', label: 'Searching for Driver' },
  { key: 'DRIVER_ASSIGNED', label: 'Driver Assigned' },
  { key: 'DRIVER_ARRIVING', label: 'Driver Arriving' },
  { key: 'DRIVER_ARRIVED', label: 'Driver Arrived' },
  { key: 'RIDE_STARTED', label: 'Ride Started' },
  { key: 'IN_PROGRESS', label: 'Ride In Progress' },
  { key: 'COMPLETED', label: 'Ride Completed' },
];

export function TrackingPage() {
  const { id } = useParams<{ id: string }>();
  const { addToast, setSosOpen } = useUiStore();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [driverLoc, setDriverLoc] = useState<{ lat: number; lng: number } | null>(null);
  const [liveEta, setLiveEta] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [blockDriver, setBlockDriver] = useState(false);

  const loadBooking = async () => {
    if (!id) return;
    try {
      const res = await api.get(`/rides/${id}`);
      setBooking(res.data.booking);
      if (res.data.booking.review) setReviewSubmitted(true);
    } catch {
      addToast({ type: 'error', title: 'Could not load booking details' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBooking();
  }, [id]);

  useEffect(() => {
    if (!id) return;
    const socketUrl = import.meta.env.VITE_SOCKET_URL || window.location.origin;
    const socket: Socket = io(socketUrl, { withCredentials: true });
    socket.emit('join:booking', id);

    socket.on('ride:status', (payload) => {
      setBooking((prev) =>
        prev
          ? {
              ...prev,
              status: payload.status,
              driver: payload.driver ?? prev.driver,
            }
          : prev
      );
      if (payload.driverLocation) setDriverLoc(payload.driverLocation);
      if (payload.etaMins !== undefined) setLiveEta(payload.etaMins);
      if (payload.status === 'COMPLETED') {
        loadBooking();
      }
    });

    socket.on('ride:location', (payload) => {
      if (payload.driverLocation) setDriverLoc(payload.driverLocation);
      if (payload.etaMins !== undefined) setLiveEta(payload.etaMins);
      setBooking((prev) => (prev ? { ...prev, status: payload.status } : prev));
    });

    const pollTimer = setInterval(() => {
      loadBooking();
    }, 5000);

    return () => {
      clearInterval(pollTimer);
      socket.emit('leave:booking', id);
      socket.disconnect();
    };
  }, [id]);

  const handleCancel = async () => {
    if (!booking) return;
    try {
      await api.post(`/rides/${booking.id}/cancel`, { reason: 'Cancelled by passenger from tracking screen' });
      addToast({ type: 'info', title: 'Ride cancelled', message: 'Prepaid demo fares refunded to wallet.' });
      loadBooking();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Cancel failed';
      addToast({ type: 'error', title: 'Cannot Cancel', message: msg });
    }
  };

  const handleShareTrip = () => {
    if (!booking) return;
    const url = `${window.location.origin}/shared/${booking.shareToken}`;
    navigator.clipboard?.writeText(url);
    addToast({ type: 'success', title: 'Shareable trip link copied!', message: url });
  };

  const handleDownloadInvoice = async () => {
    if (!booking) return;
    try {
      const res = await api.get(`/rides/${booking.id}/invoice`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `RideSync-${booking.bookingCode}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch {
      addToast({ type: 'error', title: 'Failed to download PDF invoice' });
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking) return;
    try {
      await api.post(`/rides/${booking.id}/review`, {
        rating,
        comment,
        tags: rating >= 4 ? ['On Time', 'Smooth Ride'] : ['Needs Improvement'],
      });
      setReviewSubmitted(true);
      addToast({ type: 'success', title: 'Thank you for rating your ride!' });
    } catch {
      addToast({ type: 'error', title: 'Failed to submit review' });
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="skeleton h-96 rounded-2xl" />
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold">Booking not found</h1>
      </div>
    );
  }

  const currentIdx = STATUS_STEPS.findIndex((s) => s.key === booking.status);
  const veh = booking.driver?.vehicles?.[0];

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-extrabold">
              Live Trip Tracking • {booking.bookingCode}
            </h1>
            <ProviderBadge code={booking.providerCode} />
            {booking.isDemo && (
              <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-bold text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                Simulated Demo Tracking
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {booking.distanceKm} km • Est. {liveEta ?? booking.estimatedDurationMins} mins • Final Fare ₹{booking.finalFare}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setSosOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-700 hover:bg-red-100 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
          >
            <AlertTriangle className="h-3.5 w-3.5" /> SOS
          </button>
          <button
            onClick={() => setReportOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
          >
            <Flag className="h-3.5 w-3.5 text-amber-500" /> Report Issue
          </button>
          <button
            onClick={handleShareTrip}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
          >
            <Share2 className="h-3.5 w-3.5 text-[#2563EB]" /> Share Trip
          </button>
          <button
            onClick={handleDownloadInvoice}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
          >
            <Download className="h-3.5 w-3.5 text-[#10B981]" /> PDF Invoice
          </button>
          {booking.bookingType === 'SCHEDULED' && booking.status === 'SEARCHING' && (
            <button
              onClick={async () => {
                await api.post(`/rides/${booking.id}/start-demo-now`);
                addToast({ type: 'info', title: 'Live demo simulation started' });
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <Play className="h-3.5 w-3.5" /> Start Demo Now
            </button>
          )}
          {!['COMPLETED', 'CANCELLED'].includes(booking.status) && (
            <button
              onClick={handleCancel}
              className="inline-flex items-center gap-1.5 rounded-xl bg-red-50 px-3.5 py-2 text-xs font-bold text-red-600 hover:bg-red-100 dark:bg-red-950/50 dark:text-red-300"
            >
              <XCircle className="h-3.5 w-3.5" /> Cancel Ride
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <RideMap
            pickup={{ address: booking.pickupAddress, lat: booking.pickupLat, lng: booking.pickupLng }}
            drop={{ address: booking.dropAddress, lat: booking.dropLat, lng: booking.dropLng }}
            stops={booking.stops}
            driverLocation={driverLoc}
            draggablePins={false}
            heightClass="h-[420px]"
          />
        </div>

        <div className="space-y-4 lg:col-span-5">
          {/* OTP & Driver Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Ride Verification OTP
              </span>
              <span className="rounded-xl bg-[#0F172A] px-3.5 py-1 font-mono text-lg font-extrabold tracking-widest text-[#10B981]">
                {booking.rideOtp}
              </span>
            </div>

            {booking.driver ? (
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#2563EB] to-[#10B981] font-display text-sm font-extrabold text-white">
                    {booking.driver.user.name
                      .split(' ')
                      .map((n) => n[0])
                      .join('')
                      .slice(0, 2)}
                  </div>
                  <div>
                    <p className="font-display text-base font-bold">{booking.driver.user.name}</p>
                    <p className="text-xs text-slate-500">
                      {veh ? `${veh.make} ${veh.model} • ${veh.registrationNumber}` : booking.vehicleName}
                    </p>
                    <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-amber-500">
                      <Star className="h-3.5 w-3.5 fill-amber-400" /> {booking.driver.rating.toFixed(1)} • RideSync Demo Driver
                    </p>
                  </div>
                </div>
                <button
                  onClick={() =>
                    addToast({
                      type: 'info',
                      title: 'Demo Contact Driver',
                      message: `Demo driver line: ${booking.driver?.user.phone || '+91 98450 22233'}`,
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 px-3 py-2 text-xs font-bold text-[#2563EB] dark:bg-blue-950 dark:text-blue-400"
                >
                  <Phone className="h-3.5 w-3.5" /> Contact
                </button>
              </div>
            ) : (
              <p className="mt-3 text-xs text-slate-500">
                {booking.status === 'CANCELLED'
                  ? 'Ride was cancelled.'
                  : 'Assigning an available RideSync demo driver...'}
              </p>
            )}
          </div>

          {/* Live Status Timeline */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-sm font-bold">Live Trip Progress</h2>
            {booking.status === 'CANCELLED' ? (
              <div className="mt-3 rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700 dark:bg-red-950/40 dark:text-red-300">
                Status: CANCELLED
              </div>
            ) : (
              <div className="mt-3 space-y-2.5">
                {STATUS_STEPS.map((step, idx) => {
                  const done = idx <= currentIdx;
                  const active = idx === currentIdx;
                  return (
                    <div key={step.key} className="flex items-center gap-3">
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          done
                            ? 'bg-[#10B981] text-white'
                            : 'bg-slate-100 text-slate-400 dark:bg-slate-800'
                        } ${active ? 'ring-4 ring-emerald-100 dark:ring-emerald-950' : ''}`}
                      >
                        {done ? <CheckCircle2 className="h-3.5 w-3.5" /> : idx + 1}
                      </span>
                      <span
                        className={`text-xs ${
                          active
                            ? 'font-bold text-slate-900 dark:text-white'
                            : done
                            ? 'font-medium text-slate-700 dark:text-slate-300'
                            : 'text-slate-400'
                        }`}
                      >
                        {step.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Rating Box on Completion */}
          {booking.status === 'COMPLETED' && !reviewSubmitted && (
            <form
              onSubmit={handleSubmitReview}
              className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 dark:border-emerald-900/50 dark:bg-emerald-950/20"
            >
              <h3 className="font-display text-sm font-bold">Rate Your Completed Ride</h3>
              <div className="mt-2 flex gap-1.5">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button key={s} type="button" onClick={() => setRating(s)}>
                    <Star
                      className={`h-6 w-6 ${
                        s <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={2}
                placeholder="Share your feedback..."
                className="mt-3 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs outline-none dark:border-slate-700 dark:bg-slate-900"
              />
              <button
                type="submit"
                className="mt-3 w-full rounded-xl bg-[#10B981] py-2 text-xs font-bold text-white"
              >
                Submit Rating
              </button>
            </form>
          )}

          {reviewSubmitted && (
            <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-semibold text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">
              <Shield className="h-4 w-4" /> Ride review submitted. Thank you!
            </div>
          )}
        </div>
      </div>

      {reportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Report Issue / Block Driver</h3>
              <button onClick={() => setReportOpen(false)} className="rounded-lg p-1 text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await api.post('/users/safety/report', {
                  bookingId: booking.id,
                  reason: reportReason,
                  blockDriver,
                });
                setReportOpen(false);
                setReportReason('');
                addToast({ type: 'success', title: 'Safety report submitted' });
              }}
              className="mt-4 space-y-3"
            >
              <textarea
                required
                minLength={4}
                rows={3}
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="Describe what happened..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs outline-none dark:border-slate-700 dark:bg-slate-800"
              />
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={blockDriver}
                  onChange={(e) => setBlockDriver(e.target.checked)}
                  className="accent-red-600"
                />
                Block this demo driver from future rides
              </label>
              <button
                type="submit"
                className="w-full rounded-xl bg-red-600 py-2.5 text-xs font-bold text-white"
              >
                Submit Safety Report
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
