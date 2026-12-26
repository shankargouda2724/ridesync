import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';
import { Request, Response } from 'express';
import { UserRole } from '@prisma/client';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/jwt';

const REFRESH_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: env.NODE_ENV === 'production',
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

const phoneOtpStore = new Map<string, { otp: string; expiresAt: number }>();

export function normalizeIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.startsWith('91') && digits.length === 12) return `+${digits}`;
  return raw.startsWith('+') ? raw.replace(/\s+/g, '') : `+${digits}`;
}

async function issueAuthSession(
  res: Response,
  user: Parameters<typeof sanitizeUser>[0]
) {
  const payload = { userId: user.id, email: user.email, role: user.role };
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);
  await prisma.user.update({
    where: { id: user.id },
    data: { refreshTokenHash: hashToken(refreshToken) },
  });
  res.cookie('refreshToken', refreshToken, REFRESH_COOKIE_OPTIONS);
  return { user: sanitizeUser(user), accessToken, refreshToken };
}

function sanitizeUser(user: {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  emailVerified: boolean;
  phoneVerified: boolean;
  avatarUrl: string | null;
  preferredLanguage: string;
  preferredPaymentMethod: string;
  walletBalance: number;
  privacyShareTrip: boolean;
  privacyLocationHistory: boolean;
  pushNotifications: boolean;
  emailNotifications: boolean;
  priceDropAlertsConsent: boolean;
  createdAt: Date;
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    emailVerified: user.emailVerified,
    phoneVerified: user.phoneVerified,
    avatarUrl: user.avatarUrl,
    preferredLanguage: user.preferredLanguage,
    preferredPaymentMethod: user.preferredPaymentMethod,
    walletBalance: user.walletBalance,
    privacyShareTrip: user.privacyShareTrip,
    privacyLocationHistory: user.privacyLocationHistory,
    pushNotifications: user.pushNotifications,
    emailNotifications: user.emailNotifications,
    priceDropAlertsConsent: user.priceDropAlertsConsent,
    createdAt: user.createdAt,
  };
}

export async function register(req: Request, res: Response): Promise<void> {
  const { name, email, phone, password, role } = req.body as {
    name: string;
    email: string;
    phone?: string;
    password: string;
    role: UserRole;
  };

  const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists' });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const emailVerifyToken = crypto.randomBytes(16).toString('hex');

  const user = await prisma.user.create({
    data: {
      name,
      email: email.toLowerCase(),
      phone: phone || null,
      passwordHash,
      role: role === UserRole.DRIVER ? UserRole.DRIVER : UserRole.PASSENGER,
      emailVerified: false,
      emailVerifyToken,
      walletBalance: 500,
    },
  });

  const payload = { userId: user.id, email: user.email, role: user.role };
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);

  await prisma.user.update({
    where: { id: user.id },
    data: { refreshTokenHash: hashToken(refreshToken) },
  });

  res.cookie('refreshToken', refreshToken, REFRESH_COOKIE_OPTIONS);
  res.status(201).json({
    user: sanitizeUser(user),
    accessToken,
    refreshToken,
    demoEmailVerifyToken: emailVerifyToken,
    message: 'Account registered. Welcome to RideSync!',
  });
}

export async function login(req: Request, res: Response): Promise<void> {
  const { email, password } = req.body as { email: string; password: string };
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
  });

  if (!user || user.isDeleted) {
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }

  if (user.isBlocked) {
    res.status(403).json({ error: 'Your account has been suspended by an administrator' });
    return;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }

  const payload = { userId: user.id, email: user.email, role: user.role };
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);

  await prisma.user.update({
    where: { id: user.id },
    data: { refreshTokenHash: hashToken(refreshToken) },
  });

  res.cookie('refreshToken', refreshToken, REFRESH_COOKIE_OPTIONS);
  res.json({
    user: sanitizeUser(user),
    accessToken,
    refreshToken,
  });
}

