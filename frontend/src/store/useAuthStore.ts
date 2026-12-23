import { create } from 'zustand';
import { supabase } from '../lib/supabase';
import { api } from '../services/api';
import { User } from '../types';

interface AuthState {
  user: User | null;
  loading: boolean;
  initialized: boolean;
  setUser: (user: User | null) => void;
  setSession: (user: User, accessToken: string, refreshToken?: string) => void;
  fetchMe: () => Promise<void>;
  login: (email: string, password: string) => Promise<User>;
  register: (data: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    role?: 'PASSENGER' | 'DRIVER';
  }) => Promise<User>;
  sendPhoneLoginOtp: (phone: string) => Promise<{ normalizedPhone: string; demoOtp?: string; message: string }>;
  verifyPhoneLoginOtp: (phone: string, otp: string, name?: string) => Promise<User>;
  loginWithGmail: (email: string, name?: string) => Promise<{ user: User; isDemoGoogleAuth?: boolean }>;
  exchangeSupabaseToken: (accessToken: string, name?: string) => Promise<User>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  loading: false,
  initialized: false,

  setUser: (user) => set({ user }),

  setSession: (user, accessToken, refreshToken) => {
    localStorage.setItem('ridesync_access_token', accessToken);
    if (refreshToken) {
      localStorage.setItem('ridesync_refresh_token', refreshToken);
    }
    set({ user, initialized: true });
  },

  fetchMe: async () => {
    const token = localStorage.getItem('ridesync_access_token');
    if (!token) {
      set({ user: null, initialized: true });
      return;
    }
    set({ loading: true });
    try {
      const res = await api.get('/auth/me');
      set({ user: res.data.user, loading: false, initialized: true });
    } catch {
      set({ user: null, loading: false, initialized: true });
    }
  },

  login: async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    localStorage.setItem('ridesync_access_token', res.data.accessToken);
    if (res.data.refreshToken) {
      localStorage.setItem('ridesync_refresh_token', res.data.refreshToken);
    }
    set({ user: res.data.user, initialized: true });
    return res.data.user;
  },

  register: async (data) => {
    const res = await api.post('/auth/register', data);
    localStorage.setItem('ridesync_access_token', res.data.accessToken);
    if (res.data.refreshToken) {
      localStorage.setItem('ridesync_refresh_token', res.data.refreshToken);
    }
    set({ user: res.data.user, initialized: true });
    return res.data.user;
  },

  sendPhoneLoginOtp: async (phone) => {
    const res = await api.post('/auth/phone-login/send', { phone });
    return res.data;
  },

  verifyPhoneLoginOtp: async (phone, otp, name) => {
    const res = await api.post('/auth/phone-login/verify', { phone, otp, name: name || undefined });
    localStorage.setItem('ridesync_access_token', res.data.accessToken);
    if (res.data.refreshToken) {
      localStorage.setItem('ridesync_refresh_token', res.data.refreshToken);
    }
    set({ user: res.data.user, initialized: true });
    return res.data.user;
  },

  loginWithGmail: async (email, name) => {
    const res = await api.post('/auth/google', { email, name: name || undefined });
    localStorage.setItem('ridesync_access_token', res.data.accessToken);
    if (res.data.refreshToken) {
      localStorage.setItem('ridesync_refresh_token', res.data.refreshToken);
    }
    set({ user: res.data.user, initialized: true });
    return { user: res.data.user, isDemoGoogleAuth: res.data.isDemoGoogleAuth };
  },

  exchangeSupabaseToken: async (accessToken, name) => {
    const res = await api.post('/auth/supabase-session', { accessToken, name });
    localStorage.setItem('ridesync_access_token', res.data.accessToken);
    if (res.data.refreshToken) {
      localStorage.setItem('ridesync_refresh_token', res.data.refreshToken);
    }
    set({ user: res.data.user, initialized: true });
    return res.data.user;
  },

  logout: async () => {
    try {
      await api.post('/auth/logout');
      await supabase?.auth.signOut();
    } catch {
      // ignore
    }
    localStorage.removeItem('ridesync_access_token');
    localStorage.removeItem('ridesync_refresh_token');
    set({ user: null });
  },
}));
