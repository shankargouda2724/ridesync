import crypto from 'crypto';

export interface Coordinates {
  lat: number;
  lng: number;
}

const EARTH_RADIUS_KM = 6371;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Computes great-circle distance in km using the Haversine formula.
 */
export function haversineDistanceKm(a: Coordinates, b: Coordinates): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);

  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Estimates realistic urban road distance (1.28x straight-line factor) across multiple stops.
 */
export function calculateMultiStopRouteMetrics(points: Coordinates[]): {
  distanceKm: number;
  durationMins: number;
  polyline: [number, number][];
} {
  if (points.length < 2) {
    return { distanceKm: 0, durationMins: 0, polyline: [] };
  }

  let totalStraightKm = 0;
  const polyline: [number, number][] = [];

  for (let i = 0; i < points.length - 1; i++) {
    const start = points[i];
    const end = points[i + 1];
    totalStraightKm += haversineDistanceKm(start, end);

    const steps = 12;
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const curveOffset = Math.sin(t * Math.PI) * 0.0022 * (i % 2 === 0 ? 1 : -1);
      polyline.push([
        Number((start.lat + (end.lat - start.lat) * t + curveOffset).toFixed(6)),
        Number((start.lng + (end.lng - start.lng) * t - curveOffset * 0.7).toFixed(6)),
      ]);
    }
  }

  const last = points[points.length - 1];
  polyline.push([last.lat, last.lng]);

  const roadDistanceKm = Number(Math.max(1.2, totalStraightKm * 1.28).toFixed(2));
  // Average Bengaluru urban speed ~21 km/h + 3 min pickup/intersection buffer
  const durationMins = Math.max(6, Math.round((roadDistanceKm / 21) * 60 + 3));

  return { distanceKm: roadDistanceKm, durationMins, polyline };
}

export function generateRouteKey(origin: string, dest: string): string {
  const norm = `${origin.trim().toLowerCase()}::${dest.trim().toLowerCase()}`;
  return crypto.createHash('sha1').update(norm).digest('hex').slice(0, 16);
}

export function generateBookingCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `RS-${suffix}`;
}

export function generateOtp(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}
