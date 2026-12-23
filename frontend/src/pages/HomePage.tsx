import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  MapPin,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  Zap,
} from 'lucide-react';
import { RideMap } from '../components/RideMap';
import { SearchBox } from '../components/SearchBox';
import { ProviderBadge, VehicleIllustration } from '../components/VehicleIllustration';
import { api } from '../services/api';
import { useRideStore } from '../store/useRideStore';
import { ProviderCode, VehicleCategory } from '../types';

const PROVIDERS: Array<{ code: ProviderCode; name: string; desc: string }> = [
  { code: 'UBER', name: 'Uber', desc: 'Moto, Auto, Go, Premier, XL, Green EV & Airport' },
  { code: 'OLA', name: 'Ola', desc: 'Bike, Auto, Mini, Prime Sedan, SUV, Lux & Electric' },
  { code: 'RAPIDO', name: 'Rapido', desc: 'Fastest Bike Taxis, Autos & Economy Cabs' },
  { code: 'NAMMA_YATRI', name: 'Namma Yatri', desc: 'Zero-commission open Beckn network autos & cabs' },
];

const CATEGORIES: Array<{ cat: VehicleCategory; title: string; subtitle: string }> = [
  { cat: 'BIKE_TAXI', title: 'Bike Taxi', subtitle: 'Beat Bengaluru traffic' },
  { cat: 'AUTO', title: 'Auto Rickshaw', subtitle: 'Quick neighbourhood hops' },
  { cat: 'MINI', title: 'Mini Cab', subtitle: 'Budget AC hatchbacks' },
  { cat: 'SEDAN', title: 'Sedan', subtitle: 'Extra comfort & boot space' },
  { cat: 'SUV', title: 'SUV / XL', subtitle: 'Up to 6 passengers' },
  { cat: 'EV', title: 'Electric Vehicle', subtitle: 'Zero-tailpipe eco rides' },
  { cat: 'AIRPORT', title: 'Airport Rides', subtitle: 'Kempegowda BLR priority' },
  { cat: 'RENTALS', title: 'Rentals & Outstation', subtitle: 'Multi-hour & intercity' },
];

