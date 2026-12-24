import axios from 'axios';
import { currentVisit, forgetVisit } from './visit';

export const TOKEN_KEY = 'pesduls_token';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  headers: { Accept: 'application/json' },
});

api.interceptors.request.use((c) => {
  const t = localStorage.getItem(TOKEN_KEY);
  if (t) c.headers.Authorization = `Bearer ${t}`;
  const visit = currentVisit();
  if (visit) {
    c.headers['X-Company'] = visit.slug;
    c.headers['X-Branch'] = visit.branch.code;
  }
  return c;
});

/** 401 untuk token lama tidak boleh mengeluarkan pelanggan yang sudah login lagi. */
export function isCurrentSessionRejected(error: unknown): boolean {
  if (!axios.isAxiosError(error) || error.response?.status !== 401) return false;
  const authorizationHeader = error.config?.headers?.Authorization;
  const tokenSentByFailedRequest = authorizationHeader ? String(authorizationHeader).replace(/^Bearer\s+/i, '') : null;
  return tokenSentByFailedRequest === localStorage.getItem(TOKEN_KEY);
}

api.interceptors.response.use(
  (r) => r,
  (e) => {
    const isAuthCall = String(e.config?.url ?? '').startsWith('/auth/');
    if (!isAuthCall && isCurrentSessionRejected(e)) {
      localStorage.removeItem(TOKEN_KEY);
      window.location.href = '/login';
    }
    // Cabangnya ditutup saat aplikasi masih terbuka: pilih cabang lagi.
    if (e.response?.data?.code === 'BRANCH_NOT_FOUND' && currentVisit()) {
      forgetVisit();
      window.location.href = '/';
    }
    return Promise.reject(e);
  },
);

export type ApiError = {
  message: string;
  code?: string;
  errors?: Record<string, string[]>;
};

export function parseError(error: unknown): ApiError {
  if (axios.isAxiosError(error) && error.response?.data?.message) {
    return error.response.data as ApiError;
  }
  // if (axios.isAxiosError(error)) {
  //   const requestedUrl = `${error.config?.baseURL ?? ''}${error.config?.url ?? ''}`;
  //   const statusText = error.response?.status ?? '-';
  //   return {
  //     message: `Tidak bisa terhubung ke server. [DEBUG ${error.code} | status ${statusText} | ${requestedUrl}]`,
  //   };
  // }
  return { message: 'Tidak bisa terhubung ke server.' };
}

/** Kelompokkan error `items.N.*` dari BE per urutan item. */
export function itemErrors(errors: ApiError['errors'] = {}): Record<number, string[]> {
  const byItem: Record<number, string[]> = {};
  for (const [field, messages] of Object.entries(errors)) {
    const index = /^items\.(\d+)\./.exec(field)?.[1];
    if (index !== undefined) (byItem[Number(index)] ??= []).push(...messages);
  }
  return byItem;
}