export async function googleAuth(req: Request, res: Response): Promise<void> {
  const { credential, email, name } = req.body as {
    credential?: string;
    email?: string;
    name?: string;
  };

  let resolvedEmail = email?.trim().toLowerCase();
  let resolvedName = name?.trim();
  let resolvedGoogleId: string | undefined;
  let isDemoGoogleAuth = false;

  if (env.GOOGLE_CLIENT_ID && credential) {
    // Verify real Google ID token via Google tokeninfo endpoint
    try {
      const verifyRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
      );
      if (!verifyRes.ok) {
        res.status(401).json({ error: 'Invalid Google Sign-In credential' });
        return;
      }
      const info = (await verifyRes.json()) as {
        aud?: string;
        email?: string;
        name?: string;
        sub?: string;
      };
      if (info.aud !== env.GOOGLE_CLIENT_ID || !info.email) {
        res.status(401).json({ error: 'Google token audience mismatch' });
        return;
      }
      resolvedEmail = info.email.toLowerCase();
      resolvedName = info.name || resolvedName;
      resolvedGoogleId = info.sub;
    } catch {
      res.status(502).json({ error: 'Unable to verify Google credential right now' });
      return;
    }
  } else {
    // Demo Mode Gmail / Google Sign-In (when GOOGLE_CLIENT_ID is not configured)
    isDemoGoogleAuth = !env.GOOGLE_CLIENT_ID;
    if (!resolvedEmail) {
      res.status(400).json({ error: 'Please enter a valid Gmail or Google email address' });
      return;
    }
  }

  let user = await prisma.user.findUnique({ where: { email: resolvedEmail! } });
  if (user?.isBlocked || user?.isDeleted) {
    res.status(403).json({ error: 'This account is unavailable or suspended' });
    return;
  }

  if (!user) {
    try {
      user = await prisma.user.create({
        data: {
          name: resolvedName || resolvedEmail!.split('@')[0],
          email: resolvedEmail!,
          passwordHash: await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10),
          role: UserRole.PASSENGER,
          emailVerified: true,
          googleId: resolvedGoogleId || `google_demo_${crypto.randomBytes(8).toString('hex')}`,
          walletBalance: 500,
        },
      });
    } catch {
      user = await prisma.user.findUnique({ where: { email: resolvedEmail! } });
      if (!user) throw new Error('Unable to sign in with Gmail right now');
    }
  } else if (!user.emailVerified || !user.googleId) {
    user = await prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerified: true,
        googleId: user.googleId || resolvedGoogleId || `google_demo_${crypto.randomBytes(8).toString('hex')}`,
      },
    });
  }

  const session = await issueAuthSession(res, user);
  res.json({
    ...session,
    isDemoGoogleAuth,
    message: isDemoGoogleAuth
      ? 'Signed in with Gmail (Demo Google Sign-In — configure GOOGLE_CLIENT_ID for live OAuth).'
      : 'Signed in with Google successfully.',
  });
}

export async function sendPhoneLoginOtp(req: Request, res: Response): Promise<void> {
  if (env.APP_MODE === 'LIVE') {
    res.status(400).json({
      error: 'Demo phone OTP is disabled in LIVE mode. Use Supabase Phone OTP verification.',
    });
    return;
  }
  const { phone } = req.body as { phone: string };
  const normalizedPhone = normalizeIndianPhone(phone);
  const otp = String(Math.floor(100000 + Math.random() * 900000));
  phoneOtpStore.set(`login:${normalizedPhone}`, {
    otp,
    expiresAt: Date.now() + 5 * 60 * 1000,
  });

  res.json({
    normalizedPhone,
    message:
      'OTP generated for phone sign-in (Demo OTP displayed below since no SMS gateway is configured).',
    demoOtp: otp,
  });
}

