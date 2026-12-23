import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Landmark,
  ShieldCheck,
  Smartphone,
  Tag,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { ProviderBadge, VehicleIllustration } from '../components/VehicleIllustration';
import { api } from '../services/api';
import { useAuthStore } from '../store/useAuthStore';
import { useRideStore } from '../store/useRideStore';
import { useUiStore } from '../store/useUiStore';
import { Coupon, PaymentMethod } from '../types';
import { openRazorpayCheckout } from '../utils/razorpayCheckout';

const METHODS: Array<{ id: PaymentMethod; label: string; desc: string; icon: typeof Smartphone }> = [
  { id: 'UPI', label: 'UPI (GPay / PhonePe / BHIM)', desc: 'Simulated / Razorpay Test Flow', icon: Smartphone },
  { id: 'CARD', label: 'Credit / Debit Card', desc: 'Tokenized Gateway Test Mode', icon: CreditCard },
  { id: 'NETBANKING', label: 'Net Banking', desc: 'Simulated Indian Bank Portal', icon: Landmark },
  { id: 'WALLET', label: 'RideSync Demo Wallet', desc: 'Instant in-app balance', icon: Wallet },
  { id: 'CASH', label: 'Cash to Driver', desc: 'Pay at end of ride', icon: Banknote },
];

