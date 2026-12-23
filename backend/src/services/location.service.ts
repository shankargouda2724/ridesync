import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { calculateMultiStopRouteMetrics, Coordinates, haversineDistanceKm } from '../utils/geo';

export interface LocationSuggestion {
  id: string;
  name: string;
  address: string;
  area: string;
  city: string;
  lat: number;
  lng: number;
  category: string;
  source: 'LOCAL' | 'OSM_NOMINATIM';
}

export interface RouteAlternative {
  id: string;
  label: string;
  distanceKm: number;
  durationMins: number;
  polyline: [number, number][];
  source: 'OSRM' | 'SIMULATED';
}

export interface SimulatedNearbyVehicle {
  id: string;
  providerCode: 'UBER' | 'OLA' | 'RAPIDO' | 'NAMMA_YATRI';
  category: 'BIKE_TAXI' | 'AUTO' | 'MINI' | 'SEDAN' | 'EV';
  lat: number;
  lng: number;
  heading: number;
}

let lastNominatimCall = 0;

async function respectfulFetch(url: string, timeoutMs = 2200): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': env.MAP_USER_AGENT,
        Accept: 'application/json',
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function searchLocations(query: string, city?: string): Promise<LocationSuggestion[]> {
  const trimmed = query.trim();
  const dbRows = await prisma.location.findMany({
    where: {
      ...(city && city !== 'All' ? { city: { equals: city, mode: 'insensitive' } } : {}),
      ...(trimmed
        ? {
            OR: [
              { name: { contains: trimmed, mode: 'insensitive' } },
              { address: { contains: trimmed, mode: 'insensitive' } },
              { area: { contains: trimmed, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    orderBy: [{ isPopular: 'desc' }, { searchCount: 'desc' }],
    take: 10,
  });

  const localSuggestions: LocationSuggestion[] = dbRows.map((r) => ({
    id: r.id,
    name: r.name,
    address: r.address,
    area: r.area,
    city: r.city,
    lat: r.lat,
    lng: r.lng,
    category: r.category,
    source: 'LOCAL',
  }));

  if (localSuggestions.length >= 4 || trimmed.length < 3 || env.NODE_ENV === 'test') {
    return localSuggestions;
  }

  // Respect OpenStreetMap Nominatim 1 req/sec usage policy
  const now = Date.now();
  if (now - lastNominatimCall < 1100) {
    return localSuggestions;
  }
  lastNominatimCall = now;

  try {
    const q = city ? `${trimmed}, ${city}, India` : `${trimmed}, India`;
    const url = `${env.NOMINATIM_BASE_URL}/search?format=json&limit=5&countrycodes=in&q=${encodeURIComponent(
      q
    )}`;
    const res = await respectfulFetch(url, 2000);
    if (!res.ok) return localSuggestions;
    const data = (await res.json()) as Array<{
      place_id: number;
      display_name: string;
      lat: string;
      lon: string;
      type?: string;
    }>;

    const osmSuggestions: LocationSuggestion[] = data.map((item) => {
      const parts = item.display_name.split(',').map((s) => s.trim());
      return {
        id: `osm-${item.place_id}`,
        name: parts[0] || item.display_name,
        address: item.display_name,
        area: parts[1] || parts[0] || 'India',
        city: city || parts[2] || 'Bengaluru',
        lat: Number(item.lat),
        lng: Number(item.lon),
        category: item.type?.toUpperCase() || 'PLACE',
        source: 'OSM_NOMINATIM',
      };
    });

    return [...localSuggestions, ...osmSuggestions].slice(0, 10);
  } catch {
    return localSuggestions;
  }
}

export async function reverseGeocode(lat: number, lng: number): Promise<LocationSuggestion> {
  // Check nearest seeded location first
  const allLocs = await prisma.location.findMany();
  let nearest = allLocs[0];
  let bestDist = Infinity;
  for (const loc of allLocs) {
    const d = haversineDistanceKm({ lat, lng }, { lat: loc.lat, lng: loc.lng });
    if (d < bestDist) {
      bestDist = d;
      nearest = loc;
    }
  }

  if (nearest && bestDist < 0.8) {
    return {
      id: nearest.id,
      name: nearest.name,
      address: nearest.address,
      area: nearest.area,
      city: nearest.city,
      lat,
      lng,
      category: nearest.category,
      source: 'LOCAL',
    };
  }

  const now = Date.now();
  if (env.NODE_ENV !== 'test' && now - lastNominatimCall >= 1100) {
    lastNominatimCall = now;
    try {
      const url = `${env.NOMINATIM_BASE_URL}/reverse?format=json&lat=${lat}&lon=${lng}`;
      const res = await respectfulFetch(url, 2000);
      if (res.ok) {
        const data = (await res.json()) as {
          place_id?: number;
          display_name?: string;
          address?: { suburb?: string; city?: string; town?: string };
        };
        if (data.display_name) {
          const parts = data.display_name.split(',').map((s) => s.trim());
          return {
            id: `osm-rev-${data.place_id ?? Date.now()}`,
            name: parts[0] || 'Pinned Location',
            address: data.display_name,
            area: data.address?.suburb || parts[1] || 'Pinned Area',
            city: data.address?.city || data.address?.town || 'Bengaluru',
            lat,
            lng,
            category: 'PINNED',
            source: 'OSM_NOMINATIM',
          };
        }
      }
    } catch {
      // Fallback below
    }
  }

  return {
    id: `pin-${lat.toFixed(4)}-${lng.toFixed(4)}`,
    name: nearest ? `Near ${nearest.name}` : `Pinned (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
    address: nearest
      ? `Near ${nearest.address} (${lat.toFixed(4)}, ${lng.toFixed(4)})`
      : `Coordinates ${lat.toFixed(4)}, ${lng.toFixed(4)}`,
    area: nearest?.area ?? 'Custom Pin',
    city: nearest?.city ?? 'Bengaluru',
    lat,
    lng,
    category: 'PINNED',
    source: 'LOCAL',
  };
}

export async function calculateRoute(points: Coordinates[]): Promise<{
  primary: RouteAlternative;
  alternatives: RouteAlternative[];
  nearbyVehicles: SimulatedNearbyVehicle[];
}> {
  const fallback = calculateMultiStopRouteMetrics(points);
  let primary: RouteAlternative = {
    id: 'route-primary',
    label: 'Fastest Route',
    distanceKm: fallback.distanceKm,
    durationMins: fallback.durationMins,
    polyline: fallback.polyline,
    source: 'SIMULATED',
  };
  const alternatives: RouteAlternative[] = [];

  if (env.NODE_ENV !== 'test' && points.length >= 2) {
    try {
      const coordStr = points.map((p) => `${p.lng},${p.lat}`).join(';');
      const url = `${env.OSRM_BASE_URL}/route/v1/driving/${coordStr}?overview=full&geometries=geojson&alternatives=true`;
      const res = await respectfulFetch(url, 2500);
      if (res.ok) {
        const data = (await res.json()) as {
          code: string;
          routes?: Array<{
            distance: number;
            duration: number;
            geometry: { coordinates: [number, number][] };
          }>;
        };
        if (data.code === 'Ok' && data.routes && data.routes.length > 0) {
          const [first, ...rest] = data.routes;
          primary = {
            id: 'route-osrm-0',
            label: 'Recommended Route (OSRM)',
            distanceKm: Number((first.distance / 1000).toFixed(2)),
            durationMins: Math.max(5, Math.round(first.duration / 60)),
            polyline: first.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
            source: 'OSRM',
          };

          rest.slice(0, 2).forEach((r, idx) => {
            alternatives.push({
              id: `route-osrm-${idx + 1}`,
              label: `Alternate Route ${idx + 1}`,
              distanceKm: Number((r.distance / 1000).toFixed(2)),
              durationMins: Math.max(5, Math.round(r.duration / 60)),
              polyline: r.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
              source: 'OSRM',
            });
          });
        }
      }
    } catch {
      // Keep graceful simulated fallback
    }
  }

  if (alternatives.length === 0 && points.length >= 2) {
    // Provide a scenic/arterial simulated alternate route option
    const altPoints = points.map((p, idx) =>
      idx === 0 || idx === points.length - 1
        ? p
        : { lat: p.lat + 0.004, lng: p.lng - 0.004 }
    );
    const mid = {
      lat: (points[0].lat + points[points.length - 1].lat) / 2 + 0.008,
      lng: (points[0].lng + points[points.length - 1].lng) / 2 - 0.006,
    };
    const altMetrics = calculateMultiStopRouteMetrics([points[0], mid, ...altPoints.slice(1)]);
    alternatives.push({
      id: 'route-alt-1',
      label: 'Alternate Outer Ring Route',
      distanceKm: Number((primary.distanceKm * 1.12).toFixed(2)),
      durationMins: Math.round(primary.durationMins * 1.15),
      polyline: altMetrics.polyline,
      source: 'SIMULATED',
    });
  }

  const origin = points[0] ?? { lat: 12.9716, lng: 77.5946 };
  const providers: SimulatedNearbyVehicle['providerCode'][] = [
    'UBER',
    'OLA',
    'RAPIDO',
    'NAMMA_YATRI',
  ];
  const categories: SimulatedNearbyVehicle['category'][] = [
    'BIKE_TAXI',
    'AUTO',
    'MINI',
    'SEDAN',
    'EV',
  ];

  const nearbyVehicles: SimulatedNearbyVehicle[] = Array.from({ length: 8 }).map((_, idx) => ({
    id: `demo-veh-${idx + 1}`,
    providerCode: providers[idx % providers.length],
    category: categories[idx % categories.length],
    lat: Number((origin.lat + (Math.sin(idx * 1.7) * 0.007)).toFixed(6)),
    lng: Number((origin.lng + (Math.cos(idx * 1.9) * 0.007)).toFixed(6)),
    heading: (idx * 45) % 360,
  }));

  return { primary, alternatives, nearbyVehicles };
}