export async function verifyPhoneLoginOtp(req: Request, res: Response): Promise<void> {
  if (env.APP_MODE === 'LIVE') {
    res.status(400).json({
      error: 'Demo phone OTP is disabled in LIVE mode. Use Supabase Phone OTP verification.',
    });
    return;
  }
  const { phone, otp, name } = req.body as { phone: string; otp: string; name?: string };
  const normalizedPhone = normalizeIndianPhone(phone);
  const entry = phoneOtpStore.get(`login:${normalizedPhone}`);
  if (!entry || entry.expiresAt < Date.now() || entry.otp !== otp) {
    res.status(400).json({ error: 'Invalid or expired phone OTP' });
    return;
  }
  phoneOtpStore.delete(`login:${normalizedPhone}`);

  let user = await prisma.user.findUnique({ where: { phone: normalizedPhone } });
  let isNewUser = false;

  if (user?.isBlocked || user?.isDeleted) {
    res.status(403).json({ error: 'This account is unavailable or suspended' });
    return;
  }

  if (!user) {
    isNewUser = true;
    const digits = normalizedPhone.replace(/\D/g, '');
    try {
      user = await prisma.user.create({
        data: {
          name: name?.trim() || `Rider ${digits.slice(-4)}`,
          email: `phone_${digits}@ridesync.phone`,
          phone: normalizedPhone,
          passwordHash: await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10),
          role: UserRole.PASSENGER,
          phoneVerified: true,
          walletBalance: 500,
        },
      });
    } catch {
      user = await prisma.user.findUnique({ where: { phone: normalizedPhone } });
      if (!user) throw new Error('Unable to verify phone login right now');
    }
  } else if (!user.phoneVerified) {
    user = await prisma.user.update({
      where: { id: user.id },
      data: { phoneVerified: true },
    });
  }

  const session = await issueAuthSession(res, user);
  res.json({
    ...session,
    isNewUser,
    message: isNewUser ? 'Phone verified & RideSync account created!' : 'Signed in via phone OTP!',
  });
}

export async function refresh(req: Request, res: Response): Promise<void> {
  const token =
    (req.cookies?.refreshToken as string | undefined) ||
    (req.body?.refreshToken as string | undefined);

  if (!token) {
    res.status(401).json({ error: 'Refresh token missing' });
    return;
  }

  try {
    const decoded = verifyRefreshToken(token);
    const user = await prisma.user.findUnique({ where: { id: decoded.userId } });
    if (!user || user.isDeleted || user.isBlocked || user.refreshTokenHash !== hashToken(token)) {
      res.status(401).json({ error: 'Invalid refresh token' });
      return;
    }

    const payload = { userId: user.id, email: user.email, role: user.role };
    const newAccessToken = signAccessToken(payload);
    const newRefreshToken = signRefreshToken(payload);

    await prisma.user.update({
      where: { id: user.id },
      data: { refreshTokenHash: hashToken(newRefreshToken) },
    });

    res.cookie('refreshToken', newRefreshToken, REFRESH_COOKIE_OPTIONS);
    res.json({ accessToken: newAccessToken, refreshToken: newRefreshToken });
  } catch {
    res.status(401).json({ error: 'Expired or invalid refresh token' });
  }
}

export async function logout(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (req.user) {
    await prisma.user.update({
      where: { id: req.user.id },
      data: { refreshTokenHash: null },
    });
  }
  res.clearCookie('refreshToken');
  res.json({ message: 'Logged out successfully' });
}

export async function forgotPassword(req: Request, res: Response): Promise<void> {
  const { email } = req.body as { email: string };
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });

  if (!user) {
    res.json({
      message: 'If an account exists for that email, reset instructions have been prepared.',
    });
    return;
  }

  const resetToken = crypto.randomBytes(16).toString('hex');
  await prisma.user.update({
    where: { id: user.id },
    data: {
      resetToken,
      resetTokenExpiresAt: new Date(Date.now() + 30 * 60 * 1000),
    },
  });

  res.json({
    message: 'Password reset token generated (Demo Mode preview shown below).',
    demoResetToken: env.NODE_ENV !== 'production' ? resetToken : undefined,
  });
}

export async function resetPassword(req: Request, res: Response): Promise<void> {
  const { token, newPassword } = req.body as { token: string; newPassword: string };
  const user = await prisma.user.findFirst({
    where: {
      resetToken: token,
      resetTokenExpiresAt: { gt: new Date() },
    },
  });

  if (!user) {
    res.status(400).json({ error: 'Invalid or expired reset token' });
    return;
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash, resetToken: null, resetTokenExpiresAt: null },
  });

  res.json({ message: 'Password updated successfully. You can now log in.' });
}

export async function verifyEmail(req: Request, res: Response): Promise<void> {
  const { token } = req.body as { token: string };
  const user = await prisma.user.findFirst({ where: { emailVerifyToken: token } });
  if (!user) {
    res.status(400).json({ error: 'Invalid verification token' });
    return;
  }
  await prisma.user.update({
    where: { id: user.id },
    data: { emailVerified: true, emailVerifyToken: null },
  });
  res.json({ message: 'Email verified successfully' });
}