export function BookingReviewPage() {
  const navigate = useNavigate();
  const { user, setSession, fetchMe } = useAuthStore();
  const { addToast } = useUiStore();
  const { pickup, drop, stops, bookingType, scheduledFor, selectedQuote } = useRideStore();

  // Guest / Express Checkout fields when user is not yet logged in
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestEmail, setGuestEmail] = useState('');

  const [isForSomeoneElse, setIsForSomeoneElse] = useState(false);
  const [riderName, setRiderName] = useState('');
  const [riderPhone, setRiderPhone] = useState('');
  const [instructions, setInstructions] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [availableCoupons, setAvailableCoupons] = useState<Coupon[]>([]);
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountAmount: number } | null>(
    null
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    user?.preferredPaymentMethod || 'UPI'
  );
  const [upiId, setUpiId] = useState('rider@okaxis');
  const [submitting, setSubmitting] = useState(false);
  const [handoffResult, setHandoffResult] = useState<{
    bookingId: string;
    bookingCode: string;
    deepLinkUrl: string;
  } | null>(null);

  useEffect(() => {
    api
      .get('/providers/coupons')
      .then((res) => setAvailableCoupons(res.data.coupons || []))
      .catch(() => undefined);
  }, []);

  if (!selectedQuote) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold">No ride selected yet</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Compare fares across Uber, Ola, Rapido, and Namma Yatri first to choose a ride.
        </p>
        <Link
          to="/compare"
          className="mt-5 inline-block rounded-xl bg-[#2563EB] px-5 py-2.5 text-sm font-bold text-white"
        >
          Go to Fare Comparison
        </Link>
      </div>
    );
  }

  const finalFare = Math.max(
    20,
    Math.round(selectedQuote.estimatedFare - (appliedCoupon?.discountAmount || 0))
  );

  const handleApplyCoupon = async (overrideCode?: string) => {
    const code = (overrideCode ?? couponInput).trim().toUpperCase();
    if (!code) return;
    setCouponInput(code);
    try {
      const res = await api.post('/providers/coupons/validate', {
        code,
        fare: selectedQuote.estimatedFare,
        providerCode: selectedQuote.providerCode,
        vehicleCategory: selectedQuote.vehicleCategory,
      });
      setAppliedCoupon({
        code: res.data.coupon.code,
        discountAmount: res.data.discountAmount,
      });
      addToast({
        type: 'success',
        title: `Coupon ${res.data.coupon.code} applied!`,
        message: `Saved ₹${res.data.discountAmount}`,
      });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Invalid promo code';
      addToast({ type: 'error', title: 'Coupon rejected', message: msg });
    }
  };

  const handleConfirmBooking = async () => {
    if (!user && (!guestName.trim() || guestPhone.trim().length < 8)) {
      addToast({
        type: 'warning',
        title: 'Passenger details required',
        message: 'Enter your name and mobile number to book as a guest, or sign in.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        quoteId: selectedQuote.id,
        providerCode: selectedQuote.providerCode,
        vehicleCategory: selectedQuote.vehicleCategory,
        vehicleName: selectedQuote.vehicleName,
        pickup,
        drop,
        stops,
        distanceKm: selectedQuote.distanceKm,
        estimatedDurationMins: selectedQuote.tripDurationMins,
        bookingType,
        scheduledFor: bookingType === 'SCHEDULED' ? scheduledFor : undefined,
        isForSomeoneElse,
        riderName: isForSomeoneElse ? riderName : undefined,
        riderPhone: isForSomeoneElse ? riderPhone : undefined,
        driverInstructions: instructions || undefined,
        couponCode: appliedCoupon?.code,
        paymentMethod,
        baseFare: selectedQuote.baseFare,
        distanceCharge: selectedQuote.distanceCharge,
        timeCharge: selectedQuote.timeCharge,
        surgeCharge: selectedQuote.surgeCharge,
        taxesAndFees: selectedQuote.taxesAndFees,
        finalFare: selectedQuote.estimatedFare,
        estimatedSavings: selectedQuote.savingsVsMax,
      };

      let booking;
      let externalHandoff = false;
      let handoffUrl: string | undefined;

      if (user) {
        const bookRes = await api.post('/rides/book', payload);
        booking = bookRes.data.booking;
        externalHandoff = Boolean(bookRes.data.externalHandoffRequired);
        handoffUrl = bookRes.data.deepLinkUrl;
      } else {
        const guestRes = await api.post('/rides/book-guest', {
          ...payload,
          guestName: guestName.trim(),
          guestPhone: guestPhone.trim(),
          guestEmail: guestEmail.trim() || undefined,
        });
        booking = guestRes.data.booking;
        externalHandoff = Boolean(guestRes.data.externalHandoffRequired);
        handoffUrl = guestRes.data.deepLinkUrl;
        setSession(guestRes.data.user, guestRes.data.accessToken, guestRes.data.refreshToken);
      }

      if (externalHandoff && handoffUrl) {
        await fetchMe();
        setHandoffResult({
          bookingId: booking.id,
          bookingCode: booking.bookingCode,
          deepLinkUrl: handoffUrl,
        });
        window.open(handoffUrl, '_blank', 'noopener,noreferrer');
        addToast({
          type: 'success',
          title: `Trip Saved (${booking.bookingCode})`,
          message: `Complete your real booking on ${selectedQuote.providerName}.`,
        });
        return;
      }

      if (paymentMethod !== 'CASH' && paymentMethod !== 'WALLET') {
        const orderRes = await api.post('/payments/create-order', {
          bookingId: booking.id,
          method: paymentMethod,
        });

        if (!orderRes.data.isSimulated) {
          const resp = await openRazorpayCheckout({
            keyId: orderRes.data.keyId,
            amount: orderRes.data.amount,
            currency: orderRes.data.currency,
            orderId: orderRes.data.orderId,
            description: `${selectedQuote.providerName} ${selectedQuote.vehicleName} (${booking.bookingCode})`,
            prefill: {
              name: user?.name || guestName,
              email: user?.email || guestEmail,
              contact: user?.phone || guestPhone,
            },
            notes: { bookingId: booking.id, bookingCode: booking.bookingCode },
          });
          await api.post('/payments/verify', {
            bookingId: booking.id,
            razorpayOrderId: orderRes.data.orderId,
            razorpayPaymentId: resp.razorpay_payment_id,
            razorpaySignature: resp.razorpay_signature,
            method: paymentMethod,
            upiId: paymentMethod === 'UPI' ? upiId : undefined,
          });
        } else {
          await api.post('/payments/verify', {
            bookingId: booking.id,
            razorpayOrderId: orderRes.data.orderId,
            method: paymentMethod,
            upiId: paymentMethod === 'UPI' ? upiId : undefined,
          });
        }
      }

      await fetchMe();
      addToast({
        type: 'success',
        title: `Booking Confirmed (${booking.bookingCode})`,
        message: 'Redirecting to live tracking...',
      });
      navigate(`/track/${booking.id}`);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Booking failed';
      addToast({ type: 'error', title: 'Booking Error', message: msg });
    } finally {
      setSubmitting(false);
    }
  };

  const eligibleCoupons = availableCoupons.filter(
    (c) =>
      selectedQuote.estimatedFare >= c.minFare &&
      (!c.providerCode || c.providerCode === selectedQuote.providerCode) &&
      (!c.vehicleCategory || c.vehicleCategory === selectedQuote.vehicleCategory)
  );

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
        Review &amp; Confirm Booking
      </h1>
      <p className="mt-1 text-xs text-slate-500">
        {selectedQuote.isDemo
          ? 'Demo Mode Simulation: Any visitor can book directly with OTP, live tracking & PDF invoice.'
          : 'Live Booking Flow'}
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          {/* Express Guest Details if not signed in */}
          {!user && (
            <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-5 dark:border-blue-900/50 dark:bg-blue-950/20">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <UserCheck className="h-5 w-5 text-[#2563EB]" />
                  <h3 className="font-display text-sm font-bold">
                    Express Passenger Details (No Prior Login Needed)
                  </h3>
                </div>
                <Link to="/auth" className="text-xs font-bold text-[#2563EB] hover:underline">
                  Or Sign In
                </Link>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <input
                  required
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Your Full Name *"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-900"
                />
                <input
                  required
                  type="tel"
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  placeholder="Mobile Number (+91...) *"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <input
                type="email"
                value={guestEmail}
                onChange={(e) => setGuestEmail(e.target.value)}
                placeholder="Email for invoice copy (optional)"
                className="mt-2.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
          )}

          {/* Selected Ride Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <VehicleIllustration category={selectedQuote.vehicleCategory} className="h-12 w-20" />
                <div>
                  <ProviderBadge code={selectedQuote.providerCode} />
                  <h2 className="mt-1 font-display text-lg font-bold">{selectedQuote.vehicleName}</h2>
                  <p className="text-xs text-slate-500">
                    {selectedQuote.distanceKm} km • ~{selectedQuote.tripDurationMins} mins • Pickup in{' '}
                    {selectedQuote.pickupEtaMins} mins
                  </p>
                </div>
              </div>
              <a
                href={selectedQuote.deepLinkUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                External Link <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>

            <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
              <p>
                <span className="font-bold text-[#2563EB]">Pickup:</span> {pickup.address}
              </p>
              {stops.map((s, idx) => (
                <p key={idx}>
                  <span className="font-bold text-amber-600">Stop {idx + 1}:</span> {s.address}
                </p>
              ))}
              <p>
                <span className="font-bold text-[#10B981]">Drop-off:</span> {drop.address}
              </p>
            </div>
          </div>

          {/* Rider Options */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-sm font-bold">Trip Preferences</h3>
            <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={isForSomeoneElse}
                onChange={(e) => setIsForSomeoneElse(e.target.checked)}
                className="accent-[#2563EB]"
              />
              Booking for someone else
            </label>

            {isForSomeoneElse && (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <input
                  value={riderName}
                  onChange={(e) => setRiderName(e.target.value)}
                  placeholder="Rider Full Name"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none dark:border-slate-700 dark:bg-slate-800"
                />
                <input
                  value={riderPhone}
                  onChange={(e) => setRiderPhone(e.target.value)}
                  placeholder="Rider Phone (+91...)"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            )}

            <textarea
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              rows={2}
              placeholder="Optional instructions for driver (e.g. Call on arrival at Gate 2)..."
              className="mt-3 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          {/* Payment Method */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold">Select Payment Method</h3>
              <span className="text-xs font-semibold text-[#10B981]">
                Wallet Balance: ₹{(user?.walletBalance ?? 500).toFixed(0)}
              </span>
            </div>

            <div className="mt-3 space-y-2">
              {METHODS.map((m) => {
                const Icon = m.icon;
                return (
                  <label
                    key={m.id}
                    className={`flex cursor-pointer items-center justify-between rounded-xl border p-3 transition ${
                      paymentMethod === m.id
                        ? 'border-[#2563EB] bg-blue-50/50 dark:bg-blue-950/30'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Icon className="h-4 w-4 text-[#2563EB]" />
                      <div>
                        <p className="text-xs font-bold">{m.label}</p>
                        <p className="text-[11px] text-slate-500">{m.desc}</p>
                      </div>
                    </div>
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === m.id}
                      onChange={() => setPaymentMethod(m.id)}
                      className="accent-[#2563EB]"
                    />
                  </label>
                );
              })}
            </div>

            {paymentMethod === 'UPI' && (
              <div className="mt-3">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  UPI ID (Test Mode)
                </label>
                <input
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            )}
          </div>
        </div>

        {/* Right Summary */}
        <div className="lg:col-span-5">
          <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-md dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-base font-bold">Fare Summary</h3>

            <div className="mt-4 flex gap-2">
              <div className="relative flex-1">
                <Tag className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Promo code (e.g. RIDESYNC50)"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs font-semibold uppercase outline-none dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <button
                type="button"
                onClick={() => handleApplyCoupon()}
                className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 dark:bg-slate-700"
              >
                Apply
              </button>
            </div>

            {eligibleCoupons.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {eligibleCoupons.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleApplyCoupon(c.code)}
                    className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
                  >
                    Tap to apply: {c.code}
                  </button>
                ))}
              </div>
            )}

            <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs dark:border-slate-800">
              <div className="flex justify-between">
                <span className="text-slate-500">Base + Distance + Time</span>
                <span>
                  ₹{(selectedQuote.baseFare + selectedQuote.distanceCharge + selectedQuote.timeCharge).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Surge ({selectedQuote.surgeMultiplier}x)</span>
                <span>₹{selectedQuote.surgeCharge.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Taxes &amp; Platform Fees</span>
                <span>₹{selectedQuote.taxesAndFees.toFixed(2)}</span>
              </div>
              {appliedCoupon && (
                <div className="flex justify-between font-semibold text-[#10B981]">
                  <span>Coupon ({appliedCoupon.code})</span>
                  <span>-₹{appliedCoupon.discountAmount}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-2.5 text-base font-extrabold dark:border-slate-700">
                <span>Payable Total</span>
                <span className="text-[#2563EB]">₹{finalFare}</span>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-50 p-2.5 text-[11px] text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Zero raw card storage • HMAC-verified Razorpay test simulation</span>
            </div>

            <button
              type="button"
              onClick={handleConfirmBooking}
              disabled={submitting}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#2563EB] py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-500/25 transition hover:bg-blue-700 disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitting
                ? 'Confirming Ride...'
                : selectedQuote.supportsDirectBooking
                ? `Confirm Booking • ₹${finalFare}`
                : `Save Trip & Book on ${selectedQuote.providerName}`}
            </button>

            {handoffResult && (
              <div className="mt-4 space-y-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs dark:border-emerald-900 dark:bg-emerald-950/30">
                <p className="font-bold text-emerald-900 dark:text-emerald-200">
                  Trip {handoffResult.bookingCode} Saved!
                </p>
                <p className="text-emerald-800 dark:text-emerald-300">
                  Your pickup and drop-off are pre-filled. Confirm your real ride on{' '}
                  {selectedQuote.providerName}:
                </p>
                <div className="flex gap-2">
                  <a
                    href={handoffResult.deepLinkUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#10B981] py-2 font-bold text-white"
                  >
                    Open {selectedQuote.providerName} <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <Link
                    to={`/track/${handoffResult.bookingId}`}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 font-bold text-slate-800"
                  >
                    View Trip
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