export function HomePage() {
  const navigate = useNavigate();
  const { city, pickup, drop, stops, setPickup, setDrop, compareRides } = useRideStore();
  const [pinMode, setPinMode] = useState<'pickup' | 'drop' | null>(null);
  const [popular, setPopular] = useState<
    Array<{ id: string; name: string; address: string; area: string; lat: number; lng: number }>
  >([]);

  useEffect(() => {
    api
      .get('/locations/popular', { params: { city } })
      .then((res) => setPopular(res.data.locations || []))
      .catch(() => undefined);
  }, [city]);

  const handlePinCoordinate = async (target: 'pickup' | 'drop', lat: number, lng: number) => {
    try {
      const res = await api.get('/locations/reverse', { params: { lat, lng } });
      const pt = { address: res.data.location.address, lat, lng };
      if (target === 'pickup') setPickup(pt);
      else setDrop(pt);
    } catch {
      const pt = { address: `Pinned (${lat.toFixed(4)}, ${lng.toFixed(4)})`, lat, lng };
      if (target === 'pickup') setPickup(pt);
      else setDrop(pt);
    }
    setPinMode(null);
  };

  return (
    <div>
      {/* Hero + Search + Live Map */}
      <section className="relative overflow-hidden bg-gradient-to-b from-blue-50/70 via-[#F8FAFC] to-[#F8FAFC] pb-12 pt-8 dark:from-slate-900 dark:via-[#0F172A] dark:to-[#0F172A]">
        <div className="mx-auto grid max-w-7xl items-start gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="lg:col-span-5"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white px-3 py-1 text-xs font-bold text-[#2563EB] shadow-sm dark:border-blue-900 dark:bg-slate-900 dark:text-blue-400">
              <Sparkles className="h-3.5 w-3.5" /> Bengaluru Smart Mobility Aggregator
            </div>
            <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-[#0F172A] sm:text-4xl lg:text-[42px] lg:leading-[1.15] dark:text-white">
              One Search. Every Ride.{' '}
              <span className="bg-gradient-to-r from-[#2563EB] to-[#10B981] bg-clip-text text-transparent">
                Best Price.
              </span>
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-300">
              Compare live-style demo estimates, pickup ETAs, surge multipliers, and eco impact
              across <strong>Uber</strong>, <strong>Ola</strong>, <strong>Rapido</strong>, and{' '}
              <strong>Namma Yatri</strong> on one unified screen.
            </p>

            <div className="mt-6">
              <SearchBox onPinModeChange={(m) => setPinMode(m)} />
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                <p className="font-display text-lg font-extrabold text-[#2563EB]">4 Apps</p>
                <p className="text-[11px] text-slate-500">Compared at once</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                <p className="font-display text-lg font-extrabold text-[#10B981]">Up to 28%</p>
                <p className="text-[11px] text-slate-500">Estimated savings</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                <p className="font-display text-lg font-extrabold text-slate-900 dark:text-white">10</p>
                <p className="text-[11px] text-slate-500">Vehicle categories</p>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.08 }}
            className="lg:col-span-7"
          >
            <RideMap
              pickup={pickup}
              drop={drop}
              stops={stops}
              pinSelectMode={pinMode}
              onPickupDrag={(lat, lng) => handlePinCoordinate('pickup', lat, lng)}
              onDropDrag={(lat, lng) => handlePinCoordinate('drop', lat, lng)}
              onMapSelect={(lat, lng) => {
                if (pinMode) handlePinCoordinate(pinMode, lat, lng);
              }}
              heightClass="h-[380px] sm:h-[470px]"
            />

            {/* Popular Destinations */}
            <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Popular Destinations in {city}
                </h2>
                <span className="text-[11px] text-slate-500">Click to set drop-off</span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {popular.map((loc) => (
                  <button
                    key={loc.id}
                    onClick={() => setDrop({ address: loc.address, lat: loc.lat, lng: loc.lng })}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-[#2563EB] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <MapPin className="h-3.5 w-3.5 text-[#10B981]" />
                    {loc.name}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Supported Providers */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-[#0F172A] dark:text-white">
              Supported Mobility Providers
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Modular adapter architecture with parallel requests, timeouts &amp; transparent Demo/Live mode.
            </p>
          </div>
          <Link
            to="/compare"
            onClick={() => compareRides()}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] hover:underline"
          >
            Run instant Bengaluru comparison <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PROVIDERS.map((p) => (
            <div
              key={p.code}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
            >
              <ProviderBadge code={p.code} />
              <h3 className="mt-3 font-display text-lg font-bold text-slate-900 dark:text-white">
                {p.name}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {p.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Vehicle Categories */}
      <section className="bg-white py-12 dark:bg-slate-950/60">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-2xl font-extrabold text-[#0F172A] dark:text-white">
            Available Vehicle Categories
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            From nimble bike taxis to zero-emission EVs and spacious SUVs.
          </p>
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {CATEGORIES.map((c) => (
              <button
                key={c.cat}
                onClick={async () => {
                  await compareRides();
                  navigate(`/compare?category=${c.cat}`);
                }}
                className="flex flex-col items-center rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 text-center transition hover:border-blue-300 hover:bg-blue-50/40 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700"
              >
                <VehicleIllustration category={c.cat} className="h-14 w-24" />
                <p className="mt-2 font-display text-sm font-bold text-slate-900 dark:text-white">
                  {c.title}
                </p>
                <p className="text-xs text-slate-500">{c.subtitle}</p>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* How RideSync Works */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="font-display text-2xl font-extrabold text-[#0F172A] dark:text-white">
            How RideSync Works
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Transparent fare breakdown, zero hidden markups, and real-time simulated ride tracking.
          </p>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-4">
          {[
            {
              icon: Compass,
              title: '1. Search Once',
              desc: 'Enter pickup, drop-off, or multi-stop routes with draggable OpenStreetMap pins.',
            },
            {
              icon: TrendingDown,
              title: '2. Compare Transparently',
              desc: 'View base fare, surge, taxes, carbon footprint, and savings across all 4 providers.',
            },
            {
              icon: Zap,
              title: '3. Book or Deep-Link',
              desc: 'Book directly in RideSync Demo Mode or jump to the provider’s official link.',
            },
            {
              icon: ShieldCheck,
              title: '4. Track & Stay Safe',
              desc: 'Live Socket.IO map tracking, 4-digit OTP verification, trip sharing & PDF invoices.',
            },
          ].map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.title}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB] dark:bg-blue-950 dark:text-blue-400">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-3 font-display text-base font-bold text-slate-900 dark:text-white">
                  {step.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {step.desc}
                </p>
              </div>
            );
          })}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-6 py-4 text-xs font-medium text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
          <span>
            Ready to test immediately? Sign in with one click on the Login page using our Passenger, Demo Driver, or Admin demo accounts!
          </span>
          <Link to="/auth" className="font-bold text-[#2563EB] underline">
            Open Demo Accounts
          </Link>
        </div>
      </section>
    </div>
  );
}
