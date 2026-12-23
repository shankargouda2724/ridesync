import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  Bookmark,
  CheckCircle2,
  CreditCard,
  LifeBuoy,
  MapPin,
  PhoneCall,
  Plus,
  Shield,
  Trash2,
  TrendingDown,
  User,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../services/api';
import { useAuthStore } from '../store/useAuthStore';
import { useRideStore } from '../store/useRideStore';
import { useUiStore } from '../store/useUiStore';
import { PaymentMethod } from '../types';
import { openRazorpayCheckout } from '../utils/razorpayCheckout';

export function PassengerDashboardPage() {
  const navigate = useNavigate();
  const { user, fetchMe, logout } = useAuthStore();
  const { setPickup, setDrop, compareRides } = useRideStore();
  const { addToast } = useUiStore();

  const [tab, setTab] = useState<
    'overview' | 'addresses' | 'routes' | 'safety' | 'payments' | 'support' | 'settings'
  >('overview');
  const [stats, setStats] = useState<{
    totalTrips: number;
    completedTrips: number;
    cancelledTrips: number;
    activeTrips: number;
    totalSpent: number;
    totalEstimatedSavings: number;
    totalDistanceKm: number;
    byProvider: Record<string, number>;
  } | null>(null);
  const [addresses, setAddresses] = useState<
    Array<{ id: string; label: string; customName?: string; address: string; lat: number; lng: number }>
  >([]);
  const [routes, setRoutes] = useState<
    Array<{
      id: string;
      name: string;
      pickupAddress: string;
      pickupLat: number;
      pickupLng: number;
      dropAddress: string;
      dropLat: number;
      dropLng: number;
      targetMaxFare?: number;
    }>
  >([]);
  const [contacts, setContacts] = useState<
    Array<{ id: string; name: string; phone: string; relationship: string }>
  >([]);
  const [payments, setPayments] = useState<
    Array<{
      id: string;
      amount: number;
      method: string;
      status: string;
      createdAt: string;
      booking?: { bookingCode: string; providerCode: string };
    }>
  >([]);
  const [notifications, setNotifications] = useState<
    Array<{ id: string; title: string; message: string; isRead: boolean; createdAt: string }>
  >([]);
  const [tickets, setTickets] = useState<
    Array<{ id: string; ticketCode: string; subject: string; category: string; status: string }>
  >([]);

  // Forms
  const [newAddrLabel, setNewAddrLabel] = useState<'HOME' | 'WORK' | 'OTHER'>('OTHER');
  const [newAddrName, setNewAddrName] = useState('');
  const [newAddrText, setNewAddrText] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactRel, setContactRel] = useState('Family');

  const [profileName, setProfileName] = useState(user?.name || '');
  const [profilePhone, setProfilePhone] = useState(user?.phone || '');
  const [prefPay, setPrefPay] = useState<PaymentMethod>(user?.preferredPaymentMethod || 'UPI');
  const [shareConsent, setShareConsent] = useState(user?.privacyShareTrip ?? true);
  const [alertConsent, setAlertConsent] = useState(user?.priceDropAlertsConsent ?? true);

  // Inline verification states
  const [demoPhoneOtp, setDemoPhoneOtp] = useState('');
  const [phoneOtpCode, setPhoneOtpCode] = useState('');

  const loadAll = async () => {
    try {
      const [sRes, aRes, rRes, cRes, pRes, nRes, tRes] = await Promise.all([
        api.get('/users/stats'),
        api.get('/users/saved-addresses'),
        api.get('/users/favourite-routes'),
        api.get('/users/emergency-contacts'),
        api.get('/payments/history'),
        api.get('/users/notifications'),
        api.get('/support/tickets'),
      ]);
      setStats(sRes.data);
      setAddresses(aRes.data.addresses || []);
      setRoutes(rRes.data.routes || []);
      setContacts(cRes.data.contacts || []);
      setPayments(pRes.data.payments || []);
      setNotifications(nRes.data.notifications || []);
      setTickets(tRes.data.tickets || []);
    } catch {
      // handled gracefully
    }
  };

  useEffect(() => {
    if (user) {
      setProfileName(user.name);
      setProfilePhone(user.phone || '');
      setPrefPay(user.preferredPaymentMethod);
      setShareConsent(user.privacyShareTrip);
      setAlertConsent(user.priceDropAlertsConsent);
      loadAll();
    }
  }, [user?.id]);

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold">Passenger Dashboard</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Log in to manage your saved places, favourite routes, emergency contacts, wallet, and ride analytics.
        </p>
        <Link
          to="/auth"
          className="mt-5 inline-block rounded-xl bg-[#2563EB] px-5 py-2.5 text-sm font-bold text-white"
        >
          Sign In / Demo Passenger
        </Link>
      </div>
    );
  }

  const handleWalletTopup = async () => {
    try {
      const orderRes = await api.post('/payments/wallet/create-order', { amount: 500 });
      if (!orderRes.data.isSimulated) {
        const resp = await openRazorpayCheckout({
          keyId: orderRes.data.keyId,
          amount: orderRes.data.amount,
          currency: orderRes.data.currency,
          orderId: orderRes.data.orderId,
          description: 'RideSync Wallet Top-Up (₹500)',
          prefill: {
            name: user.name,
            email: user.email,
            contact: user.phone || undefined,
          },
          notes: { purpose: 'WALLET_TOPUP' },
        });
        const verifyRes = await api.post('/payments/wallet/verify', {
          razorpayOrderId: orderRes.data.orderId,
          razorpayPaymentId: resp.razorpay_payment_id,
          razorpaySignature: resp.razorpay_signature,
        });
        await fetchMe();
        addToast({ type: 'success', title: verifyRes.data.message });
      } else {
        const verifyRes = await api.post('/payments/wallet/verify', {
          razorpayOrderId: orderRes.data.orderId,
        });
        await fetchMe();
        addToast({ type: 'success', title: verifyRes.data.message });
      }
    } catch (err: unknown) {
      const msg = (err as Error)?.message || 'Could not top up wallet';
      addToast({ type: 'error', title: 'Wallet Top-Up Cancelled/Failed', message: msg });
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/users/saved-addresses', {
        label: newAddrLabel,
        customName: newAddrName || newAddrLabel,
        address: newAddrText,
        lat: 12.9716,
        lng: 77.5946,
      });
      setNewAddrName('');
      setNewAddrText('');
      addToast({ type: 'success', title: 'Saved address added' });
      loadAll();
    } catch {
      addToast({ type: 'error', title: 'Could not add address' });
    }
  };

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/users/emergency-contacts', {
        name: contactName,
        phone: contactPhone,
        relationship: contactRel,
      });
      setContactName('');
      setContactPhone('');
      addToast({ type: 'success', title: 'Emergency contact saved' });
      loadAll();
    } catch {
      addToast({ type: 'error', title: 'Could not add emergency contact' });
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.put('/users/profile', {
        name: profileName,
        phone: profilePhone || undefined,
        preferredPaymentMethod: prefPay,
        privacyShareTrip: shareConsent,
        priceDropAlertsConsent: alertConsent,
      });
      await fetchMe();
      addToast({ type: 'success', title: 'Profile preferences saved' });
    } catch {
      addToast({ type: 'error', title: 'Failed to update profile' });
    }
  };

  const handleVerifyEmailDemo = async () => {
    try {
      const res = await api.post('/auth/verify-email/resend');
      await api.post('/auth/verify-email', { token: res.data.demoEmailVerifyToken });
      await fetchMe();
      addToast({ type: 'success', title: 'Email verified successfully!' });
    } catch {
      addToast({ type: 'error', title: 'Email verification failed' });
    }
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm('Are you sure you want to delete and anonymize your RideSync account?')) {
      return;
    }
    await api.delete('/users/account');
    await logout();
    addToast({ type: 'info', title: 'Account deleted' });
    navigate('/');
  };

  const providerChartData = Object.entries(stats?.byProvider || {}).map(([provider, rides]) => ({
    provider: provider.replace('_', ' '),
    rides,
  }));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Welcome, {user.name}</h1>
          <p className="text-xs text-slate-500">
            {user.email} • Passenger Portal
            {user.emailVerified && ' • Email Verified'}
            {user.phoneVerified && ' • Phone Verified'}
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2 dark:border-emerald-900 dark:bg-emerald-950/40">
          <Wallet className="h-4 w-4 text-[#10B981]" />
          <span className="text-xs font-semibold">Demo Wallet:</span>
          <span className="font-display text-base font-extrabold text-[#10B981]">
            ₹{user.walletBalance.toFixed(0)}
          </span>
          <button
            onClick={handleWalletTopup}
            className="ml-2 rounded-lg bg-[#10B981] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
          >
            + Add ₹500
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {[
          { id: 'overview', label: 'Overview', icon: TrendingDown },
          { id: 'addresses', label: 'Saved Places', icon: MapPin },
          { id: 'routes', label: 'Favourite Routes', icon: Bookmark },
          { id: 'safety', label: 'Emergency Contacts', icon: Shield },
          { id: 'payments', label: 'Payments', icon: CreditCard },
          { id: 'support', label: 'Support Requests', icon: LifeBuoy },
          { id: 'settings', label: 'Profile & Privacy', icon: User },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id as typeof tab)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                tab === item.id
                  ? 'bg-[#2563EB] text-white'
                  : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {item.label}
            </button>
          );
        })}
      </div>

      {tab === 'overview' && (
        <div className="mt-6 space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Total Rides', value: stats?.totalTrips ?? 0 },
              { label: 'Total Distance', value: `${stats?.totalDistanceKm ?? 0} km` },
              { label: 'Total Spent (INR)', value: `₹${stats?.totalSpent ?? 0}` },
              { label: 'Est. Money Saved', value: `₹${stats?.totalEstimatedSavings ?? 0}`, accent: 'text-[#10B981]' },
            ].map((card) => (
              <div
                key={card.label}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <p className="text-xs font-medium text-slate-500">{card.label}</p>
                <p className={`mt-2 font-display text-2xl font-extrabold ${card.accent || ''}`}>
                  {card.value}
                </p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-base font-bold">Your Rides by Provider</h2>
              <div className="mt-4 h-56">
                {providerChartData.length === 0 ? (
                  <p className="text-xs text-slate-500">Complete a booking to see ride distribution.</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={providerChartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="provider" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="rides" fill="#2563EB" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <h2 className="inline-flex items-center gap-2 font-display text-base font-bold">
                  <Bell className="h-4 w-4 text-[#2563EB]" /> Notifications &amp; Price Alerts
                </h2>
                <button
                  onClick={async () => {
                    await api.patch('/users/notifications/read-all');
                    loadAll();
                  }}
                  className="text-xs font-semibold text-[#2563EB] hover:underline"
                >
                  Mark all read
                </button>
              </div>
              <div className="mt-3 max-h-56 space-y-2 overflow-y-auto">
                {notifications.length === 0 ? (
                  <p className="text-xs text-slate-500">No notifications yet.</p>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`rounded-xl border p-3 text-xs ${
                        n.isRead
                          ? 'border-slate-100 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-800/30'
                          : 'border-blue-200 bg-blue-50/60 dark:border-blue-900 dark:bg-blue-950/30'
                      }`}
                    >
                      <p className="font-bold">{n.title}</p>
                      <p className="mt-0.5 text-slate-600 dark:text-slate-300">{n.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'addresses' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            {addresses.map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <span className="rounded bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-[#2563EB]">
                    {a.label}
                  </span>
                  <p className="mt-1 text-sm font-bold">{a.customName || a.label}</p>
                  <p className="text-xs text-slate-500">{a.address}</p>
                </div>
                <button
                  onClick={async () => {
                    await api.delete(`/users/saved-addresses/${a.id}`);
                    loadAll();
                  }}
                  className="rounded-lg p-2 text-slate-400 hover:text-red-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddAddress}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <h3 className="font-display text-base font-bold">Add Saved Address</h3>
            <select
              value={newAddrLabel}
              onChange={(e) => setNewAddrLabel(e.target.value as 'HOME' | 'WORK' | 'OTHER')}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="HOME">Home</option>
              <option value="WORK">Work</option>
              <option value="OTHER">Other</option>
            </select>
            <input
              value={newAddrName}
              onChange={(e) => setNewAddrName(e.target.value)}
              placeholder="Label name (e.g. Gym)"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <input
              required
              value={newAddrText}
              onChange={(e) => setNewAddrText(e.target.value)}
              placeholder="Full Bengaluru address..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-bold text-white"
            >
              <Plus className="h-4 w-4" /> Save Address
            </button>
          </form>
        </div>
      )}

      {tab === 'routes' && (
        <div className="mt-6 space-y-3">
          {routes.length === 0 ? (
            <p className="text-sm text-slate-500">No favourite routes saved yet. Save one from the Compare page!</p>
          ) : (
            routes.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <p className="font-display text-sm font-bold">{r.name}</p>
                  <p className="text-xs text-slate-500">
                    {r.pickupAddress} &rarr; {r.dropAddress}
                  </p>
                  {r.targetMaxFare && (
                    <span className="mt-1 inline-block text-[11px] font-semibold text-[#10B981]">
                      Price Alert Target: ₹{r.targetMaxFare}
                    </span>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={async () => {
                      setPickup({ address: r.pickupAddress, lat: r.pickupLat, lng: r.pickupLng });
                      setDrop({ address: r.dropAddress, lat: r.dropLat, lng: r.dropLng });
                      await compareRides(true);
                      navigate('/compare');
                    }}
                    className="rounded-xl bg-[#2563EB] px-3 py-1.5 text-xs font-bold text-white"
                  >
                    Compare Now
                  </button>
                  <button
                    onClick={async () => {
                      await api.delete(`/users/favourite-routes/${r.id}`);
                      loadAll();
                    }}
                    className="rounded-xl border border-slate-200 p-2 text-slate-400 hover:text-red-500 dark:border-slate-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'safety' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            {contacts.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center gap-3">
                  <PhoneCall className="h-4 w-4 text-red-500" />
                  <div>
                    <p className="text-sm font-bold">{c.name}</p>
                    <p className="text-xs text-slate-500">
                      {c.phone} • {c.relationship}
                    </p>
                  </div>
                </div>
                <button
                  onClick={async () => {
                    await api.delete(`/users/emergency-contacts/${c.id}`);
                    loadAll();
                  }}
                  className="text-slate-400 hover:text-red-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddContact}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <h3 className="font-display text-base font-bold">Add Emergency Contact</h3>
            <input
              required
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="Contact Name"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <input
              required
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder="Phone (+91...)"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <input
              required
              value={contactRel}
              onChange={(e) => setContactRel(e.target.value)}
              placeholder="Relationship"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <button type="submit" className="rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-bold text-white">
              Save Contact
            </button>
          </form>
        </div>
      )}

      {tab === 'payments' && (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs dark:divide-slate-800">
            <thead className="bg-slate-50 dark:bg-slate-800/60">
              <tr>
                <th className="px-4 py-3">Booking</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-mono font-bold">{p.booking?.bookingCode || '—'}</td>
                  <td className="px-4 py-3">{p.method}</td>
                  <td className="px-4 py-3 font-bold">₹{p.amount}</td>
                  <td className="px-4 py-3">{p.status}</td>
                  <td className="px-4 py-3">{new Date(p.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'support' && (
        <div className="mt-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold">My Support Tickets</h2>
            <Link to="/support" className="rounded-xl bg-[#2563EB] px-3.5 py-2 text-xs font-bold text-white">
              + New Ticket
            </Link>
          </div>
          {tickets.length === 0 ? (
            <p className="text-xs text-slate-500">No support requests submitted yet.</p>
          ) : (
            tickets.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <span className="font-mono font-bold text-[#2563EB]">{t.ticketCode}</span>
                  <p className="mt-1 font-bold">{t.subject}</p>
                  <p className="text-slate-500">{t.category}</p>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 font-bold dark:bg-slate-800">
                  {t.status}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'settings' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <h3 className="font-display text-base font-bold">Profile &amp; Privacy Controls</h3>
              <div>
                <label className="text-xs font-semibold">Full Name</label>
                <input
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="text-xs font-semibold">Phone</label>
                <input
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="text-xs font-semibold">Preferred Payment Method</label>
                <select
                  value={prefPay}
                  onChange={(e) => setPrefPay(e.target.value as PaymentMethod)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="UPI">UPI</option>
                  <option value="CARD">Card</option>
                  <option value="WALLET">RideSync Wallet</option>
                  <option value="CASH">Cash</option>
                </select>
              </div>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={shareConsent}
                  onChange={(e) => setShareConsent(e.target.checked)}
                  className="accent-[#2563EB]"
                />
                Allow shareable trip tracking links
              </label>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={alertConsent}
                  onChange={(e) => setAlertConsent(e.target.checked)}
                  className="accent-[#2563EB]"
                />
                Receive price drop alerts on favourite routes
              </label>
              <button
                type="submit"
                className="rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs font-bold text-white"
              >
                Save Settings
              </button>
            </form>
          </div>

          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-base font-bold">Account Verification</h3>
            <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800/60">
              <span>Email: {user.email}</span>
              {user.emailVerified ? (
                <span className="inline-flex items-center gap-1 font-bold text-emerald-600">
                  <CheckCircle2 className="h-4 w-4" /> Verified
                </span>
              ) : (
                <button
                  onClick={handleVerifyEmailDemo}
                  className="rounded-lg bg-[#2563EB] px-3 py-1 font-bold text-white"
                >
                  Verify Email (Demo)
                </button>
              )}
            </div>

            <div className="space-y-2 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800/60">
              <div className="flex items-center justify-between">
                <span>Phone: {profilePhone || 'Not set'}</span>
                {user.phoneVerified ? (
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-600">
                    <CheckCircle2 className="h-4 w-4" /> Verified
                  </span>
                ) : (
                  <button
                    onClick={async () => {
                      if (!profilePhone) return;
                      const res = await api.post('/auth/phone-otp/send', { phone: profilePhone });
                      setDemoPhoneOtp(res.data.demoOtp);
                    }}
                    className="rounded-lg bg-[#10B981] px-3 py-1 font-bold text-white"
                  >
                    Send OTP
                  </button>
                )}
              </div>
              {demoPhoneOtp && (
                <div className="flex items-center gap-2 pt-2">
                  <span className="text-[11px]">Demo OTP: {demoPhoneOtp}</span>
                  <input
                    value={phoneOtpCode}
                    onChange={(e) => setPhoneOtpCode(e.target.value)}
                    placeholder="Enter OTP"
                    className="w-24 rounded-lg border px-2 py-1 text-xs"
                  />
                  <button
                    onClick={async () => {
                      await api.post('/auth/phone-otp/verify', {
                        phone: profilePhone,
                        otp: phoneOtpCode,
                      });
                      setDemoPhoneOtp('');
                      await fetchMe();
                      addToast({ type: 'success', title: 'Phone verified!' });
                    }}
                    className="rounded-lg bg-[#2563EB] px-2.5 py-1 font-bold text-white"
                  >
                    Verify
                  </button>
                </div>
              )}
            </div>

            <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
              <button
                onClick={handleDeleteAccount}
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-600 hover:bg-red-100 dark:border-red-900 dark:bg-red-950/40"
              >
                Delete &amp; Anonymize My Account
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
