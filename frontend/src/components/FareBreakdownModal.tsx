import { X } from 'lucide-react';
import { ProviderQuote } from '../types';
import { ProviderBadge } from './VehicleIllustration';

export function FareBreakdownModal({
  quote,
  onClose,
  onBook,
}: {
  quote: ProviderQuote | null;
  onClose: () => void;
  onBook: (q: ProviderQuote) => void;
}) {
  if (!quote) return null;

  const rows: Array<[string, string]> = [
    ['Base Fare', `₹${quote.baseFare.toFixed(2)}`],
    [`Distance Charge (${quote.distanceKm.toFixed(1)} km)`, `₹${quote.distanceCharge.toFixed(2)}`],
    [`Time Charge (~${quote.tripDurationMins} mins)`, `₹${quote.timeCharge.toFixed(2)}`],
    [`Surge (${quote.surgeMultiplier}x)`, `₹${quote.surgeCharge.toFixed(2)}`],
    ['Taxes & Platform Fees', `₹${quote.taxesAndFees.toFixed(2)}`],
  ];
  if (quote.discountAmount > 0) {
    rows.push(['Provider Promo Discount', `-₹${quote.discountAmount.toFixed(2)}`]);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2">
              <ProviderBadge code={quote.providerCode} />
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {quote.isDemo ? 'Simulated Demo Quote' : 'Live Quote'}
              </span>
            </div>
            <h3 className="mt-2 font-display text-xl font-bold text-slate-900 dark:text-white">
              {quote.vehicleName} — Fare Transparency
            </h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-800/60">
          {rows.map(([label, val]) => (
            <div key={label} className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">{label}</span>
              <span className="font-semibold text-slate-900 dark:text-white">{val}</span>
            </div>
          ))}
          <div className="flex items-center justify-between border-t border-slate-200 pt-2 text-base font-bold dark:border-slate-700">
            <span>Estimated Total</span>
            <span className="text-[#2563EB]">₹{quote.estimatedFare}</span>
          </div>
        </div>

        <div className="mt-4 space-y-2 text-xs text-slate-600 dark:text-slate-300">
          <p>
            <strong>Included:</strong> {quote.includedCharges}
          </p>
          <p>
            <strong>Excluded:</strong> {quote.excludedCharges}
          </p>
          <p>
            <strong>Cancellation Policy:</strong> {quote.cancellationPolicy}
          </p>
          <p className="text-[11px] text-slate-400">
            Quote updated {new Date(quote.quoteUpdatedAt).toLocaleTimeString()} • Expires{' '}
            {new Date(quote.expiresAt).toLocaleTimeString()}
          </p>
        </div>

        <div className="mt-5 flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
          >
            Close
          </button>
          <button
            onClick={() => {
              onBook(quote);
              onClose();
            }}
            className="flex-1 rounded-xl bg-[#2563EB] px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
          >
            Continue to Book
          </button>
        </div>
      </div>
    </div>
  );
}
