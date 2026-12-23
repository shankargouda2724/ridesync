import { ProviderCode, VehicleCategory } from '../types';

export function ProviderBadge({ code }: { code: ProviderCode }) {
  const styles: Record<ProviderCode, { label: string; bg: string; text: string }> = {
    UBER: { label: 'Uber', bg: 'bg-slate-900 dark:bg-slate-800', text: 'text-white' },
    OLA: { label: 'Ola', bg: 'bg-lime-600', text: 'text-white' },
    RAPIDO: { label: 'Rapido', bg: 'bg-amber-400', text: 'text-slate-950' },
    NAMMA_YATRI: { label: 'Namma Yatri', bg: 'bg-emerald-600', text: 'text-white' },
    RIDESYNC_DEMO: { label: 'RideSync', bg: 'bg-blue-600', text: 'text-white' },
  };
  const s = styles[code] ?? styles.RIDESYNC_DEMO;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold tracking-tight ${s.bg} ${s.text}`}
    >
      {s.label}
    </span>
  );
}

export function VehicleIllustration({
  category,
  className = 'w-20 h-12',
}: {
  category: VehicleCategory;
  className?: string;
}) {
  if (category === 'BIKE_TAXI') {
    return (
      <svg viewBox="0 0 120 72" fill="none" className={className} aria-label="Bike Taxi">
        <circle cx="28" cy="50" r="13" stroke="#0F172A" strokeWidth="5" className="dark:stroke-slate-200" />
        <circle cx="28" cy="50" r="5" fill="#2563EB" />
        <circle cx="92" cy="50" r="13" stroke="#0F172A" strokeWidth="5" className="dark:stroke-slate-200" />
        <circle cx="92" cy="50" r="5" fill="#2563EB" />
        <path d="M28 50L48 28H69L84 42L92 50" stroke="#F59E0B" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M44 26H64L72 19" stroke="#2563EB" strokeWidth="4.5" strokeLinecap="round" />
        <circle cx="77" cy="18" r="4.5" fill="#10B981" />
      </svg>
    );
  }

  if (category === 'AUTO') {
    return (
      <svg viewBox="0 0 120 72" fill="none" className={className} aria-label="Auto Rickshaw">
        <path d="M20 46V26C20 18 28 13 38 13H74C84 13 94 22 97 34L101 46H20Z" fill="#10B981" />
        <path d="M24 26H68L72 38H24V26Z" fill="#0F172A" fillOpacity="0.82" />
        <path d="M74 20H88L95 36H74V20Z" fill="#BAE6FD" />
        <rect x="20" y="38" width="80" height="10" rx="4" fill="#FACC15" />
        <circle cx="34" cy="52" r="10" fill="#0F172A" stroke="#F8FAFC" strokeWidth="3" />
        <circle cx="88" cy="52" r="10" fill="#0F172A" stroke="#F8FAFC" strokeWidth="3" />
      </svg>
    );
  }

  const bodyColor =
    category === 'EV'
      ? '#10B981'
      : category === 'PREMIUM'
      ? '#0F172A'
      : category === 'SUV'
      ? '#1D4ED8'
      : category === 'AIRPORT'
      ? '#0284C7'
      : '#2563EB';

  const isTall = category === 'SUV' || category === 'OUTSTATION' || category === 'RENTALS';

  return (
    <svg viewBox="0 0 130 72" fill="none" className={className} aria-label={category}>
      <path
        d={
          isTall
            ? 'M14 48L18 30C21 20 30 16 42 16H88C98 16 108 23 114 34L118 48H14Z'
            : 'M12 48L18 33C23 23 32 18 44 18H82C93 18 102 25 112 34L118 48H12Z'
        }
        fill={bodyColor}
      />
      <path
        d="M35 23H62V34H26L35 23ZM67 23H85L98 34H67V23Z"
        fill="#E0F2FE"
      />
      <rect x="12" y="42" width="106" height="7" rx="3.5" fill="#1E293B" />
      <circle cx="34" cy="52" r="10.5" fill="#0F172A" stroke="#E2E8F0" strokeWidth="3" />
      <circle cx="34" cy="52" r="4" fill="#94A3B8" />
      <circle cx="96" cy="52" r="10.5" fill="#0F172A" stroke="#E2E8F0" strokeWidth="3" />
      <circle cx="96" cy="52" r="4" fill="#94A3B8" />
      {category === 'EV' && (
        <path d="M62 39L57 46H63L60 52L68 44H62L65 39H62Z" fill="#FEF08A" />
      )}
    </svg>
  );
}
