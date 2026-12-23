import { useEffect, useState } from 'react';
import { Copy, Sparkles, Tag } from 'lucide-react';
import { api } from '../services/api';
import { useUiStore } from '../store/useUiStore';
import { Coupon } from '../types';

export function OffersPage() {
  const { addToast } = useUiStore();
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/providers/coupons')
      .then((res) => setCoupons(res.data.coupons || []))
      .finally(() => setLoading(false));
  }, []);

  const copyCode = (code: string) => {
    navigator.clipboard?.writeText(code);
    addToast({ type: 'success', title: `Copied ${code}`, message: 'Apply it during Booking Review.' });
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex items-center gap-2.5">
        <Sparkles className="h-6 w-6 text-[#10B981]" />
        <h1 className="font-display text-2xl font-extrabold">Offers &amp; Promo Codes</h1>
      </div>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        Apply RideSync promo codes on top of comparative fares during booking review.
      </p>

      {loading ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="skeleton h-36 rounded-2xl" />
          <div className="skeleton h-36 rounded-2xl" />
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {coupons.map((c) => (
            <div
              key={c.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    <Tag className="h-3.5 w-3.5" />
                    {c.discountType === 'FLAT' ? `₹${c.discountValue} OFF` : `${c.discountValue}% OFF`}
                  </span>
                  <span className="text-[11px] text-slate-400">Min fare ₹{c.minFare}</span>
                </div>
                <h2 className="mt-3 font-display text-lg font-bold">{c.title}</h2>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{c.description}</p>
              </div>

              <div className="mt-4 flex items-center justify-between rounded-xl border border-dashed border-blue-300 bg-blue-50/50 px-3.5 py-2.5 dark:border-blue-800 dark:bg-blue-950/30">
                <code className="font-mono text-sm font-extrabold text-[#2563EB] dark:text-blue-400">
                  {c.code}
                </code>
                <button
                  onClick={() => copyCode(c.code)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#2563EB] px-3 py-1 text-xs font-bold text-white hover:bg-blue-700"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
