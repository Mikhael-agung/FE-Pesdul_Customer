import axios from 'axios';

export const TOKEN_KEY = 'pesduls_token';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  headers: { Accept: 'application/json' },
});

api.interceptors.request.use((c) => {
  const t = localStorage.getItem(TOKEN_KEY);
  if (t) c.headers.Authorization = `Bearer ${t}`;
  return c;
});

api.interceptors.response.use(
  (r) => r,
  (e) => {
    const isAuthCall = String(e.config?.url ?? '').startsWith('/auth/');
    if (e.response?.status === 401 && !isAuthCall) {
      localStorage.removeItem(TOKEN_KEY);
      window.location.href = '/login';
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
