import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, Download, Flag, MapPin, RefreshCw, ShieldCheck } from 'lucide-react';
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
import { useUiStore } from '../store/useUiStore';

interface CapabilityItem {
  id: string;
  vehicleCategory: string;
  displayName: string;
  baseFare: number;
  perKmRate: number;
  minFare: number;
}

export function AdminDashboardPage() {
  const { user } = useAuthStore();
  const { addToast } = useUiStore();

  const [tab, setTab] = useState<
    'analytics' | 'users' | 'drivers' | 'bookings' | 'providers' | 'coupons' | 'tickets' | 'reviews' | 'logs'
  >('analytics');
  const [dashboard, setDashboard] = useState<{
    mode: 'DEMO' | 'LIVE';
    kpis: Record<string, number>;
    providerStats: Array<{ provider: string; bookings: number; revenue: number }>;
    vehicleCategoryStats: Array<{ category: string; count: number }>;
    popularDestinations: Array<{ name: string; city: string; searchCount?: number }>;
  } | null>(null);

  const [users, setUsers] = useState<Array<{ id: string; name: string; email: string; role: string; isBlocked: boolean }>>([]);
  const [drivers, setDrivers] = useState<Array<{ id: string; verificationStatus: string; rating: number; totalTrips: number; user: { name: string; email: string }; vehicles: Array<{ registrationNumber: string; make: string; model: string }> }>>([]);
  const [bookings, setBookings] = useState<Array<{ id: string; bookingCode: string; providerCode: string; vehicleName: string; finalFare: number; status: string; createdAt: string; user: { name: string } }>>([]);
  const [providers, setProviders] = useState<Array<{ id: string; code: string; name: string; isEnabled: boolean; mode: string; healthStatus: string; avgLatencyMs: number; capabilities: CapabilityItem[] }>>([]);
  const [health, setHealth] = useState<Array<{ code: string; healthStatus: string; latencyMs: number; note: string }>>([]);
  const [coupons, setCoupons] = useState<Array<{ id: string; code: string; title: string; discountType: string; discountValue: number; isActive: boolean }>>([]);
  const [tickets, setTickets] = useState<Array<{ id: string; ticketCode: string; subject: string; status: string; category: string; user: { name: string } }>>([]);
  const [reviews, setReviews] = useState<Array<{ id: string; rating: number; comment?: string; isFlagged: boolean; user: { name: string }; booking: { bookingCode: string; providerCode: string } }>>([]);
  const [logs, setLogs] = useState<Array<{ id: string; action: string; entityType: string; createdAt: string; admin: { name: string } }>>([]);

  const [searchQ, setSearchQ] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [capEdits, setCapEdits] = useState<Record<string, { baseFare: number; perKmRate: number }>>({});

  // New coupon state
  const [couponCode, setCouponCode] = useState('');
  const [couponTitle, setCouponTitle] = useState('');
  const [couponVal, setCouponVal] = useState(40);

  const loadAdmin = async () => {
    try {
      const [dRes, uRes, drRes, bRes, pRes, hRes, cRes, tRes, rRes, lRes] = await Promise.all([
        api.get('/admin/dashboard'),
        api.get('/admin/users', { params: { q: searchQ } }),
        api.get('/admin/drivers'),
        api.get('/admin/bookings', {
          params: {
            ...(statusFilter ? { status: statusFilter } : {}),
            ...(fromDate ? { fromDate } : {}),
            ...(toDate ? { toDate } : {}),
          },
        }),
        api.get('/admin/providers'),
        api.get('/providers/health'),
        api.get('/admin/coupons'),
        api.get('/admin/tickets'),
        api.get('/admin/reviews'),
        api.get('/admin/logs'),
      ]);
      setDashboard(dRes.data);
      setUsers(uRes.data.users || []);
      setDrivers(drRes.data.drivers || []);
      setBookings(bRes.data.bookings || []);
      setProviders(pRes.data.providers || []);
      setHealth(hRes.data.providers || []);
      setCoupons(cRes.data.coupons || []);
      setTickets(tRes.data.tickets || []);
      setReviews(rRes.data.reviews || []);
      setLogs(lRes.data.logs || []);
    } catch {
      addToast({ type: 'error', title: 'Failed to load admin data' });
    }
  };

  useEffect(() => {
    if (user?.role === 'ADMIN') {
      loadAdmin();
    }
  }, [user?.role]);

  if (!user || user.role !== 'ADMIN') {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <ShieldCheck className="mx-auto h-10 w-10 text-red-500" />
        <h1 className="mt-3 font-display text-2xl font-bold">Administrator Access Required</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          This area is protected by role-based access control. Sign in with the Admin demo account to inspect.
        </p>
        <Link to="/auth" className="mt-5 inline-block rounded-xl bg-[#2563EB] px-5 py-2.5 text-sm font-bold text-white">
          Go to Login
        </Link>
      </div>
    );
  }

  const toggleAppMode = async () => {
    if (!dashboard) return;
    const next = dashboard.mode === 'DEMO' ? 'LIVE' : 'DEMO';
    await api.put('/admin/settings', { appMode: next });
    addToast({ type: 'info', title: `Switched platform to ${next} MODE` });
    loadAdmin();
  };

  const exportCsv = async () => {
    const res = await api.get('/admin/bookings/export', {
      params: {
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(fromDate ? { fromDate } : {}),
        ...(toDate ? { toDate } : {}),
      },
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ridesync-bookings.csv';
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Admin Control Center</h1>
          <p className="text-xs text-slate-500">
            Platform KPIs, provider API health, fare config, driver verification &amp; CSV reporting.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={toggleAppMode}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold text-white ${
              dashboard?.mode === 'DEMO' ? 'bg-[#2563EB]' : 'bg-[#10B981]'
            }`}
          >
            System Mode: {dashboard?.mode ?? 'DEMO'} (Click to Switch)
          </button>
          <button
            onClick={loadAdmin}
            className="rounded-xl border border-slate-200 p-2 hover:bg-slate-100 dark:border-slate-700"
            title="Refresh"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {(
          ['analytics', 'users', 'drivers', 'bookings', 'providers', 'coupons', 'tickets', 'reviews', 'logs'] as const
        ).map((tKey) => (
          <button
            key={tKey}
            onClick={() => setTab(tKey)}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold capitalize ${
              tab === tKey
                ? 'bg-[#0F172A] text-white dark:bg-[#2563EB]'
                : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {tKey}
          </button>
        ))}
      </div>

      {tab === 'analytics' && dashboard && (
        <div className="mt-6 space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Total Users', val: dashboard.kpis.totalUsers },
              { label: 'Verified & Pending Drivers', val: dashboard.kpis.totalDrivers },
              { label: 'Active / Total Bookings', val: `${dashboard.kpis.activeRides} / ${dashboard.kpis.totalBookings}` },
              { label: 'Completed Revenue', val: `₹${dashboard.kpis.totalRevenue}` },
            ].map((k) => (
              <div
                key={k.label}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <p className="text-xs text-slate-500">{k.label}</p>
                <p className="mt-2 font-display text-2xl font-extrabold">{k.val}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-sm font-bold">Provider Usage &amp; Revenue (INR)</h2>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dashboard.providerStats}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="provider" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="revenue" fill="#2563EB" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="bookings" fill="#10B981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-sm font-bold">Vehicle Category Breakdown</h2>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dashboard.vehicleCategoryStats}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#10B981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-sm font-bold">Popular Destinations</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {dashboard.popularDestinations.map((dest) => (
                <span
                  key={dest.name}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold dark:bg-slate-800"
                >
                  <MapPin className="h-3.5 w-3.5 text-[#2563EB]" />
                  {dest.name} ({dest.city})
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="mt-6 space-y-4">
          <div className="flex gap-2">
            <input
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Search users by name or email..."
              className="w-72 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
            />
            <button onClick={loadAdmin} className="rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-bold text-white">
              Search
            </button>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/60">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-semibold">{u.name}</td>
                    <td className="px-4 py-3">{u.email}</td>
                    <td className="px-4 py-3">{u.role}</td>
                    <td className="px-4 py-3">{u.isBlocked ? 'Blocked' : 'Active'}</td>
                    <td className="px-4 py-3 text-right">
                      {u.role !== 'ADMIN' && (
                        <button
                          onClick={async () => {
                            await api.patch(`/admin/users/${u.id}/block`, { isBlocked: !u.isBlocked });
                            loadAdmin();
                          }}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 font-semibold hover:bg-slate-50 dark:border-slate-700"
                        >
                          {u.isBlocked ? 'Unblock' : 'Block'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'drivers' && (
        <div className="mt-6 space-y-3">
          {drivers.map((d) => (
            <div
              key={d.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <p className="font-display text-sm font-bold">{d.user.name}</p>
                <p className="text-xs text-slate-500">
                  {d.user.email} • {d.vehicles[0]?.registrationNumber || 'No vehicle'} • Rating {d.rating}★
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold dark:bg-slate-800">
                  {d.verificationStatus}
                </span>
                <button
                  onClick={async () => {
                    await api.patch(`/admin/drivers/${d.id}/verify`, { verificationStatus: 'VERIFIED' });
                    loadAdmin();
                  }}
                  className="rounded-lg bg-[#10B981] px-3 py-1.5 text-xs font-bold text-white"
                >
                  Verify
                </button>
                <button
                  onClick={async () => {
                    await api.patch(`/admin/drivers/${d.id}/verify`, { verificationStatus: 'REJECTED' });
                    loadAdmin();
                  }}
                  className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white"
                >
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'bookings' && (
        <div className="mt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="">All Statuses</option>
                <option value="SEARCHING">Searching</option>
                <option value="COMPLETED">Completed</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
              />
              <button
                onClick={loadAdmin}
                className="rounded-xl bg-[#2563EB] px-3.5 py-2 font-bold text-white"
              >
                Apply Filter
              </button>
            </div>
            <button
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#10B981] px-4 py-2 text-xs font-bold text-white"
            >
              <Download className="h-4 w-4" /> Export Bookings CSV
            </button>
          </div>
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/60">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Passenger</th>
                  <th className="px-4 py-3">Provider / Ride</th>
                  <th className="px-4 py-3">Fare</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {bookings.map((b) => (
                  <tr key={b.id}>
                    <td className="px-4 py-3 font-mono font-bold">{b.bookingCode}</td>
                    <td className="px-4 py-3">{b.user.name}</td>
                    <td className="px-4 py-3">
                      {b.providerCode} • {b.vehicleName}
                    </td>
                    <td className="px-4 py-3 font-bold">₹{b.finalFare}</td>
                    <td className="px-4 py-3">{b.status}</td>
                    <td className="px-4 py-3">{new Date(b.createdAt).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'providers' && (
        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          {providers.map((p) => {
            const h = health.find((x) => x.code === p.code);
            return (
              <div
                key={p.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-display text-base font-bold">{p.name}</h3>
                    <p className="text-xs text-slate-500">
                      <Activity className="mr-1 inline h-3.5 w-3.5 text-[#10B981]" />
                      {h?.healthStatus || p.healthStatus} • {h?.latencyMs || p.avgLatencyMs}ms
                    </p>
                  </div>
                  <button
                    onClick={async () => {
                      await api.patch(`/admin/providers/${p.id}`, { isEnabled: !p.isEnabled });
                      loadAdmin();
                    }}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold text-white ${
                      p.isEnabled ? 'bg-[#10B981]' : 'bg-slate-500'
                    }`}
                  >
                    {p.isEnabled ? 'Enabled' : 'Disabled'}
                  </button>
                </div>
                {h?.note && <p className="mt-2 text-xs text-slate-500">{h.note}</p>}

                {/* Fare Configuration Editor */}
                <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Fare Configuration (Base ₹ / Per km ₹)
                  </p>
                  {p.capabilities?.slice(0, 4).map((cap) => {
                    const edited = capEdits[cap.id] || {
                      baseFare: cap.baseFare,
                      perKmRate: cap.perKmRate,
                    };
                    return (
                      <div key={cap.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="w-36 truncate font-semibold">{cap.displayName}</span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            value={edited.baseFare}
                            onChange={(e) =>
                              setCapEdits((prev) => ({
                                ...prev,
                                [cap.id]: { ...edited, baseFare: Number(e.target.value) },
                              }))
                            }
                            className="w-16 rounded-lg border border-slate-200 px-2 py-1 dark:border-slate-700 dark:bg-slate-800"
                          />
                          <input
                            type="number"
                            step="0.5"
                            value={edited.perKmRate}
                            onChange={(e) =>
                              setCapEdits((prev) => ({
                                ...prev,
                                [cap.id]: { ...edited, perKmRate: Number(e.target.value) },
                              }))
                            }
                            className="w-16 rounded-lg border border-slate-200 px-2 py-1 dark:border-slate-700 dark:bg-slate-800"
                          />
                          <button
                            onClick={async () => {
                              await api.patch(`/admin/providers/capabilities/${cap.id}`, edited);
                              addToast({ type: 'success', title: `Updated ${cap.displayName} fare` });
                              loadAdmin();
                            }}
                            className="rounded-lg bg-[#2563EB] px-2.5 py-1 text-[11px] font-bold text-white"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'coupons' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            {coupons.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <code className="font-mono text-sm font-bold text-[#2563EB]">{c.code}</code>
                  <p className="text-xs text-slate-500">{c.title}</p>
                </div>
                <button
                  onClick={async () => {
                    await api.patch(`/admin/coupons/${c.id}`, { isActive: !c.isActive });
                    loadAdmin();
                  }}
                  className={`rounded-lg px-3 py-1 text-xs font-bold text-white ${
                    c.isActive ? 'bg-[#10B981]' : 'bg-slate-400'
                  }`}
                >
                  {c.isActive ? 'Active' : 'Inactive'}
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await api.post('/admin/coupons', {
                code: couponCode,
                title: couponTitle,
                description: `${couponTitle} via RideSync Admin`,
                discountType: 'FLAT',
                discountValue: Number(couponVal),
                minFare: 80,
                validUntil: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString(),
              });
              setCouponCode('');
              setCouponTitle('');
              addToast({ type: 'success', title: 'Coupon created' });
              loadAdmin();
            }}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <h3 className="font-display text-base font-bold">Create Promo Coupon</h3>
            <input
              required
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              placeholder="Code (e.g. BLR40)"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs uppercase dark:border-slate-700 dark:bg-slate-800"
            />
            <input
              required
              value={couponTitle}
              onChange={(e) => setCouponTitle(e.target.value)}
              placeholder="Title (e.g. Flat INR 40 Off)"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <input
              type="number"
              required
              value={couponVal}
              onChange={(e) => setCouponVal(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <button type="submit" className="rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-bold text-white">
              Create Coupon
            </button>
          </form>
        </div>
      )}

      {tab === 'tickets' && (
        <div className="mt-6 space-y-3">
          {tickets.map((t) => (
            <div
              key={t.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <span className="font-mono text-xs font-bold text-[#2563EB]">{t.ticketCode}</span>
                <p className="text-sm font-bold">{t.subject}</p>
                <p className="text-xs text-slate-500">
                  {t.user.name} • {t.category} • {t.status}
                </p>
              </div>
              {t.status !== 'RESOLVED' && (
                <button
                  onClick={async () => {
                    await api.patch(`/admin/tickets/${t.id}`, {
                      status: 'RESOLVED',
                      adminReply: 'Reviewed and resolved by RideSync Support Admin.',
                    });
                    loadAdmin();
                  }}
                  className="rounded-xl bg-[#10B981] px-3 py-1.5 text-xs font-bold text-white"
                >
                  Resolve Ticket
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'reviews' && (
        <div className="mt-6 space-y-3">
          {reviews.map((r) => (
            <div
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <p className="font-bold">
                  {r.user.name} • {r.booking.bookingCode} ({r.booking.providerCode}) • {r.rating}★
                </p>
                <p className="mt-1 text-slate-500">{r.comment || 'No written comment'}</p>
              </div>
              <button
                onClick={async () => {
                  await api.patch(`/admin/reviews/${r.id}/flag`, { isFlagged: !r.isFlagged });
                  loadAdmin();
                }}
                className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 font-bold ${
                  r.isFlagged
                    ? 'bg-red-100 text-red-700'
                    : 'border border-slate-200 text-slate-600 dark:border-slate-700'
                }`}
              >
                <Flag className="h-3.5 w-3.5" /> {r.isFlagged ? 'Flagged' : 'Flag Review'}
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'logs' && (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs dark:divide-slate-800">
            <thead className="bg-slate-50 dark:bg-slate-800/60">
              <tr>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Entity</th>
                <th className="px-4 py-3">Admin</th>
                <th className="px-4 py-3">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-3 font-mono font-bold">{l.action}</td>
                  <td className="px-4 py-3">{l.entityType}</td>
                  <td className="px-4 py-3">{l.admin.name}</td>
                  <td className="px-4 py-3">{new Date(l.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
