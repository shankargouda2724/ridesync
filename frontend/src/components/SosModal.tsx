import { useState } from 'react';
import { AlertTriangle, PhoneCall, ShieldAlert, X } from 'lucide-react';
import { api } from '../services/api';
import { useAuthStore } from '../store/useAuthStore';
import { useUiStore } from '../store/useUiStore';

export function SosModal() {
  const { sosOpen, setSosOpen, addToast } = useUiStore();
  const { user } = useAuthStore();
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{
    note: string;
    notifiedDemoContacts: Array<{ name: string; phone: string }>;
  } | null>(null);

  if (!sosOpen) return null;

  const handleDemoSos = async () => {
    if (!user) {
      addToast({
        type: 'warning',
        title: 'Sign in for Demo SOS',
        message: 'Log in to test emergency contact notification simulation. For real emergencies, dial 112.',
      });
      return;
    }
    setSending(true);
    try {
      const res = await api.post('/users/safety/sos', {});
      setResult(res.data);
      addToast({
        type: 'info',
        title: 'Demo SOS Recorded',
        message: 'Demo alert logged without calling real emergency dispatch.',
      });
    } catch {
      addToast({ type: 'error', title: 'Unable to log demo SOS' });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-6 shadow-2xl dark:border-red-900/60 dark:bg-slate-900">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Safety &amp; SOS Center
              </h2>
              <p className="text-xs font-medium text-red-600 dark:text-red-400">
                RideSync Demo Safety Feature
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              setSosOpen(false);
              setResult(null);
            }}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              <strong>Important Notice:</strong> RideSync is in Demo Mode. Pressing the demo SOS
              button logs a safety test event and displays your saved contacts — it does{' '}
              <strong>not</strong> contact police or emergency dispatch. In a real emergency in
              India, dial <strong>112</strong> directly.
            </p>
          </div>
        </div>

        {result ? (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm dark:border-slate-800 dark:bg-slate-800/60">
            <p className="font-semibold text-slate-900 dark:text-white">Demo Safety Check Logged</p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{result.note}</p>
            {result.notifiedDemoContacts.length > 0 && (
              <div className="mt-3 space-y-1">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Saved Emergency Contacts:
                </p>
                {result.notifiedDemoContacts.map((c, idx) => (
                  <p key={idx} className="text-xs text-slate-600 dark:text-slate-300">
                    • {c.name} ({c.phone})
                  </p>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="mt-5 flex flex-col gap-2.5">
            <a
              href="tel:112"
              className="flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-red-700"
            >
              <PhoneCall className="h-4 w-4" /> Call National Emergency (112)
            </a>
            <button
              onClick={handleDemoSos}
              disabled={sending}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {sending ? 'Logging Demo SOS...' : 'Simulate Demo SOS Alert'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
