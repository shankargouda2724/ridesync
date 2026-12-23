import { create } from 'zustand';
import { ComparisonResult, ProviderCode, ProviderQuote, RoutePoint } from '../types';
import { api } from '../services/api';

interface RideSearchState {
  city: string;
  pickup: RoutePoint;
  drop: RoutePoint;
  stops: RoutePoint[];
  bookingType: 'NOW' | 'SCHEDULED';
  scheduledFor: string;
  recentLocations: RoutePoint[];
  comparison: ComparisonResult | null;
  selectedQuote: ProviderQuote | null;
  comparing: boolean;
  compareError: string | null;
  simulateFailureProvider?: ProviderCode;
  setCity: (city: string) => void;
  setPickup: (point: RoutePoint) => void;
  setDrop: (point: RoutePoint) => void;
  swapLocations: () => void;
  addStop: (point: RoutePoint) => void;
  updateStop: (idx: number, point: RoutePoint) => void;
  removeStop: (idx: number) => void;
  setBookingSchedule: (type: 'NOW' | 'SCHEDULED', scheduledFor?: string) => void;
  setSimulateFailureProvider: (code?: ProviderCode) => void;
  selectQuote: (quote: ProviderQuote) => void;
  compareRides: (bypassCache?: boolean) => Promise<ComparisonResult | null>;
}

const CITY_DEFAULTS: Record<string, { pickup: RoutePoint; drop: RoutePoint }> = {
  Bengaluru: {
    pickup: { address: '100 Feet Rd, Indiranagar, Bengaluru', lat: 12.9784, lng: 77.6408 },
    drop: { address: '80 Feet Rd, Koramangala 4th Block, Bengaluru', lat: 12.9352, lng: 77.6245 },
  },
  'Delhi NCR': {
    pickup: { address: 'Rajiv Chowk, Connaught Place, New Delhi', lat: 28.6315, lng: 77.2167 },
    drop: { address: 'Cyber Hub, DLF Phase 2, Gurugram', lat: 28.495, lng: 77.0895 },
  },
  Mumbai: {
    pickup: { address: 'G Block BKC, Bandra East, Mumbai', lat: 19.0653, lng: 72.8681 },
    drop: { address: 'Chhatrapati Shivaji Terminus, Fort, Mumbai', lat: 18.9398, lng: 72.8355 },
  },
  Hyderabad: {
    pickup: { address: 'Madhapur, HITEC City, Hyderabad', lat: 17.4435, lng: 78.3772 },
    drop: { address: 'Banjara Hills Rd No. 12, Hyderabad', lat: 17.4156, lng: 78.4347 },
  },
  Chennai: {
    pickup: { address: 'Tidel Park, Taramani, Chennai', lat: 12.9896, lng: 80.2485 },
    drop: { address: 'Anna Salai, Guindy, Chennai', lat: 13.0067, lng: 80.2206 },
  },
};

const DEFAULT_PICKUP: RoutePoint = CITY_DEFAULTS.Bengaluru.pickup;
const DEFAULT_DROP: RoutePoint = CITY_DEFAULTS.Bengaluru.drop;

function loadRecent(): RoutePoint[] {
  try {
    const raw = localStorage.getItem('ridesync_recent_locations');
    return raw ? JSON.parse(raw) : [DEFAULT_PICKUP, DEFAULT_DROP];
  } catch {
    return [DEFAULT_PICKUP, DEFAULT_DROP];
  }
}

function saveRecent(points: RoutePoint[]) {
  try {
    const unique = points.filter(
      (p, idx, arr) => arr.findIndex((x) => x.address === p.address) === idx
    );
    localStorage.setItem('ridesync_recent_locations', JSON.stringify(unique.slice(0, 6)));
  } catch {
    // ignore storage errors
  }
}

export const useRideStore = create<RideSearchState>((set, get) => ({
  city: 'Bengaluru',
  pickup: DEFAULT_PICKUP,
  drop: DEFAULT_DROP,
  stops: [],
  bookingType: 'NOW',
  scheduledFor: '',
  recentLocations: loadRecent(),
  comparison: null,
  selectedQuote: null,
  comparing: false,
  compareError: null,
  simulateFailureProvider: undefined,

  setCity: (city) => {
    const preset = CITY_DEFAULTS[city];
    if (preset) {
      set({ city, pickup: preset.pickup, drop: preset.drop, stops: [] });
    } else {
      set({ city });
    }
  },

  setPickup: (point) => {
    const recent = [point, ...get().recentLocations];
    saveRecent(recent);
    set({ pickup: point, recentLocations: recent.slice(0, 6) });
  },

  setDrop: (point) => {
    const recent = [point, ...get().recentLocations];
    saveRecent(recent);
    set({ drop: point, recentLocations: recent.slice(0, 6) });
  },

  swapLocations: () => {
    const { pickup, drop } = get();
    set({ pickup: drop, drop: pickup });
  },

  addStop: (point) => {
    if (get().stops.length >= 4) return;
    set({ stops: [...get().stops, point] });
  },

  updateStop: (idx, point) => {
    const next = [...get().stops];
    next[idx] = point;
    set({ stops: next });
  },

  removeStop: (idx) => {
    set({ stops: get().stops.filter((_, i) => i !== idx) });
  },

  setBookingSchedule: (bookingType, scheduledFor) =>
    set({ bookingType, scheduledFor: scheduledFor ?? get().scheduledFor }),

  setSimulateFailureProvider: (simulateFailureProvider) => set({ simulateFailureProvider }),

  selectQuote: (selectedQuote) => set({ selectedQuote }),

  compareRides: async (bypassCache = false) => {
    const { pickup, drop, stops, scheduledFor, bookingType, simulateFailureProvider } = get();
    set({ comparing: true, compareError: null });
    try {
      const res = await api.post('/rides/compare', {
        pickup,
        drop,
        stops,
        scheduledFor: bookingType === 'SCHEDULED' && scheduledFor ? scheduledFor : undefined,
        bypassCache,
        simulateFailureProvider,
      });
      set({ comparison: res.data, comparing: false });
      return res.data as ComparisonResult;
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Unable to compare fares right now. Please try again.';
      set({ comparing: false, compareError: message });
      return null;
    }
  },
}));