export async function resendEmailVerification(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const token = crypto.randomBytes(12).toString('hex');
  await prisma.user.update({
    where: { id: req.user!.id },
    data: { emailVerifyToken: token },
  });
  res.json({
    message: 'Verification token generated (Demo Mode preview shown below).',
    demoEmailVerifyToken: token,
  });
}

export async function sendPhoneOtp(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { phone } = req.body as { phone: string };
  const otp = String(Math.floor(100000 + Math.random() * 900000));
  phoneOtpStore.set(`${req.user!.id}:${phone}`, {
    otp,
    expiresAt: Date.now() + 5 * 60 * 1000,
  });
  res.json({
    message: 'Demo OTP sent (no SMS gateway configured; OTP shown for testing).',
    demoOtp: otp,
  });
}

export async function verifyPhoneOtp(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { phone, otp } = req.body as { phone: string; otp: string };
  const entry = phoneOtpStore.get(`${req.user!.id}:${phone}`);
  if (!entry || entry.expiresAt < Date.now() || entry.otp !== otp) {
    res.status(400).json({ error: 'Invalid or expired OTP' });
    return;
  }
  phoneOtpStore.delete(`${req.user!.id}:${phone}`);
  await prisma.user.update({
    where: { id: req.user!.id },
    data: { phone, phoneVerified: true },
  });
  res.json({ message: 'Phone number verified successfully' });
}

export async function exchangeSupabaseSession(req: Request, res: Response): Promise<void> {
  const { accessToken, name } = req.body as { accessToken?: string; name?: string };
  if (!accessToken) {
    res.status(400).json({ error: 'Supabase access token is required' });
    return;
  }
  if (!env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY) {
    res.status(503).json({ error: 'Supabase Auth is not configured on the backend' });
    return;
  }

  const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.auth.getUser(accessToken);
  if (error || !data.user) {
    res.status(401).json({ error: error?.message || 'Invalid Supabase session token' });
    return;
  }

  const sbUser = data.user;
  const resolvedPhone = sbUser.phone ? normalizeIndianPhone(sbUser.phone) : null;
  const resolvedEmail =
    sbUser.email?.toLowerCase() ||
    (resolvedPhone ? `phone_${resolvedPhone.replace(/\D/g, '')}@ridesync.phone` : `sb_${sbUser.id}@ridesync.auth`);
  const resolvedName =
    name?.trim() ||
    (sbUser.user_metadata?.full_name as string | undefined) ||
    (sbUser.user_metadata?.name as string | undefined) ||
    resolvedEmail.split('@')[0];

  let user = await prisma.user.findFirst({
    where: {
      OR: [
        { email: resolvedEmail },
        ...(resolvedPhone ? [{ phone: resolvedPhone }] : []),
      ],
    },
  });

  if (user?.isBlocked || user?.isDeleted) {
    res.status(403).json({ error: 'This account is unavailable or suspended' });
    return;
  }

  if (!user) {
    try {
      user = await prisma.user.create({
        data: {
          name: resolvedName,
          email: resolvedEmail,
          phone: resolvedPhone,
          passwordHash: await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10),
          role: UserRole.PASSENGER,
          emailVerified: Boolean(sbUser.email_confirmed_at),
          phoneVerified: Boolean(sbUser.phone_confirmed_at || resolvedPhone),
          googleId: sbUser.app_metadata?.provider === 'google' ? sbUser.id : null,
          walletBalance: 0,
        },
      });
    } catch {
      user = await prisma.user.findFirst({
        where: { OR: [{ email: resolvedEmail }, ...(resolvedPhone ? [{ phone: resolvedPhone }] : [])] },
      });
      if (!user) throw new Error('Unable to sync Supabase user');
    }
  } else {
    user = await prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerified: user.emailVerified || Boolean(sbUser.email_confirmed_at),
        phoneVerified: user.phoneVerified || Boolean(sbUser.phone_confirmed_at),
        googleId: user.googleId || (sbUser.app_metadata?.provider === 'google' ? sbUser.id : null),
      },
    });
  }

  const session = await issueAuthSession(res, user);
  res.json({ ...session, message: 'Signed in via Supabase Auth' });
}

export async function getMe(req: AuthenticatedRequest, res: Response): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    include: { driver: { include: { vehicles: true } } },
  });
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  res.json({ user: sanitizeUser(user), driver: user.driver });
}
