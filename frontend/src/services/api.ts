import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

export const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('ridesync_access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let isRefreshing = false;
let queue: Array<(token: string | null) => void> = [];

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original?._retry && !original?.url?.includes('/auth/')) {
      original._retry = true;
      if (!isRefreshing) {
        isRefreshing = true;
        try {
          const refreshToken = localStorage.getItem('ridesync_refresh_token');
          const res = await axios.post(
            `${API_BASE}/auth/refresh`,
            { refreshToken },
            { withCredentials: true }
          );
          const newToken = res.data.accessToken as string;
          localStorage.setItem('ridesync_access_token', newToken);
          if (res.data.refreshToken) {
            localStorage.setItem('ridesync_refresh_token', res.data.refreshToken);
          }
          queue.forEach((cb) => cb(newToken));
          queue = [];
          isRefreshing = false;
          original.headers.Authorization = `Bearer ${newToken}`;
          return api(original);
        } catch {
          queue.forEach((cb) => cb(null));
          queue = [];
          isRefreshing = false;
          localStorage.removeItem('ridesync_access_token');
          localStorage.removeItem('ridesync_refresh_token');
        }
      } else {
        return new Promise((resolve, reject) => {
          queue.push((token) => {
            if (!token) return reject(error);
            original.headers.Authorization = `Bearer ${token}`;
            resolve(api(original));
          });
        });
      }
    }
    return Promise.reject(error);
  }
);
