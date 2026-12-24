import type { OrderType } from './types';

export type Branch = { code: string; name: string; address: string | null };
/** QR yang di-scan. `number` null untuk QR takeaway. */
export type ScannedTable = { token: string; number: string | null; order_type: OrderType };
export type Visit = { slug: string; branch: Branch; table: ScannedTable | null; hasOtherBranches: boolean };

/** Usaha saat aplikasi dibuka tanpa alamat usaha. Sama dengan bawaan BE. */
export const DEFAULT_SLUG = 'pesdul';

const COMPANY_KEY = 'pesduls_company';
const VISIT_KEY = 'pesduls_visit';
const LAST_KEY = 'pesduls_last_visit';

/** Aturan alamat usaha dan daftar yang dilarang mengikuti BE (RegisterCompanyRequest, config/pesduls.php). */
const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const RESERVED = new Set([
  'admin', 'api', 'assets', 'cart', 'checkout', 'daftar', 'dapur', 'icons', 'images', 'internal', 'kasir', 'login',
  'logout', 'menu', 'orders', 'pin', 'public', 'register', 'static', 'storage', 'super-admin', 'www',
]);

/** QR meja membuka /{slug}?t={token}. Alamat usaha minimal 3 huruf, jadi rute dua huruf seperti /me aman. */
export function scannedAddress(): { slug: string; token: string | null } | null {
  const slug = /^\/([^/]{3,40})\/?$/.exec(window.location.pathname)?.[1].toLowerCase();
  if (!slug || !SLUG_PATTERN.test(slug) || RESERVED.has(slug)) return null;
  return { slug, token: new URLSearchParams(window.location.search).get('t') || null };
}

type LastVisit = { company: string | null; visit: Visit };

const read = <Value,>(storage: 'sessionStorage' | 'localStorage', key: string): Value | null => {
  try {
    return JSON.parse(window[storage].getItem(key) ?? 'null') as Value | null;
  } catch {
    return null;
  }
};
const write = (storage: 'sessionStorage' | 'localStorage', key: string, value: unknown) => {
  try {
    if (value === null) window[storage].removeItem(key);
    else window[storage].setItem(key, JSON.stringify(value));
  } catch {
    /* abaikan */
  }
};

/** Pesanan yang dibuka dari riwayat browser di tab baru tetap dicari di usaha terakhir. */
const lastVisitForOrder = () => (window.location.pathname.startsWith('/orders/') ? read<LastVisit>('localStorage', LAST_KEY) : null);

/** Usaha dari alamat, berlaku per tab. null berarti tampilan bawaan. */
export function readCompanySlug(): string | null {
  const scanned = scannedAddress()?.slug;
  if (scanned) write('sessionStorage', COMPANY_KEY, scanned);
  return scanned ?? read<string>('sessionStorage', COMPANY_KEY) ?? lastVisitForOrder()?.company ?? null;
}
export const forgetCompanySlug = () => write('sessionStorage', COMPANY_KEY, null);

let current: Visit | null = null;
/** Dibaca api.ts untuk header X-Company dan X-Branch. */
export const currentVisit = () => current;

export function restoreVisit(slug: string): Visit | null {
  const saved = read<Visit>('sessionStorage', VISIT_KEY);
  // Token meja hanya berlaku di tab yang men-scan, supaya pesanan dari rumah tidak terikat ke meja kemarin.
  const last = lastVisitForOrder()?.visit;
  const visit = saved?.slug === slug ? saved : last?.slug === slug ? { ...last, table: null } : null;
  current = visit?.branch?.code ? visit : null;
  return current;
}

export function openVisit(visit: Visit, company: string | null) {
  current = visit;
  write('sessionStorage', VISIT_KEY, visit);
  write('localStorage', LAST_KEY, { company, visit: { ...visit, table: null } } satisfies LastVisit);
}

export function forgetVisit() {
  current = null;
  write('sessionStorage', VISIT_KEY, null);
  write('localStorage', LAST_KEY, null);
}
