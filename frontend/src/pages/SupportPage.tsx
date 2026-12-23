import { useEffect, useState } from 'react';
import { HelpCircle, LifeBuoy, Send } from 'lucide-react';
import { api } from '../services/api';
import { useAuthStore } from '../store/useAuthStore';
import { useUiStore } from '../store/useUiStore';

export function SupportPage() {
  const { user } = useAuthStore();
  const { addToast } = useUiStore();

  const [faqs, setFaqs] = useState<Array<{ id: string; category: string; question: string; answer: string }>>([]);
  const [tickets, setTickets] = useState<Array<{ id: string; ticketCode: string; subject: string; category: string; status: string; adminReply?: string }>>([]);
  const [category, setCategory] = useState<'LOST_ITEM' | 'PAYMENT_ISSUE' | 'RIDE_COMPLAINT' | 'CANCELLATION' | 'GENERAL'>('GENERAL');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');

  const loadData = () => {
    api.get('/support/faqs').then((res) => setFaqs(res.data.faqs || [])).catch(() => undefined);
    if (user) {
      api.get('/support/tickets').then((res) => setTickets(res.data.tickets || [])).catch(() => undefined);
    }
  };

  useEffect(() => {
    loadData();
  }, [user?.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      addToast({ type: 'info', title: 'Sign in required to submit a support ticket' });
      return;
    }
    try {
      const res = await api.post('/support/tickets', { category, subject, description });
      addToast({ type: 'success', title: res.data.message });
      setSubject('');
      setDescription('');
      loadData();
    } catch {
      addToast({ type: 'error', title: 'Could not submit support ticket' });
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex items-center gap-2.5">
        <LifeBuoy className="h-6 w-6 text-[#2563EB]" />
        <h1 className="font-display text-2xl font-extrabold">Help &amp; Support Center</h1>
      </div>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        FAQs, lost item reports, payment assistance, and ticket tracking.
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <HelpCircle className="h-5 w-5 text-[#10B981]" /> Frequently Asked Questions
          </h2>
          {faqs.map((f) => (
            <div
              key={f.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                {f.category}
              </span>
              <h3 className="mt-1 font-display text-sm font-bold">{f.question}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {f.answer}
              </p>
            </div>
          ))}
        </div>

        <div className="space-y-6 lg:col-span-5">
          <form
            onSubmit={handleSubmit}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 className="font-display text-base font-bold">Create Support Ticket</h2>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as typeof category)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="GENERAL">General Inquiry</option>
              <option value="LOST_ITEM">Lost Item Report</option>
              <option value="PAYMENT_ISSUE">Payment / Refund Issue</option>
              <option value="RIDE_COMPLAINT">Ride Complaint</option>
              <option value="CANCELLATION">Cancellation Assistance</option>
            </select>
            <input
              required
              minLength={4}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <textarea
              required
              minLength={10}
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the issue (include Booking ID if applicable)..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] py-2.5 text-xs font-bold text-white"
            >
              <Send className="h-3.5 w-3.5" /> Submit Ticket
            </button>
          </form>

          {user && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="font-display text-sm font-bold">My Support Tickets</h3>
              <div className="mt-3 space-y-2.5">
                {tickets.length === 0 ? (
                  <p className="text-xs text-slate-500">No support tickets submitted yet.</p>
                ) : (
                  tickets.map((t) => (
                    <div key={t.id} className="rounded-xl border border-slate-100 p-3 text-xs dark:border-slate-800">
                      <div className="flex justify-between">
                        <span className="font-mono font-bold text-[#2563EB]">{t.ticketCode}</span>
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold dark:bg-slate-800">
                          {t.status}
                        </span>
                      </div>
                      <p className="mt-1 font-semibold">{t.subject}</p>
                      {t.adminReply && (
                        <p className="mt-1 text-emerald-600 dark:text-emerald-400">Reply: {t.adminReply}</p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
