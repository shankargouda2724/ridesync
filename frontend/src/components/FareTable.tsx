import { ExternalLink, Info } from 'lucide-react';
import { ProviderQuote } from '../types';
import { ProviderBadge } from './VehicleIllustration';

export function FareTable({
  quotes,
  onSelectBook,
  onInspectBreakdown,
}: {
  quotes: ProviderQuote[];
  onSelectBook: (q: ProviderQuote) => void;
  onInspectBreakdown: (q: ProviderQuote) => void;
}) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <table className="min-w-full divide-y divide-slate-200 text-left text-sm dark:divide-slate-800">
        <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
          <tr>
            <th className="px-4 py-3">Provider</th>
            <th className="px-4 py-3">Vehicle</th>
            <th className="px-4 py-3">Est. Fare (INR)</th>
            <th className="px-4 py-3">Pickup ETA</th>
            <th className="px-4 py-3">Duration</th>
            <th className="px-4 py-3">Surge</th>
            <th className="px-4 py-3">Savings</th>
            <th className="px-4 py-3 text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {quotes.map((q) => {
            const unavailable = !q.isAvailable || q.quoteStatus !== 'ACTIVE';
            return (
              <tr key={q.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                <td className="px-4 py-3">
                  <div className="flex flex-col gap-1">
                    <ProviderBadge code={q.providerCode} />
                    {q.isDemo && (
                      <span className="text-[10px] text-slate-400">Demo Quote</span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <p className="font-semibold text-slate-900 dark:text-white">{q.vehicleName}</p>
                  <p className="text-xs text-slate-500">
                    {q.seatingCapacity} seats • {q.carbonGrams}g CO₂
                  </p>
                </td>
                <td className="px-4 py-3">
                  {unavailable ? (
                    <span className="text-xs font-semibold text-red-500">Unavailable</span>
                  ) : (
                    <>
                      <p className="font-display text-base font-bold text-slate-900 dark:text-white">
                        ₹{q.estimatedFare}
                      </p>
                      <p className="text-[11px] text-slate-500">₹{q.minFare}–₹{q.maxFare}</p>
                    </>
                  )}
                </td>
                <td className="px-4 py-3 text-xs font-medium text-slate-700 dark:text-slate-300">
                  {unavailable ? '—' : `${q.pickupEtaMins} mins`}
                </td>
                <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                  {q.tripDurationMins} mins
                </td>
                <td className="px-4 py-3 text-xs">
                  {q.surgeMultiplier > 1.02 ? (
                    <span className="font-semibold text-amber-600">{q.surgeMultiplier}x</span>
                  ) : (
                    <span className="font-semibold text-emerald-600">1.0x</span>
                  )}
                </td>
                <td className="px-4 py-3 text-xs font-semibold text-[#10B981]">
                  {q.savingsVsMax > 0 ? `Save ₹${q.savingsVsMax}` : '—'}
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      onClick={() => onInspectBreakdown(q)}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                      title="View fare breakdown"
                    >
                      <Info className="h-4 w-4" />
                    </button>
                    {!unavailable && (
                      <>
                        <button
                          onClick={() => onSelectBook(q)}
                          className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
                        >
                          Book
                        </button>
                        <a
                          href={q.deepLinkUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                          title={`Open ${q.providerName}`}
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
