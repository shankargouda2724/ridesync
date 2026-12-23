import { Clock, ExternalLink, Info, Leaf, ShieldCheck, Sparkles, Users, Zap } from 'lucide-react';
import { ProviderQuote } from '../types';
import { ProviderBadge, VehicleIllustration } from './VehicleIllustration';

export function FareCard({
  quote,
  onSelectBook,
  onInspectBreakdown,
}: {
  quote: ProviderQuote;
  onSelectBook: (q: ProviderQuote) => void;
  onInspectBreakdown: (q: ProviderQuote) => void;
}) {
  const isUnavailable = !quote.isAvailable || quote.quoteStatus !== 'ACTIVE';

  return (
    <div
      className={`group relative flex flex-col justify-between rounded-2xl border p-4 transition-all sm:p-5 ${
        isUnavailable
          ? 'border-slate-200 bg-slate-50/70 opacity-75 dark:border-slate-800 dark:bg-slate-900/50'
          : quote.tags.includes('Best Value')
          ? 'border-[#2563EB]/60 bg-white shadow-md shadow-blue-500/10 hover:-translate-y-0.5 hover:shadow-lg dark:border-blue-500/50 dark:bg-slate-900'
          : 'border-slate-200 bg-white shadow-sm hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900'
      }`}
    >
      <div>
        {/* Badges row */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <ProviderBadge code={quote.providerCode} />
            {quote.isDemo && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {quote.supportsDirectBooking ? 'Demo Estimate' : 'Est. Reference Fare'}
              </span>
            )}
            {quote.isElectric && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                <Leaf className="h-3 w-3" /> EV
              </span>
            )}
          </div>
          {!isUnavailable && (
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Score {quote.smartScore}/100
            </span>
          )}
        </div>

        {/* Smart tags */}
        {quote.tags.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-1.5">
            {quote.tags.map((tag) => (
              <span
                key={tag}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  tag === 'Cheapest Ride'
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                    : tag === 'Best Value'
                    ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                    : tag === 'Fastest Pickup'
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                    : 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300'
                }`}
              >
                <Sparkles className="h-3 w-3" /> {tag}
              </span>
            ))}
          </div>
        )}

        {/* Vehicle & Price */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-20 shrink-0 items-center justify-center rounded-xl bg-slate-50 p-1.5 dark:bg-slate-800/70">
              <VehicleIllustration category={quote.vehicleCategory} className="h-full w-full" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {quote.vehicleName}
              </h3>
              <div className="mt-1 flex flex-wrap items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" /> {quote.seatingCapacity}
                </span>
                {!isUnavailable && (
                  <>
                    <span className="inline-flex items-center gap-1">
                      <Zap className="h-3.5 w-3.5 text-amber-500" /> {quote.pickupEtaMins} min away
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" /> {quote.tripDurationMins} min ride
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="text-right">
            {isUnavailable ? (
              <span className="rounded-lg bg-red-50 px-2.5 py-1 text-xs font-bold text-red-600 dark:bg-red-950/60 dark:text-red-300">
                Unavailable
              </span>
            ) : (
              <>
                <p className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
                  ₹{quote.estimatedFare}
                </p>
                <p className="text-[11px] text-slate-500">
                  Range ₹{quote.minFare}–₹{quote.maxFare}
                </p>
              </>
            )}
          </div>
        </div>

        {/* Savings & Surge & Offer */}
        {!isUnavailable && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              {quote.savingsVsMax > 0 && (
                <span className="font-semibold text-[#10B981]">
                  Save ₹{quote.savingsVsMax} vs highest {quote.vehicleCategory.toLowerCase()}
                </span>
              )}
              {quote.surgeMultiplier > 1.02 ? (
                <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
                  {quote.surgeMultiplier}x surge
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                  <ShieldCheck className="h-3.5 w-3.5" /> No surge
                </span>
              )}
            </div>
            <span className="text-[11px] text-slate-500">
              {quote.carbonGrams}g CO₂
            </span>
          </div>
        )}

        {quote.offerText && (
          <p className="mt-2 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
            Offer applied: {quote.offerText}
          </p>
        )}
        {isUnavailable && quote.unavailabilityReason && (
          <p className="mt-2 text-xs text-red-600 dark:text-red-400">{quote.unavailabilityReason}</p>
        )}
      </div>

      {/* Actions */}
      <div className="mt-4 flex items-center gap-2">
        <button
          type="button"
          onClick={() => onInspectBreakdown(quote)}
          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Info className="h-3.5 w-3.5" /> Breakdown
        </button>

        {!isUnavailable && (
          <>
            <button
              type="button"
              onClick={() => onSelectBook(quote)}
              className="flex-1 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700"
            >
              {quote.supportsDirectBooking ? 'Book Ride' : `Continue on ${quote.providerName}`}
            </button>
            <a
              href={quote.deepLinkUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              title={`Open ${quote.providerName} app/web`}
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </>
        )}
      </div>
    </div>
  );
}
