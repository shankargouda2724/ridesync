import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  BookmarkPlus,
  LayoutGrid,
  Leaf,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Table2,
  TrendingUp,
} from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FareBreakdownModal } from '../components/FareBreakdownModal';
import { FareCard } from '../components/FareCard';
import { FareTable } from '../components/FareTable';
import { RideMap } from '../components/RideMap';
import { SearchBox } from '../components/SearchBox';
import { api } from '../services/api';
import { useAuthStore } from '../store/useAuthStore';
import { useRideStore } from '../store/useRideStore';
import { useUiStore } from '../store/useUiStore';
import { ProviderCode, ProviderQuote, RouteAlternative, VehicleCategory } from '../types';

type SortBy = 'smart' | 'price_asc' | 'price_desc' | 'eta_asc';

export function ComparePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuthStore();
  const { addToast } = useUiStore();
  const {
    pickup,
    drop,
    stops,
    comparison,
    comparing,
    compareError,
    simulateFailureProvider,
    setSimulateFailureProvider,
    compareRides,
    selectQuote,
  } = useRideStore();

  const [viewMode, setViewMode] = useState<'card' | 'table'>('card');
  const [sortBy, setSortBy] = useState<SortBy>('smart');
  const [providerFilter, setProviderFilter] = useState<ProviderCode | 'ALL'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<VehicleCategory | 'ALL'>(
    (searchParams.get('category') as VehicleCategory) || 'ALL'
  );
  const [evOnly, setEvOnly] = useState(false);
  const [offersOnly, setOffersOnly] = useState(false);
  const [minSeats, setMinSeats] = useState(1);
  const [maxPrice, setMaxPrice] = useState<number>(2000);
  const [activeRoute, setActiveRoute] = useState<RouteAlternative | null>(null);
  const [inspectQuote, setInspectQuote] = useState<ProviderQuote | null>(null);
  const [trends, setTrends] = useState<Array<Record<string, string | number>>>([]);
  const [quoteRemainingSecs, setQuoteRemainingSecs] = useState<number>(300);

  useEffect(() => {
    if (!comparison) {
      compareRides();
    }
  }, []);

  useEffect(() => {
    if (comparison?.route) {
      setActiveRoute(comparison.route);
    }
    if (comparison?.generatedAt) {
      const expiresAtMs = new Date(comparison.generatedAt).getTime() + 5 * 60 * 1000;
      const updateTimer = () => {
        setQuoteRemainingSecs(Math.max(0, Math.floor((expiresAtMs - Date.now()) / 1000)));
      };
      updateTimer();
      const iv = setInterval(updateTimer, 1000);
      return () => clearInterval(iv);
    }
  }, [comparison?.searchSessionId]);

  useEffect(() => {
    api
      .get('/rides/fare-trends', {
        params: { origin: pickup.address, dest: drop.address },
      })
      .then((res) => setTrends(res.data.trends || []))
      .catch(() => undefined);
  }, [comparison?.searchSessionId]);

  const filteredQuotes = useMemo(() => {
    const list = comparison?.quotes ?? [];
    const filtered = list.filter((q) => {
      if (providerFilter !== 'ALL' && q.providerCode !== providerFilter) return false;
      if (categoryFilter !== 'ALL' && q.vehicleCategory !== categoryFilter) return false;
      if (evOnly && !q.isElectric) return false;
      if (offersOnly && !q.offerText) return false;
      if (q.seatingCapacity < minSeats) return false;
      if (q.isAvailable && q.estimatedFare > maxPrice) return false;
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (a.isAvailable !== b.isAvailable) return a.isAvailable ? -1 : 1;
      if (sortBy === 'price_asc') return a.estimatedFare - b.estimatedFare;
      if (sortBy === 'price_desc') return b.estimatedFare - a.estimatedFare;
      if (sortBy === 'eta_asc') return a.pickupEtaMins - b.pickupEtaMins;
      return b.smartScore - a.smartScore;
    });
  }, [
    comparison,
    providerFilter,
    categoryFilter,
    evOnly,
    offersOnly,
    minSeats,
    maxPrice,
    sortBy,
  ]);

  const availableCategories = useMemo(() => {
    const set = new Set<VehicleCategory>();
    comparison?.quotes.forEach((q) => set.add(q.vehicleCategory));
    return Array.from(set);
  }, [comparison]);

  const handleBookQuote = (q: ProviderQuote) => {
    selectQuote(q);
    navigate('/book');
  };

  const handleSaveFavouriteRoute = async () => {
    if (!user) {
      addToast({ type: 'info', title: 'Sign in required', message: 'Log in to save favourite routes & price alerts.' });
      navigate('/auth');
      return;
    }
    try {
      const best = comparison?.quotes.find((q) => q.isAvailable)?.estimatedFare ?? 200;
      await api.post('/users/favourite-routes', {
        name: `${pickup.address.split(',')[0]} to ${drop.address.split(',')[0]}`,
        pickupAddress: pickup.address,
        pickupLat: pickup.lat,
        pickupLng: pickup.lng,
        dropAddress: drop.address,
        dropLat: drop.lat,
        dropLng: drop.lng,
        targetMaxFare: Math.max(40, Math.round(best * 0.9)),
        priceAlertEnabled: true,
      });
      addToast({
        type: 'success',
        title: 'Route saved with Price Drop Alert',
        message: 'We will alert you when estimated fares drop below target.',
      });
    } catch {
      addToast({ type: 'error', title: 'Could not save favourite route' });
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Top Route & Search Bar */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <SearchBox compact />
        </div>
        <div className="lg:col-span-7">
          <RideMap
            pickup={pickup}
            drop={drop}
            stops={stops}
            route={activeRoute || comparison?.route}
            alternatives={comparison?.alternatives || []}
            nearbyVehicles={comparison?.nearbyVehicles || []}
            draggablePins={false}
            onSelectRoute={(r) => setActiveRoute(r)}
            heightClass="h-[290px]"
          />
          {comparison && (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center gap-4">
                <span>
                  Distance: <strong>{activeRoute?.distanceKm ?? comparison.distanceKm} km</strong>
                </span>
                <span>
                  Est. Ride Time:{' '}
                  <strong>~{activeRoute?.durationMins ?? comparison.durationMins} mins</strong>
                </span>
                <span className="text-slate-500">
                  Route source: {activeRoute?.source ?? comparison.route.source}
                </span>
                <span
                  className={`font-semibold ${
                    quoteRemainingSecs === 0 ? 'text-red-600' : 'text-emerald-600'
                  }`}
                >
                  {quoteRemainingSecs === 0
                    ? 'Quotes Expired — Refresh for latest fares'
                    : `Quotes valid: ${Math.floor(quoteRemainingSecs / 60)}m ${
                        quoteRemainingSecs % 60
                      }s`}
                </span>
              </div>
              <button
                onClick={handleSaveFavouriteRoute}
                className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:underline"
              >
                <BookmarkPlus className="h-3.5 w-3.5" /> Save Route &amp; Alert
              </button>
            </div>
          )}
          {comparison && comparison.alternatives.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-500">Routes:</span>
              {[comparison.route, ...comparison.alternatives].map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setActiveRoute(r)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                    (activeRoute?.id || comparison.route.id) === r.id
                      ? 'bg-[#2563EB] text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  {r.label} ({r.distanceKm} km, ~{r.durationMins}m)
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Smart Summary Banner */}
      {comparison && (
        <div className="mt-6 rounded-2xl border border-blue-200 bg-gradient-to-r from-blue-50 via-white to-emerald-50 p-4 shadow-sm dark:border-blue-900/50 dark:from-slate-900 dark:via-slate-900 dark:to-emerald-950/30">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2563EB] text-white">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Smart Ride Recommendation ({comparison.summary.mode} MODE)
                  </h2>
                  {comparison.summary.maxPossibleSavings > 0 && (
                    <span className="rounded-full bg-[#10B981] px-2.5 py-0.5 text-xs font-bold text-white">
                      Save up to ₹{comparison.summary.maxPossibleSavings}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                  {comparison.summary.recommendationNote}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Simulate provider failure"
                value={simulateFailureProvider || ''}
                onChange={async (e) => {
                  const val = (e.target.value || undefined) as ProviderCode | undefined;
                  setSimulateFailureProvider(val);
                  setTimeout(() => compareRides(true), 50);
                }}
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="">All Providers Healthy</option>
                <option value="UBER">Simulate Uber API Timeout</option>
                <option value="OLA">Simulate Ola API Outage</option>
                <option value="RAPIDO">Simulate Rapido Outage</option>
                <option value="NAMMA_YATRI">Simulate Namma Yatri Outage</option>
              </select>

              <button
                onClick={() => compareRides(true)}
                disabled={comparing}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F172A] px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-700"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${comparing ? 'animate-spin' : ''}`} />
                Refresh Quotes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Partial Provider Outage Notices */}
      {comparison?.unavailableProviders && comparison.unavailableProviders.length > 0 && (
        <div className="mt-4 space-y-2">
          {comparison.unavailableProviders.map((fail) => (
            <div
              key={fail.providerCode}
              className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                <strong>{fail.providerName} Unavailable:</strong> {fail.reason}. RideSync never invents quotes when a provider fails.
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Filters & View Switcher */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-700 dark:text-slate-200">
            <SlidersHorizontal className="h-3.5 w-3.5" /> Filters:
          </span>

          <select
            aria-label="Filter by provider"
            value={providerFilter}
            onChange={(e) => setProviderFilter(e.target.value as ProviderCode | 'ALL')}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="ALL">All Providers</option>
            <option value="UBER">Uber</option>
            <option value="OLA">Ola</option>
            <option value="RAPIDO">Rapido</option>
            <option value="NAMMA_YATRI">Namma Yatri</option>
          </select>

          <select
            aria-label="Filter by vehicle category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as VehicleCategory | 'ALL')}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="ALL">All Vehicle Types</option>
            {availableCategories.map((c) => (
              <option key={c} value={c}>
                {c.replace('_', ' ')}
              </option>
            ))}
          </select>

          <select
            aria-label="Minimum seats"
            value={minSeats}
            onChange={(e) => setMinSeats(Number(e.target.value))}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
          >
            <option value={1}>Any Seats</option>
            <option value={3}>3+ Seats</option>
            <option value={4}>4+ Seats</option>
            <option value={6}>6+ Seats</option>
          </select>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium dark:border-slate-700">
            <input
              type="checkbox"
              checked={evOnly}
              onChange={(e) => setEvOnly(e.target.checked)}
              className="accent-[#10B981]"
            />
            <Leaf className="h-3.5 w-3.5 text-[#10B981]" /> EV Only
          </label>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium dark:border-slate-700">
            <input
              type="checkbox"
              checked={offersOnly}
              onChange={(e) => setOffersOnly(e.target.checked)}
              className="accent-[#2563EB]"
            />
            With Offers
          </label>

          <div className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-1 text-xs dark:border-slate-700">
            <span>Max ₹{maxPrice}</span>
            <input
              type="range"
              min={50}
              max={2000}
              step={50}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-20 accent-[#2563EB]"
            />
          </div>

          {[100, 200, 500, 2000].map((budget) => (
            <button
              key={budget}
              type="button"
              onClick={() => setMaxPrice(budget)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                maxPrice === budget
                  ? 'bg-[#2563EB] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {budget === 2000 ? 'All Budgets' : `Under ₹${budget}`}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Sort rides"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortBy)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="smart">Sort: Best Value Score</option>
            <option value="price_asc">Sort: Lowest Price</option>
            <option value="price_desc">Sort: Highest Price</option>
            <option value="eta_asc">Sort: Fastest Pickup</option>
          </select>

          <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            <button
              onClick={() => setViewMode('card')}
              className={`rounded-lg p-1.5 ${
                viewMode === 'card' ? 'bg-white text-[#2563EB] shadow-sm dark:bg-slate-900' : 'text-slate-500'
              }`}
              aria-label="Card view"
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`rounded-lg p-1.5 ${
                viewMode === 'table' ? 'bg-white text-[#2563EB] shadow-sm dark:bg-slate-900' : 'text-slate-500'
              }`}
              aria-label="Table view"
            >
              <Table2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Loading Skeletons / Error / Empty / Results */}
      {comparing ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-56 rounded-2xl border border-slate-200 p-5 dark:border-slate-800">
              <div className="skeleton h-5 w-24 rounded-full" />
              <div className="skeleton mt-4 h-12 w-full rounded-xl" />
              <div className="skeleton mt-4 h-8 w-1/2 rounded-lg" />
              <div className="skeleton mt-4 h-10 w-full rounded-xl" />
            </div>
          ))}
        </div>
      ) : compareError ? (
        <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          {compareError}
        </div>
      ) : filteredQuotes.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="font-display text-lg font-bold">No rides match your active filters</p>
          <p className="mt-1 text-xs text-slate-500">
            Try resetting vehicle category, price range, or EV filter.
          </p>
          <button
            onClick={() => {
              setProviderFilter('ALL');
              setCategoryFilter('ALL');
              setEvOnly(false);
              setOffersOnly(false);
              setMinSeats(1);
              setMaxPrice(2000);
            }}
            className="mt-4 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-bold text-white"
          >
            Reset All Filters
          </button>
        </div>
      ) : viewMode === 'card' ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredQuotes.map((q) => (
            <FareCard
              key={q.id}
              quote={q}
              onSelectBook={handleBookQuote}
              onInspectBreakdown={setInspectQuote}
            />
          ))}
        </div>
      ) : (
        <div className="mt-6">
          <FareTable
            quotes={filteredQuotes}
            onSelectBook={handleBookQuote}
            onInspectBreakdown={setInspectQuote}
          />
        </div>
      )}

      {/* Historical Fare Trend Chart */}
      {trends.length > 0 && (
        <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-[#2563EB]" />
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Estimated Time-of-Day Fare Trends (INR)
              </h3>
            </div>
            <span className="text-[11px] text-slate-500">
              Historical estimated data — not guaranteed future fares
            </span>
          </div>

          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="time" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="UBER" stroke="#111827" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="OLA" stroke="#65A30D" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="RAPIDO" stroke="#F59E0B" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="NAMMA_YATRI" stroke="#059669" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <FareBreakdownModal
        quote={inspectQuote}
        onClose={() => setInspectQuote(null)}
        onBook={handleBookQuote}
      />
    </div>
  );
}
