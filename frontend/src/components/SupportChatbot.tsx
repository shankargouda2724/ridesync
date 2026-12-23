import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, Send, X } from 'lucide-react';
import { api } from '../services/api';

interface ChatMsg {
  sender: 'bot' | 'user';
  text: string;
  route?: string;
}

export function SupportChatbot() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      sender: 'bot',
      text: 'Hi! I am the RideSync Help Assistant. Ask about fares, cancellations, promo codes, lost items, or demo mode.',
    },
  ]);

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text) return;
    setMessages((m) => [...m, { sender: 'user', text }]);
    if (!textOverride) setInput('');
    setLoading(true);
    try {
      const res = await api.post('/support/chatbot', { message: text });
      setMessages((m) => [
        ...m,
        { sender: 'bot', text: res.data.reply, route: res.data.suggestedRoute },
      ]);
    } catch {
      setMessages((m) => [
        ...m,
        { sender: 'bot', text: 'Sorry, please visit Help & Support to submit a ticket.' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-20 right-4 z-40 md:bottom-6 md:right-6">
      {open ? (
        <div className="flex h-[420px] w-[330px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between bg-[#0F172A] px-4 py-3 text-white">
            <div>
              <p className="font-display text-sm font-bold">RideSync Support Bot</p>
              <p className="text-[11px] text-emerald-400">Rule-based instant assistant</p>
            </div>
            <button onClick={() => setOpen(false)} className="rounded-lg p-1 hover:bg-slate-800">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                    m.sender === 'user'
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100'
                  }`}
                >
                  {m.text}
                </div>
                {m.route && (
                  <Link
                    to={m.route}
                    onClick={() => setOpen(false)}
                    className="mt-1 text-[11px] font-semibold text-[#2563EB] hover:underline"
                  >
                    Open page &rarr;
                  </Link>
                )}
              </div>
            ))}
            {loading && <p className="text-xs text-slate-400">Typing...</p>}
          </div>

          <div className="flex flex-wrap gap-1 border-t border-slate-100 px-3 py-2 dark:border-slate-800">
            {['Promo codes', 'Cancel & refund', 'Lost item'].map((chip) => (
              <button
                key={chip}
                onClick={() => sendMessage(chip)}
                className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
              >
                {chip}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex items-center gap-2 border-t border-slate-200 p-2.5 dark:border-slate-800"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question..."
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button
              type="submit"
              className="rounded-xl bg-[#2563EB] p-2 text-white hover:bg-blue-700"
              aria-label="Send support message"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="flex h-12 w-12 items-center justify-center rounded-full bg-[#2563EB] text-white shadow-lg shadow-blue-600/30 transition hover:scale-105 hover:bg-blue-700"
          aria-label="Open RideSync support chat"
        >
          <MessageSquare className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}
