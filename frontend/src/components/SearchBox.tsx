import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpDown,
  Calendar,
  Crosshair,
  MapPin,
  Navigation,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuthStore } from '../store/useAuthStore';
import { useRideStore } from '../store/useRideStore';
import { useUiStore } from '../store/useUiStore';
import { LocationSuggestion } from '../types';
import { t } from '../utils/i18n';

const CITIES = ['Bengaluru', 'Delhi NCR', 'Mumbai', 'Hyderabad', 'Chennai'];

export function SearchBox({
  onPinModeChange,
  compact = false,
}: {
  onPinModeChange?: (mode: 'pickup' | 'drop' | null) => void;
  compact?: boolean;
}) {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { lang, addToast } = useUiStore();
  const {
    city,
    pickup,
    drop,
    stops,
    bookingType,
    scheduledFor,
    recentLocations,
    comparing,
    setCity,
    setPickup,
    setDrop,
    swapLocations,
    addStop,
    updateStop,
    removeStop,
    setBookingSchedule,
    compareRides,
  } = useRideStore();

  const [pickupText, setPickupText] = useState(pickup.address);
  const [dropText, setDropText] = useState(drop.address);
  const [activeField, setActiveField] = useState<'pickup' | 'drop' | number | null>(null);
  const [suggestions, setSuggestions] = useState<LocationSuggestion[]>([]);
  const [savedAddresses, setSavedAddresses] = useState<
    Array<{ id: string; label: string; customName?: string; address: string; lat: number; lng: number }>
  >([]);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    setPickupText(pickup.address);
  }, [pickup.address]);

  useEffect(() => {
    setDropText(drop.address);
  }, [drop.address]);

  useEffect(() => {
    if (user) {
      api
        .get('/users/saved-addresses')
        .then((res) => setSavedAddresses(res.data.addresses || []))
        .catch(() => undefined);
    }
  }, [user]);

  const fetchSuggestions = async (query: string) => {
    try {
      const res = await api.get('/locations/search', { params: { q: query, city } });
      setSuggestions(res.data.locations || []);
    } catch {
      setSuggestions([]);
    }
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      addToast({ type: 'error', title: 'Geolocation not supported by this browser' });
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await api.get('/locations/reverse', {
            params: { lat: pos.coords.latitude, lng: pos.coords.longitude },
          });
          const loc = res.data.location;
          setPickup({ address: loc.address, lat: pos.coords.latitude, lng: pos.coords.longitude });
          addToast({ type: 'success', title: 'Current location detected', message: loc.name });
        } catch {
          setPickup({
            address: `Current Location (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`,
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          });
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        // Helpful demo fallback to MG Road Bengaluru when permission denied
        setPickup({
          address: 'Mahatma Gandhi Rd, Ashok Nagar, Bengaluru',
          lat: 12.9756,
          lng: 77.6066,
        });
        addToast({
          type: 'info',
          title: 'Location permission declined',
          message: 'Using MG Road, Bengaluru as demo pickup point.',
        });
      },
      { timeout: 6000 }
    );
  };

  const handleSelectSuggestion = (item: LocationSuggestion) => {
    const pt = { address: item.address, lat: item.lat, lng: item.lng };
    if (activeField === 'pickup') {
      setPickup(pt);
    } else if (activeField === 'drop') {
      setDrop(pt);
    } else if (typeof activeField === 'number') {
      updateStop(activeField, pt);
    }
    setActiveField(null);
    setSuggestions([]);
  };

  const handleCompare = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await compareRides();
    if (res) {
      navigate('/compare');
    } else {
      addToast({ type: 'error', title: 'Comparison failed', message: 'Check pickup & drop locations' });
    }
  };

  return (
    <form
      onSubmit={handleCompare}
      className={`rounded-3xl border border-slate-200/90 bg-white shadow-xl shadow-slate-200/50 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none ${
        compact ? 'p-4' : 'p-5 sm:p-6'
      }`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-[#2563EB] dark:bg-blue-950/60 dark:text-blue-400">
            City:
          </span>
          <select
            aria-label="Select City"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            {CITIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setBookingSchedule('NOW')}
            className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
              bookingType === 'NOW'
                ? 'bg-white text-[#2563EB] shadow-sm dark:bg-slate-900 dark:text-blue-400'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {t(lang, 'rideNow')}
          </button>
          <button
            type="button"
            onClick={() => setBookingSchedule('SCHEDULED')}
            className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
              bookingType === 'SCHEDULED'
                ? 'bg-white text-[#2563EB] shadow-sm dark:bg-slate-900 dark:text-blue-400'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {t(lang, 'scheduleRide')}
          </button>
        </div>
      </div>

      <div className="relative space-y-2.5">
        {/* Pickup */}
        <div className="relative">
          <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 focus-within:border-[#2563EB] focus-within:bg-white dark:border-slate-700 dark:bg-slate-800/80 dark:focus-within:bg-slate-900">
            <span className="h-3 w-3 shrink-0 rounded-full bg-[#2563EB] ring-4 ring-blue-100 dark:ring-blue-950" />
            <input
              type="text"
              value={pickupText}
              onFocus={() => {
                setActiveField('pickup');
                fetchSuggestions(pickupText);
              }}
              onChange={(e) => {
                setPickupText(e.target.value);
                setActiveField('pickup');
                fetchSuggestions(e.target.value);
              }}
              placeholder={t(lang, 'pickupPlaceholder')}
              aria-label="Pickup Location"
              className="w-full bg-transparent text-sm font-medium text-slate-900 outline-none placeholder:text-slate-400 dark:text-white"
            />
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              disabled={locating}
              className="shrink-0 rounded-lg bg-blue-50 p-1.5 text-[#2563EB] hover:bg-blue-100 dark:bg-blue-950 dark:text-blue-400"
              title={t(lang, 'useCurrentLocation')}
            >
              <Crosshair className={`h-4 w-4 ${locating ? 'animate-spin' : ''}`} />
            </button>
            {onPinModeChange && (
              <button
                type="button"
                onClick={() => onPinModeChange('pickup')}
                className="shrink-0 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-700"
                title="Pick on Map"
              >
                Pin
              </button>
            )}
          </div>
        </div>

        {/* Intermediate Stops */}
        {stops.map((stop, idx) => (
          <div key={idx} className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50/40 px-3.5 py-2 dark:border-amber-900/50 dark:bg-amber-950/20">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-500 text-[10px] font-bold text-white">
              {idx + 1}
            </span>
            <input
              type="text"
              value={stop.address}
              onFocus={() => {
                setActiveField(idx);
                fetchSuggestions(stop.address);
              }}
              onChange={(e) => {
                updateStop(idx, { ...stop, address: e.target.value });
                setActiveField(idx);
                fetchSuggestions(e.target.value);
              }}
              placeholder={`Stop ${idx + 1} address...`}
              className="w-full bg-transparent text-sm text-slate-900 outline-none dark:text-white"
            />
            <button
              type="button"
              onClick={() => removeStop(idx)}
              className="rounded-lg p-1 text-slate-400 hover:text-red-500"
              aria-label="Remove stop"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}

        {/* Drop-off */}
        <div className="relative">
          <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 focus-within:border-[#10B981] focus-within:bg-white dark:border-slate-700 dark:bg-slate-800/80 dark:focus-within:bg-slate-900">
            <span className="h-3 w-3 shrink-0 rounded-full bg-[#10B981] ring-4 ring-emerald-100 dark:ring-emerald-950" />
            <input
              type="text"
              value={dropText}
              onFocus={() => {
                setActiveField('drop');
                fetchSuggestions(dropText);
              }}
              onChange={(e) => {
                setDropText(e.target.value);
                setActiveField('drop');
                fetchSuggestions(e.target.value);
              }}
              placeholder={t(lang, 'dropPlaceholder')}
              aria-label="Drop-off Location"
              className="w-full bg-transparent text-sm font-medium text-slate-900 outline-none placeholder:text-slate-400 dark:text-white"
            />
            <button
              type="button"
              onClick={swapLocations}
              className="shrink-0 rounded-lg bg-slate-200/70 p-1.5 text-slate-700 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200"
              title="Swap pickup and drop-off"
            >
              <ArrowUpDown className="h-4 w-4" />
            </button>
            {onPinModeChange && (
              <button
                type="button"
                onClick={() => onPinModeChange('drop')}
                className="shrink-0 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-700"
                title="Pick on Map"
              >
                Pin
              </button>
            )}
          </div>
        </div>

        {/* Autocomplete Dropdown */}
        {activeField !== null && suggestions.length > 0 && (
          <div className="absolute left-0 right-0 z-30 mt-1 max-h-60 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            {suggestions.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => handleSelectSuggestion(s)}
                className="flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                    {s.name}
                  </p>
                  <p className="truncate text-xs text-slate-500">{s.address}</p>
                </div>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800">
                  {s.city}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {bookingType === 'SCHEDULED' && (
        <div className="mt-3 flex items-center gap-2 rounded-2xl border border-blue-200 bg-blue-50/50 px-3.5 py-2 dark:border-blue-900/50 dark:bg-blue-950/30">
          <Calendar className="h-4 w-4 text-[#2563EB]" />
          <input
            type="datetime-local"
            value={scheduledFor}
            onChange={(e) => setBookingSchedule('SCHEDULED', e.target.value)}
            className="w-full bg-transparent text-xs font-medium text-slate-800 outline-none dark:text-slate-100"
            required
          />
        </div>
      )}

      {/* Quick Chips: Add Stop, Saved Home/Work, Recent */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {stops.length < 4 && (
          <button
            type="button"
            onClick={() =>
              addStop({ address: 'MG Road Metro Station, Bengaluru', lat: 12.9756, lng: 77.6066 })
            }
            className="inline-flex items-center gap-1 rounded-full border border-dashed border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-600 hover:border-blue-400 hover:text-[#2563EB] dark:border-slate-700 dark:text-slate-300"
          >
            <Plus className="h-3.5 w-3.5" /> {t(lang, 'addStop')}
          </button>
        )}

        {savedAddresses.map((addr) => (
          <button
            key={addr.id}
            type="button"
            onClick={() => setDrop({ address: addr.address, lat: addr.lat, lng: addr.lng })}
            className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300"
          >
            <Navigation className="h-3 w-3" /> {addr.customName || addr.label}
          </button>
        ))}

        {recentLocations.slice(0, 2).map((rec, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setDrop(rec)}
            className="max-w-[160px] truncate rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
          >
            Recent: {rec.address.split(',')[0]}
          </button>
        ))}
      </div>

      <button
        type="submit"
        disabled={comparing}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#2563EB] px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-700 disabled:opacity-60"
      >
        <Search className="h-4 w-4" />
        {comparing ? 'Comparing 4 Platforms...' : t(lang, 'compareRides')}
      </button>
    </form>
  );
}
