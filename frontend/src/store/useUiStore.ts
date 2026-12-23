import { create } from 'zustand';
import { Lang } from '../utils/i18n';

export interface ToastItem {
  id: string;
  title: string;
  message?: string;
  type: 'success' | 'error' | 'info' | 'warning';
}

interface UiState {
  theme: 'light' | 'dark';
  lang: Lang;
  toasts: ToastItem[];
  sosOpen: boolean;
  toggleTheme: () => void;
  setLang: (lang: Lang) => void;
  addToast: (toast: Omit<ToastItem, 'id'>) => void;
  removeToast: (id: string) => void;
  setSosOpen: (open: boolean) => void;
}

function getInitialTheme(): 'light' | 'dark' {
  const saved = localStorage.getItem('ridesync_theme');
  if (saved === 'dark' || saved === 'light') return saved;
  return 'light';
}

function applyThemeClass(theme: 'light' | 'dark') {
  if (theme === 'dark') {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
}

const initialTheme = getInitialTheme();
applyThemeClass(initialTheme);

export const useUiStore = create<UiState>((set) => ({
  theme: initialTheme,
  lang: (localStorage.getItem('ridesync_lang') as Lang) || 'en',
  toasts: [],
  sosOpen: false,

  toggleTheme: () =>
    set((s) => {
      const next = s.theme === 'light' ? 'dark' : 'light';
      localStorage.setItem('ridesync_theme', next);
      applyThemeClass(next);
      return { theme: next };
    }),

  setLang: (lang) => {
    localStorage.setItem('ridesync_lang', lang);
    set({ lang });
  },

  addToast: (toast) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({ toasts: [...s.toasts, { ...toast, id }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 4200);
  },

  removeToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  setSosOpen: (sosOpen) => set({ sosOpen }),
}));
