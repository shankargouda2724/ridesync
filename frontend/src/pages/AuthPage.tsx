import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Car, Mail, Phone, Shield, UserCheck, X } from 'lucide-react';
import { isLiveMode, isSupabaseConfigured, supabase } from '../lib/supabase';
import { api } from '../services/api';
import { useAuthStore } from '../store/useAuthStore';
import { useUiStore } from '../store/useUiStore';

function formatIndianE164(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.startsWith('91') && digits.length === 12) return `+${digits}`;
  return raw.startsWith('+') ? raw.replace(/\s+/g, '') : `+${digits}`;
}

export function AuthPage() {
  const navigate = useNavigate();
  const {
    user,
    login,
    register,
    sendPhoneLoginOtp,
    verifyPhoneLoginOtp,
    loginWithGmail,
    exchangeSupabaseToken,
  } = useAuthStore();
  const { addToast } = useUiStore();

  const [mode, setMode] = useState<'login' | 'phone' | 'register' | 'forgot'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'PASSENGER' | 'DRIVER'>('PASSENGER');

  // Phone OTP login state
  const [phoneLoginNumber, setPhoneLoginNumber] = useState('');
  const [phoneLoginName, setPhoneLoginName] = useState('');
  const [phoneOtpSent, setPhoneOtpSent] = useState(false);
  const [phoneOtpInput, setPhoneOtpInput] = useState('');
  const [demoOtpPreview, setDemoOtpPreview] = useState('');

  // Local fallback Gmail modal (only used when Supabase & Google OAuth aren't configured)
  const [gmailModalOpen, setGmailModalOpen] = useState(false);
  const [gmailAddress, setGmailAddress] = useState('');
  const [gmailName, setGmailName] = useState('');

  // Forgot/Reset Password state
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [demoResetPreview, setDemoResetPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const exchangedTokenRef = useRef<string | null>(null);

  // Redirect automatically if fetchMe() completed an active session while on /auth callback
  useEffect(() => {
    if (!user) return;
    const isPending =
      sessionStorage.getItem('ridesync_oauth_pending') === '1' ||
      window.location.search.includes('code=') ||
      window.location.hash.includes('access_token=');
    if (isPending) {
      sessionStorage.removeItem('ridesync_oauth_pending');
      window.history.replaceState({}, '', '/auth');
      navigate('/compare', { replace: true });
    }
  }, [user, navigate]);

  // Handle Google OAuth PKCE & implicit redirect callbacks from Supabase
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const oauthError =
      searchParams.get('error_description') ||
      hashParams.get('error_description') ||
      searchParams.get('error') ||
      hashParams.get('error');

    if (oauthError) {
      sessionStorage.removeItem('ridesync_oauth_pending');
      window.history.replaceState({}, '', '/auth');
      addToast({ type: 'error', title: 'Google Sign-In Failed', message: oauthError });
      return;
    }

    if (!supabase) return;

    const isOAuthCallback =
      searchParams.has('code') ||
      hashParams.has('access_token') ||
      sessionStorage.getItem('ridesync_oauth_pending') === '1';

    if (isOAuthCallback) {
      setBusy(true);
    }

    let cancelled = false;
    let fallbackTimer: ReturnType<typeof setTimeout> | undefined;

    const completeSupabaseLogin = async (accessToken: string) => {
      if (exchangedTokenRef.current === accessToken || cancelled) return;
      exchangedTokenRef.current = accessToken;
      setBusy(true);
      try {
        const user = await exchangeSupabaseToken(accessToken);
        if (cancelled) return;
        sessionStorage.removeItem('ridesync_oauth_pending');
        if (window.location.search || window.location.hash) {
          window.history.replaceState({}, '', '/auth');
        }
        addToast({ type: 'success', title: `Signed in as ${user.name}` });
        navigate('/compare', { replace: true });
      } catch (err: unknown) {
        if (cancelled) return;
        exchangedTokenRef.current = null;
        sessionStorage.removeItem('ridesync_oauth_pending');
        const msg =
          (err as { response?: { data?: { error?: string } }; message?: string })?.response?.data
            ?.error ||
          (err as Error)?.message ||
          'Could not complete Google Sign-In. Please try again.';
        addToast({ type: 'error', title: 'Google Sign-In Error', message: msg });
        setBusy(false);
      }
    };

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      const token = session?.access_token;
      if (!token) return;
      if (isOAuthCallback || !localStorage.getItem('ridesync_access_token')) {
        void completeSupabaseLogin(token);
      }
    });

    supabase.auth.getSession().then(({ data, error }) => {
      if (cancelled) return;
      if (error && isOAuthCallback) {
        sessionStorage.removeItem('ridesync_oauth_pending');
        addToast({ type: 'error', title: 'Google Sign-In Error', message: error.message });
        setBusy(false);
        return;
      }
      const token = data.session?.access_token;
      if (token && (isOAuthCallback || !localStorage.getItem('ridesync_access_token'))) {
        void completeSupabaseLogin(token);
      } else if (isOAuthCallback) {
        // Wait briefly for PKCE code exchange onAuthStateChange event before clearing busy
        fallbackTimer = setTimeout(async () => {
          if (cancelled || exchangedTokenRef.current) return;
          const retry = await supabase?.auth.getSession();
          const retryToken = retry?.data.session?.access_token;
          if (retryToken) {
            void completeSupabaseLogin(retryToken);
          } else {
            sessionStorage.removeItem('ridesync_oauth_pending');
            setBusy(false);
            addToast({
              type: 'error',
              title: 'Google Sign-In Timed Out',
              message: 'Please click Continue with Google again.',
            });
          }
        }, 5000);
      }
    });

    return () => {
      cancelled = true;
      if (fallbackTimer) clearTimeout(fallbackTimer);
      authListener.subscription.unsubscribe();
    };
  }, [addToast, exchangeSupabaseToken, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === 'login') {
        const user = await login(email, password);
        addToast({ type: 'success', title: `Welcome back, ${user.name}` });
        navigate(user.role === 'ADMIN' ? '/admin' : user.role === 'DRIVER' ? '/driver' : '/compare');
      } else if (mode === 'register') {
        const user = await register({ name, email, phone: phone || undefined, password, role });
        addToast({ type: 'success', title: 'Account created!', message: 'You are signed in to RideSync.' });
        navigate(user.role === 'DRIVER' ? '/driver' : '/compare');
      } else if (mode === 'phone') {
        const e164 = formatIndianE164(phoneLoginNumber);
        if (isLiveMode || isSupabaseConfigured) {
          if (!supabase) {
            throw new Error('Supabase Phone Auth is not configured.');
          }
          if (!phoneOtpSent) {
            const { error } = await supabase.auth.signInWithOtp({ phone: e164 });
            if (error) throw new Error(error.message);
            setPhoneOtpSent(true);
            setDemoOtpPreview('');
            addToast({ type: 'success', title: 'SMS OTP Sent', message: `Enter the 6-digit OTP sent to ${e164}` });
          } else {
            const { data, error } = await supabase.auth.verifyOtp({
              phone: e164,
              token: phoneOtpInput,
              type: 'sms',
            });
            if (error || !data.session?.access_token) {
              throw new Error(error?.message || 'Invalid SMS OTP');
            }
            const user = await exchangeSupabaseToken(data.session.access_token, phoneLoginName);
            addToast({ type: 'success', title: `Signed in as ${user.name}` });
            navigate('/compare');
          }
        } else {
          if (!phoneOtpSent) {
            const res = await sendPhoneLoginOtp(phoneLoginNumber);
            setPhoneOtpSent(true);
            setDemoOtpPreview(res.demoOtp || '');
            addToast({ type: 'info', title: 'OTP Sent', message: res.message });
          } else {
            const user = await verifyPhoneLoginOtp(phoneLoginNumber, phoneOtpInput, phoneLoginName);
            addToast({ type: 'success', title: `Signed in as ${user.name}` });
            navigate('/compare');
          }
        }
      } else {
        if (!resetToken) {
          const res = await api.post('/auth/forgot-password', { email });
          setDemoResetPreview(res.data.demoResetToken || '');
          addToast({ type: 'info', title: 'Reset token generated', message: res.data.message });
        } else {
          await api.post('/auth/reset-password', { token: resetToken, newPassword });
          addToast({ type: 'success', title: 'Password updated', message: 'Please log in with your new password.' });
          setMode('login');
          setDemoResetPreview('');
          setResetToken('');
        }
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } }; message?: string })?.response?.data
          ?.error ||
        (err as Error)?.message ||
        'Authentication failed';
      addToast({ type: 'error', title: 'Authentication Error', message: msg });
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleOAuth = async () => {
    if (isSupabaseConfigured && supabase) {
      setBusy(true);
      localStorage.removeItem('ridesync_access_token');
      localStorage.removeItem('ridesync_refresh_token');
      sessionStorage.setItem('ridesync_oauth_pending', '1');
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth`,
        },
      });
      if (error) {
        sessionStorage.removeItem('ridesync_oauth_pending');
        setBusy(false);
        addToast({
          type: 'error',
          title: 'Google Sign-In Setup Required',
          message: error.message,
        });
      }
      return;
    }

    if (isLiveMode) {
      addToast({
        type: 'error',
        title: 'Google Auth Not Configured',
        message: 'Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY for Google OAuth.',
      });
      return;
    }
    setGmailModalOpen(true);
  };

  const handleDemoGmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await loginWithGmail(gmailAddress, gmailName);
      setGmailModalOpen(false);
      addToast({ type: 'success', title: `Signed in as ${res.user.email}` });
      navigate('/compare');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Gmail sign-in failed';
      addToast({ type: 'error', title: 'Gmail Sign-In Error', message: msg });
    } finally {
      setBusy(false);
    }
  };

  const handleDemoLogin = async (demoEmail: string, demoPass: string, dest: string) => {
    setBusy(true);
    try {
      const user = await login(demoEmail, demoPass);
      addToast({ type: 'success', title: `Signed in as ${user.name} (${user.role})` });
      navigate(dest);
    } catch {
      addToast({ type: 'error', title: 'Demo sign-in failed' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto grid max-w-5xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-12">
      {/* Form Card */}
      <div
        className={`rounded-3xl border border-slate-200 bg-white p-6 shadow-xl sm:p-8 dark:border-slate-800 dark:bg-slate-900 ${
          isLiveMode ? 'lg:col-span-12 mx-auto w-full max-w-xl' : 'lg:col-span-7'
        }`}
      >
        <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1 sm:grid-cols-4 dark:bg-slate-800">
          {[
            { id: 'login', label: 'Email Login' },
            { id: 'phone', label: 'Phone OTP' },
            { id: 'register', label: 'Sign Up' },
            { id: 'forgot', label: 'Reset Pass' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id as typeof mode)}
              className={`rounded-xl py-2 text-xs font-bold transition ${
                mode === tab.id
                  ? 'bg-white text-[#2563EB] shadow-sm dark:bg-slate-900 dark:text-blue-400'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === 'phone' ? (
            <>
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Mobile Number (India +91)
                </label>
                <div className="mt-1 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-700 dark:bg-slate-800">
                  <Phone className="h-4 w-4 text-[#2563EB]" />
                  <input
                    required
                    type="tel"
                    value={phoneLoginNumber}
                    onChange={(e) => setPhoneLoginNumber(e.target.value)}
                    placeholder="9845011122 or +919845011122"
                    className="w-full bg-transparent text-sm outline-none"
                  />
                </div>
              </div>

              {!phoneOtpSent ? (
                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Your Name (optional for new riders)
                  </label>
                  <input
                    value={phoneLoginName}
                    onChange={(e) => setPhoneLoginName(e.target.value)}
                    placeholder="Aarav Sharma"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              ) : (
                <>
                  {demoOtpPreview && !isLiveMode && (
                    <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
                      <span>
                        Demo SMS OTP: <strong className="font-mono text-sm">{demoOtpPreview}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setPhoneOtpInput(demoOtpPreview)}
                        className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white"
                      >
                        Auto-fill
                      </button>
                    </div>
                  )}
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Enter 6-digit SMS OTP
                    </label>
                    <input
                      required
                      value={phoneOtpInput}
                      onChange={(e) => setPhoneOtpInput(e.target.value)}
                      placeholder="123456"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm tracking-widest outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPhoneOtpSent(false);
                      setPhoneOtpInput('');
                    }}
                    className="text-xs font-semibold text-[#2563EB] hover:underline"
                  >
                    Change number / Resend OTP
                  </button>
                </>
              )}
            </>
          ) : (
            <>
              {mode === 'register' && (
                <>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Full Name
                    </label>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Aarav Sharma"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Phone Number
                      </label>
                      <input
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98450 11122"
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Account Type
                      </label>
                      <select
                        value={role}
                        onChange={(e) => setRole(e.target.value as 'PASSENGER' | 'DRIVER')}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-800"
                      >
                        <option value="PASSENGER">Passenger</option>
                        <option value="DRIVER">Driver Partner</option>
                      </select>
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@gmail.com"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              {mode !== 'forgot' && (
                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              )}

              {mode === 'forgot' && (
                <>
                  {demoResetPreview && !isLiveMode && (
                    <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
                      Reset Token: <code className="font-bold">{demoResetPreview}</code>
                    </div>
                  )}
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Reset Token (leave blank first to generate)
                    </label>
                    <input
                      value={resetToken}
                      onChange={(e) => setResetToken(e.target.value)}
                      placeholder="Paste reset token..."
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  {resetToken && (
                    <div>
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        New Password
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>
                  )}
                </>
              )}
            </>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-[#2563EB] py-3 text-sm font-bold text-white shadow-md shadow-blue-500/20 transition hover:bg-blue-700 disabled:opacity-60"
          >
            {busy
              ? 'Please wait...'
              : mode === 'login'
              ? 'Sign In to RideSync'
              : mode === 'phone'
              ? phoneOtpSent
                ? 'Verify OTP & Sign In'
                : 'Send Phone OTP'
              : mode === 'register'
              ? 'Create Account'
              : resetToken
              ? 'Update Password'
              : 'Request Reset Token'}
          </button>
        </form>

        <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={handleGoogleOAuth}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-bold text-slate-800 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <Mail className="h-4 w-4 text-red-500" /> Continue with Gmail / Google
          </button>
        </div>
      </div>

      {/* Instant Demo Logins — strictly hidden in LIVE production mode */}
      {!isLiveMode && (
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-3xl border border-blue-200 bg-gradient-to-br from-[#0F172A] to-slate-900 p-6 text-white shadow-xl">
            <h2 className="font-display text-lg font-bold">Instant Demo Accounts</h2>
            <p className="mt-1 text-xs text-slate-300">
              Available in local Demo Mode only. Hidden automatically in Live Production Mode.
            </p>

            <div className="mt-5 space-y-3">
              <button
                type="button"
                onClick={() => handleDemoLogin('passenger@ridesync.demo', 'DemoPass@123', '/compare')}
                className="flex w-full items-center justify-between rounded-2xl border border-slate-700 bg-slate-800/80 p-3.5 text-left transition hover:border-blue-500 hover:bg-slate-800"
              >
                <div className="flex items-center gap-3">
                  <UserCheck className="h-5 w-5 text-blue-400" />
                  <div>
                    <p className="text-sm font-bold">Demo Passenger</p>
                    <p className="text-[11px] text-slate-400">passenger@ridesync.demo</p>
                  </div>
                </div>
                <span className="rounded-lg bg-[#2563EB] px-2.5 py-1 text-[11px] font-bold">
                  Sign In
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleDemoLogin('driver@ridesync.demo', 'DemoPass@123', '/driver')}
                className="flex w-full items-center justify-between rounded-2xl border border-slate-700 bg-slate-800/80 p-3.5 text-left transition hover:border-emerald-500 hover:bg-slate-800"
              >
                <div className="flex items-center gap-3">
                  <Car className="h-5 w-5 text-emerald-400" />
                  <div>
                    <p className="text-sm font-bold">RideSync Demo Driver</p>
                    <p className="text-[11px] text-slate-400">driver@ridesync.demo</p>
                  </div>
                </div>
                <span className="rounded-lg bg-[#10B981] px-2.5 py-1 text-[11px] font-bold text-slate-950">
                  Sign In
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleDemoLogin('admin@ridesync.demo', 'AdminPass@123', '/admin')}
                className="flex w-full items-center justify-between rounded-2xl border border-slate-700 bg-slate-800/80 p-3.5 text-left transition hover:border-indigo-400 hover:bg-slate-800"
              >
                <div className="flex items-center gap-3">
                  <Shield className="h-5 w-5 text-indigo-400" />
                  <div>
                    <p className="text-sm font-bold">Administrator</p>
                    <p className="text-[11px] text-slate-400">admin@ridesync.demo</p>
                  </div>
                </div>
                <span className="rounded-lg bg-indigo-500 px-2.5 py-1 text-[11px] font-bold">
                  Sign In
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Local Demo Gmail modal (only when Supabase Auth isn't configured) */}
      {gmailModalOpen && !isLiveMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Mail className="h-5 w-5 text-red-500" />
                <h3 className="font-display text-lg font-bold">Sign in with Gmail</h3>
              </div>
              <button
                onClick={() => setGmailModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleDemoGmailSignIn} className="mt-4 space-y-3">
              <input
                type="email"
                required
                value={gmailAddress}
                onChange={(e) => setGmailAddress(e.target.value)}
                placeholder="yourname@gmail.com"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                required
                value={gmailName}
                onChange={(e) => setGmailName(e.target.value)}
                placeholder="Your Name"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-800"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-[#2563EB] py-2.5 text-sm font-bold text-white hover:bg-blue-700"
              >
                {busy ? 'Signing in...' : 'Continue with Gmail'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
