import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { RouteAlternative, RoutePoint, SimulatedVehicle } from '../types';

interface RideMapProps {
  pickup: RoutePoint;
  drop: RoutePoint;
  stops?: RoutePoint[];
  route?: RouteAlternative | null;
  alternatives?: RouteAlternative[];
  nearbyVehicles?: SimulatedVehicle[];
  driverLocation?: { lat: number; lng: number } | null;
  draggablePins?: boolean;
  pinSelectMode?: 'pickup' | 'drop' | null;
  onPickupDrag?: (lat: number, lng: number) => void;
  onDropDrag?: (lat: number, lng: number) => void;
  onMapSelect?: (lat: number, lng: number) => void;
  onSelectRoute?: (route: RouteAlternative) => void;
  heightClass?: string;
}

function makeCircleIcon(color: string, label: string) {
  return L.divIcon({
    className: 'ridesync-pin',
    html: `<div style="background:${color};color:#fff;width:28px;height:28px;border-radius:999px;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12px;border:3px solid #fff;box-shadow:0 4px 10px rgba(15,23,42,0.35);">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

function makeVehicleIcon(provider: string) {
  const color =
    provider === 'UBER'
      ? '#111827'
      : provider === 'OLA'
      ? '#65A30D'
      : provider === 'RAPIDO'
      ? '#F59E0B'
      : '#059669';
  return L.divIcon({
    className: 'ridesync-veh-pin',
    html: `<div style="background:${color};color:#fff;width:20px;height:20px;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);">${provider[0]}</div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  });
}

export function RideMap({
  pickup,
  drop,
  stops = [],
  route,
  alternatives = [],
  nearbyVehicles = [],
  driverLocation,
  draggablePins = true,
  pinSelectMode = null,
  onPickupDrag,
  onDropDrag,
  onMapSelect,
  onSelectRoute,
  heightClass = 'h-[380px]',
}: RideMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onMapSelectRef = useRef(onMapSelect);
  const pinModeRef = useRef(pinSelectMode);

  onMapSelectRef.current = onMapSelect;
  pinModeRef.current = pinSelectMode;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [pickup.lat, pickup.lng],
      zoom: 12,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    map.on('click', (e: L.LeafletMouseEvent) => {
      if (pinModeRef.current && onMapSelectRef.current) {
        onMapSelectRef.current(e.latlng.lat, e.latlng.lng);
      }
    });

    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // Alternative routes first (dashed slate)
    alternatives.forEach((alt) => {
      if (alt.polyline.length > 1) {
        const poly = L.polyline(alt.polyline, {
          color: '#64748B',
          weight: 4,
          dashArray: '8 8',
          opacity: 0.75,
        }).addTo(group);
        poly.bindTooltip(`${alt.label}: ${alt.distanceKm} km (~${alt.durationMins} min)`);
        if (onSelectRoute) {
          poly.on('click', () => onSelectRoute(alt));
        }
      }
    });

    // Primary route polyline
    if (route && route.polyline.length > 1) {
      L.polyline(route.polyline, {
        color: '#2563EB',
        weight: 5,
        opacity: 0.92,
      }).addTo(group);
    } else {
      L.polyline(
        [
          [pickup.lat, pickup.lng],
          ...stops.map((s) => [s.lat, s.lng] as [number, number]),
          [drop.lat, drop.lng],
        ],
        { color: '#2563EB', weight: 4, dashArray: '6 6', opacity: 0.75 }
      ).addTo(group);
    }

    // Pickup marker
    const pickupMarker = L.marker([pickup.lat, pickup.lng], {
      draggable: draggablePins,
      icon: makeCircleIcon('#2563EB', 'P'),
    }).addTo(group);
    pickupMarker.bindPopup(`<b>Pickup</b><br/>${pickup.address}`);
    if (draggablePins && onPickupDrag) {
      pickupMarker.on('dragend', () => {
        const pos = pickupMarker.getLatLng();
        onPickupDrag(pos.lat, pos.lng);
      });
    }

    // Stop markers
    stops.forEach((s, idx) => {
      L.marker([s.lat, s.lng], {
        icon: makeCircleIcon('#F59E0B', String(idx + 1)),
      })
        .addTo(group)
        .bindPopup(`<b>Stop ${idx + 1}</b><br/>${s.address}`);
    });

    // Drop marker
    const dropMarker = L.marker([drop.lat, drop.lng], {
      draggable: draggablePins,
      icon: makeCircleIcon('#10B981', 'D'),
    }).addTo(group);
    dropMarker.bindPopup(`<b>Drop-off</b><br/>${drop.address}`);
    if (draggablePins && onDropDrag) {
      dropMarker.on('dragend', () => {
        const pos = dropMarker.getLatLng();
        onDropDrag(pos.lat, pos.lng);
      });
    }

    // Simulated nearby vehicles
    nearbyVehicles.forEach((v) => {
      L.marker([v.lat, v.lng], {
        icon: makeVehicleIcon(v.providerCode),
      })
        .addTo(group)
        .bindTooltip(`${v.providerCode} ${v.category} (Demo)`);
    });

    // Live driver location during tracking
    if (driverLocation) {
      L.marker([driverLocation.lat, driverLocation.lng], {
        icon: L.divIcon({
          className: 'ridesync-driver-live',
          html: `<div style="background:#0F172A;color:#10B981;width:32px;height:32px;border-radius:999px;display:flex;align-items:center;justify-content:center;font-size:15px;border:3px solid #10B981;box-shadow:0 4px 12px rgba(16,185,129,0.5);">🚗</div>`,
          iconSize: [32, 32],
          iconAnchor: [16, 16],
        }),
      })
        .addTo(group)
        .bindPopup('<b>Assigned Driver (Live Demo)</b>');
    }

    const bounds = L.latLngBounds([
      [pickup.lat, pickup.lng],
      [drop.lat, drop.lng],
      ...stops.map((s) => [s.lat, s.lng] as [number, number]),
      ...(driverLocation ? [[driverLocation.lat, driverLocation.lng] as [number, number]] : []),
    ]);
    map.fitBounds(bounds, { padding: [46, 46], maxZoom: 14 });
  }, [
    pickup,
    drop,
    stops,
    route,
    alternatives,
    nearbyVehicles,
    driverLocation,
    draggablePins,
  ]);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div ref={containerRef} className={`w-full ${heightClass}`} />
      {pinSelectMode && (
        <div className="pointer-events-none absolute left-3 top-3 z-[400] rounded-full bg-[#0F172A]/90 px-3 py-1 text-xs font-semibold text-white shadow">
          Click anywhere on the map to set {pinSelectMode === 'pickup' ? 'Pickup' : 'Drop-off'} pin
        </div>
      )}
      <div className="pointer-events-none absolute bottom-2 left-2 z-[400] rounded-lg bg-white/90 px-2.5 py-1 text-[10px] font-medium text-slate-600 shadow-sm dark:bg-slate-900/90 dark:text-slate-300">
        Drag P/D pins to adjust • Nearby vehicles are simulated in Demo Mode
      </div>
    </div>
  );
}
