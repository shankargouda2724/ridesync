import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Car, CheckCircle2, DollarSign, Power, ShieldAlert, Star } from 'lucide-react';
import { api } from '../services/api';
import { useAuthStore } from '../store/useAuthStore';
import { useUiStore } from '../store/useUiStore';
import { Booking, VehicleCategory } from '../types';

export function DriverDashboardPage() {
  const { user, fetchMe } = useAuthStore();
  const { addToast } = useUiStore();

  const [driver, setDriver] = useState<{
    id: string;
    verificationStatus: string;
    isOnline: boolean;
    rating: number;
    totalTrips: number;
    totalEarnings: number;
    vehicles: Array<{ make: string; model: string; registrationNumber: string; category: string }>;
  } | null>(null);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [openRequests, setOpenRequests] = useState<Booking[]>([]);
  const [activeTrips, setActiveTrips] = useState<Booking[]>([]);
  const [earnings, setEarnings] = useState<{
    dailyEarnings: number;
    monthlyEarnings: number;
    totalEarnings: number;
    totalTrips: number;
    rating: number;
  } | null>(null);
  const [otpInputs, setOtpInputs] = useState<Record<string, string>>({});

  // Onboarding state
  const [licenseNumber, setLicenseNumber] = useState('');
  const [aadharLast4, setAadharLast4] = useState('');
  const [regNumber, setRegNumber] = useState('');
  const [make, setMake] = useState('Maruti Suzuki');
  const [model, setModel] = useState('Dzire');
  const [color, setColor] = useState('White');
  const [category, setCategory] = useState<VehicleCategory>('SEDAN');

  const loadDriverData = async () => {
    try {
      const prof = await api.get('/driver/profile');
      setDriver(prof.data.driver);
      setNeedsOnboarding(false);
      const [reqRes, earnRes] = await Promise.all([
        api.get('/driver/requests'),
        api.get('/driver/earnings'),
      ]);
      setOpenRequests(reqRes.data.openRequests || []);
      setActiveTrips(reqRes.data.activeTrips || []);
      setEarnings(earnRes.data.summary);
    } catch {
      setNeedsOnboarding(true);
    }
  };

  useEffect(() => {
    if (user && (user.role === 'DRIVER' || user.role === 'ADMIN')) {
      loadDriverData();
    } else if (user) {
      setNeedsOnboarding(true);
    }
  }, [user?.id, user?.role]);

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold">RideSync Demo Driver Portal</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Sign in with our Demo Driver account or register as a new demo driver to accept rides and track earnings.
        </p>
        <Link
          to="/auth"
          className="mt-5 inline-block rounded-xl bg-[#10B981] px-5 py-2.5 text-sm font-bold text-slate-950"
        >
          Sign In as Demo Driver
        </Link>
      </div>
    );
  }

  const handleOnboard = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/driver/register', {
        licenseNumber,
        aadharLast4,
        registrationNumber: regNumber,
        make,
        model,
        color,
        category,
        capacity: category === 'BIKE_TAXI' ? 1 : category === 'AUTO' ? 3 : 4,
      });
      await fetchMe();
      addToast({
        type: 'success',
        title: 'Driver Application Submitted',
        message: 'Pending Admin verification in RideSync Demo Driver module.',
      });
      loadDriverData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Onboarding failed';
      addToast({ type: 'error', title: 'Error', message: msg });
    }
  };

  const toggleOnline = async () => {
    if (!driver) return;
    try {
      const res = await api.patch('/driver/availability', { isOnline: !driver.isOnline });
      setDriver({ ...driver, isOnline: res.data.driver.isOnline });
      addToast({
        type: 'info',
        title: res.data.driver.isOnline ? 'You are now ONLINE' : 'You are now OFFLINE',
      });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Cannot toggle status';
      addToast({ type: 'error', title: 'Availability Blocked', message: msg });
    }
  };

  const handleAccept = async (bookingId: string) => {
    try {
      await api.post('/driver/accept-ride', { bookingId });
      addToast({ type: 'success', title: 'Ride accepted!' });
      loadDriverData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Could not accept';
      addToast({ type: 'error', title: 'Error', message: msg });
    }
  };

  const handleProgressStatus = async (
    bookingId: string,
    status: 'DRIVER_ARRIVING' | 'DRIVER_ARRIVED' | 'RIDE_STARTED' | 'IN_PROGRESS' | 'COMPLETED'
  ) => {
    try {
      await api.post('/driver/update-status', {
        bookingId,
        status,
        otp: otpInputs[bookingId],
      });
      addToast({ type: 'success', title: `Trip updated to ${status.replace('_', ' ')}` });
      loadDriverData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Update failed';
      addToast({ type: 'error', title: 'Status Error', message: msg });
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          <strong>Independent RideSync Demo Driver Module:</strong> Drivers here operate solely within
          RideSync’s demonstration dispatch simulator and do not represent employees or registered
          partners of Uber, Ola, Rapido, or Namma Yatri.
        </span>
      </div>

      {needsOnboarding ? (
        <form
          onSubmit={handleOnboard}
          className="mx-auto max-w-xl space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-md dark:border-slate-800 dark:bg-slate-900"
        >
          <h1 className="font-display text-xl font-extrabold">Register as RideSync Demo Driver</h1>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              required
              value={licenseNumber}
              onChange={(e) => setLicenseNumber(e.target.value)}
              placeholder="Driving License (e.g. KA03-2021001122)"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <input
              required
              maxLength={4}
              minLength={4}
              value={aadharLast4}
              onChange={(e) => setAadharLast4(e.target.value)}
              placeholder="Last 4 digits of ID"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <input
              required
              value={regNumber}
              onChange={(e) => setRegNumber(e.target.value)}
              placeholder="Vehicle Reg (e.g. KA-01-RS-1234)"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as VehicleCategory)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="BIKE_TAXI">Bike Taxi</option>
              <option value="AUTO">Auto Rickshaw</option>
              <option value="MINI">Mini Cab</option>
              <option value="SEDAN">Sedan</option>
              <option value="SUV">SUV</option>
              <option value="EV">Electric Vehicle</option>
            </select>
            <input
              required
              value={make}
              onChange={(e) => setMake(e.target.value)}
              placeholder="Make"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <input
              required
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="Model"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <input
            required
            value={color}
            onChange={(e) => setColor(e.target.value)}
            placeholder="Vehicle Color"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-[#2563EB] py-3 text-xs font-bold text-white"
          >
            Submit Demo Driver Application
          </button>
        </form>
      ) : (
        driver && (
          <div className="space-y-6">
            {/* Driver Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                  <Car className="h-6 w-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="font-display text-xl font-extrabold">{user.name}</h1>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        driver.verificationStatus === 'VERIFIED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {driver.verificationStatus}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    {driver.vehicles[0]
                      ? `${driver.vehicles[0].make} ${driver.vehicles[0].model} • ${driver.vehicles[0].registrationNumber}`
                      : 'Demo Partner Vehicle'}
                  </p>
                </div>
              </div>

              <button
                onClick={toggleOnline}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                  driver.isOnline
                    ? 'bg-[#10B981] text-white'
                    : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <Power className="h-4 w-4" />
                {driver.isOnline ? 'ONLINE (Accepting Demo Rides)' : 'OFFLINE'}
              </button>
            </div>

            {/* Earnings Cards */}
            <div className="grid gap-4 sm:grid-cols-4">
              {[
                { label: "Today's Earnings", val: `₹${earnings?.dailyEarnings ?? 0}`, icon: DollarSign },
                { label: 'Monthly Earnings', val: `₹${earnings?.monthlyEarnings ?? 0}`, icon: DollarSign },
                { label: 'Total Completed Trips', val: earnings?.totalTrips ?? driver.totalTrips, icon: CheckCircle2 },
                { label: 'Driver Rating', val: `${(earnings?.rating ?? driver.rating).toFixed(1)} ★`, icon: Star },
              ].map((c) => {
                const Icon = c.icon;
                return (
                  <div
                    key={c.label}
                    className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>{c.label}</span>
                      <Icon className="h-4 w-4 text-[#2563EB]" />
                    </div>
                    <p className="mt-2 font-display text-2xl font-extrabold">{c.val}</p>
                  </div>
                );
              })}
            </div>

            {/* Active Trips */}
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="font-display text-base font-bold">Incoming Demo Ride Requests</h2>
                <div className="mt-3 space-y-3">
                  {openRequests.length === 0 ? (
                    <p className="text-xs text-slate-500">No open requests right now. Book a ride as a passenger to see it here!</p>
                  ) : (
                    openRequests.map((req) => (
                      <div key={req.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-bold">{req.bookingCode}</span>
                          <span className="font-display text-base font-extrabold text-[#10B981]">
                            ₹{req.finalFare}
                          </span>
                        </div>
                        <p className="mt-1 text-xs font-semibold">
                          {req.pickupAddress.split(',')[0]} &rarr; {req.dropAddress.split(',')[0]}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {req.distanceKm} km • {req.vehicleCategory}
                        </p>
                        <div className="mt-3 flex gap-2">
                          <button
                            onClick={() => handleAccept(req.id)}
                            className="flex-1 rounded-lg bg-[#10B981] py-2 text-xs font-bold text-white"
                          >
                            Accept Ride
                          </button>
                          <button
                            onClick={async () => {
                              await api.post('/driver/reject-ride', { bookingId: req.id });
                              setOpenRequests((prev) => prev.filter((x) => x.id !== req.id));
                            }}
                            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700"
                          >
                            Skip
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="font-display text-base font-bold">My Active Trips</h2>
                <div className="mt-3 space-y-3">
                  {activeTrips.length === 0 ? (
                    <p className="text-xs text-slate-500">No active trips assigned.</p>
                  ) : (
                    activeTrips.map((trip) => (
                      <div key={trip.id} className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 dark:border-blue-900 dark:bg-blue-950/20">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-bold">{trip.bookingCode}</span>
                          <span className="rounded-full bg-[#2563EB] px-2 py-0.5 text-[10px] font-bold text-white">
                            {trip.status}
                          </span>
                        </div>
                        <p className="mt-1 text-xs font-semibold">
                          {trip.pickupAddress.split(',')[0]} &rarr; {trip.dropAddress.split(',')[0]}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {trip.status === 'DRIVER_ASSIGNED' && (
                            <button
                              onClick={() => handleProgressStatus(trip.id, 'DRIVER_ARRIVED')}
                              className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-white"
                            >
                              Mark Arrived
                            </button>
                          )}
                          {(trip.status === 'DRIVER_ARRIVED' || trip.status === 'DRIVER_ARRIVING') && (
                            <div className="flex items-center gap-2">
                              <input
                                value={otpInputs[trip.id] || ''}
                                onChange={(e) =>
                                  setOtpInputs((p) => ({ ...p, [trip.id]: e.target.value }))
                                }
                                placeholder="4-digit OTP"
                                className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                              />
                              <button
                                onClick={() => handleProgressStatus(trip.id, 'RIDE_STARTED')}
                                className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-bold text-white"
                              >
                                Verify OTP &amp; Start
                              </button>
                            </div>
                          )}
                          {(trip.status === 'RIDE_STARTED' || trip.status === 'IN_PROGRESS') && (
                            <button
                              onClick={() => handleProgressStatus(trip.id, 'COMPLETED')}
                              className="rounded-lg bg-[#10B981] px-3 py-1.5 text-xs font-bold text-white"
                            >
                              Complete Trip
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )
      )}
    </div>
  );
}
