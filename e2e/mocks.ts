import { expect, type Page } from '@playwright/test';

const API = '**/api/v1';
export const ok = (data: unknown, status = 200) => ({ status, json: { data } });

export const menus = [
  { id: 1, name: 'Nasi Goreng', price: 25000, image_url: '', category: { id: 1, name: 'Makanan' }, has_spice_level: true, spice_levels: [1, 2, 3], stock_remaining: 20, is_available: true },
  { id: 2, name: 'Es Teh', price: 5000, image_url: '', category: { id: 2, name: 'Minuman' }, has_spice_level: false, spice_levels: [], stock_remaining: 3, is_available: true },
  { id: 3, name: 'Soto', price: 20000, image_url: '', category: { id: 1, name: 'Makanan' }, has_spice_level: false, spice_levels: [], stock_remaining: 0, is_available: false },
];

export const coffee = {
  id: 4, name: 'Kopi Susu', price: 18000, image_url: '', category: { id: 2, name: 'Minuman' }, has_spice_level: false, spice_levels: [], stock_remaining: 20, is_available: true,
  addon_groups: [
    { id: 1, name: 'Ukuran', min_select: 1, max_select: 1, addons: [
      { id: 11, name: 'Regular', price: 0, is_available: true },
      { id: 12, name: 'Large', price: 5000, is_available: true },
    ] },
    { id: 2, name: 'Topping Minuman', min_select: 0, max_select: 2, addons: [
      { id: 21, name: 'Boba', price: 4000, is_available: true },
      { id: 22, name: 'Jelly', price: 3000, is_available: true },
      { id: 23, name: 'Cheese Foam', price: 6000, is_available: true },
      { id: 24, name: 'Pudding', price: 3000, is_available: false },
    ] },
  ],
};

export const branch = (code: string, name: string, address: string | null = null) => ({ code, name, address });

/** Usaha bawaan. Namanya sengaja bukan PESDUL'S, karena pemilik bisa menggantinya. */
export const defaultCompany = { name: 'Kopi Bawaan', slug: 'pesdul', logo_url: null as string | null, primary_color: '#533623' };

/** Cabang usaha bawaan. Satu cabang langsung terbuka tanpa memilih. */
export async function mockBranches(page: Page, slug = 'pesdul', branches = [branch('01', 'Pusat')]) {
  if (slug === 'pesdul') await page.route(`${API}/companies/pesdul`, (route) => route.fulfill(ok(defaultCompany)));
  await page.route(`${API}/companies/${slug}/branches`, (route) => route.fulfill(ok(branches)));
}

type Reply = { status: number; json: object };
export type SentItem = { menu_id: number; qty: number; addon_ids?: number[] };
type MockOptions = {
  closed?: boolean;
  dineInFull?: boolean;
  /** Bawaan tes 'auto': nomor meja dari QR. */
  tableInput?: 'manual' | 'auto' | null;
  method?: 'qris' | 'cashier';
  methods?: object[];
  menus?: object[];
  promos?: object[];
  validate?: (items: SentItem[]) => Reply | Promise<Reply>;
  orderError?: Reply;
};

export async function mockApi(page: Page, options: MockOptions = {}) {
  let polls = 0;
  const order = (status: string, extra: object = {}) => ({
    code: 'PSD-261123-0001', order_type: 'takeaway', payment_method: options.method ?? 'qris', status, total: 55000,
    items: [
      { menu_id: 1, name: 'Nasi Goreng', qty: 2, unit_price: 25000, spice_level: 2, note: null },
      { menu_id: 2, name: 'Es Teh', qty: 1, unit_price: 5000, spice_level: null, note: null },
    ],
    qr_token: qrFor(status),
    estimate_minutes: null, can_change_type: status === 'paid' || (options.method === 'cashier' && status === 'pending_payment'), type_logs: [],
    payment: { status: status === 'pending_payment' ? 'pending' : 'paid', gross_amount: 55000, qr_string: '000201QRIS', qr_url: null, expires_at: new Date(Date.now() + 15 * 60_000).toISOString() },
    created_at: new Date().toISOString(), expires_at: new Date(Date.now() + 15 * 60_000).toISOString(), ...extra,
  });
  let current = 'pending_payment';

  const qrFor = (status: string) => status === 'paid' || (options.method === 'cashier' && status === 'pending_payment') ? options.method === 'cashier' ? 'TOKEN-CASH' : 'TOKEN-ABC' : null;

  await mockBranches(page);
  await page.route(`${API}/waitlist`, (route) => route.fulfill(ok(null)));
  await page.route(`${API}/auth/register`, (route) => route.fulfill({ status: 201, json: { data: { user: { id: 1, name: 'Agung', identifier: 'a@a.com' }, token: 't' } } }));
  await page.route(`${API}/auth/me`, (route) => route.fulfill(ok({ id: 1, name: 'Agung', identifier: 'a@a.com' })));
  await page.route(`${API}/categories`, (route) => route.fulfill(ok([{ id: 1, name: 'Makanan' }, { id: 2, name: 'Minuman' }])));
  await page.route(`${API}/menus**`, (route) => route.fulfill(ok(options.menus ?? menus)));
  await page.route(`${API}/promos`, (route) => route.fulfill(ok(options.promos ?? [])));
  await page.route(`${API}/settings/public`, (route) => route.fulfill(ok({
    ordering: options.closed ? { open: false, reason: 'hours', reopens: 'besok jam 08.00' } : { open: true, reason: null, reopens: null },
    dine_in_full: !!options.dineInFull,
    table_input: options.tableInput === undefined ? 'auto' : options.tableInput,
    payment_methods: options.methods ?? [
      { id: 'qris', label: 'QRIS', enabled: true },
      { id: 'cashier', label: 'Bayar di Kasir', enabled: true },
      { id: 'va', label: 'Virtual Account', enabled: false },
    ],
  })));
  await page.route(`${API}/cart/validate`, async (route) => {
    const items = route.request().postDataJSON().items as SentItem[];
    if (options.validate) return route.fulfill(await options.validate(items));
    const price: Record<number, number> = { 1: 25000, 2: 5000, 4: 18000 };
    const addonPrice = new Map(coffee.addon_groups.flatMap((group) => group.addons).map((addon) => [addon.id, addon.price]));
    const subtotal = (item: SentItem) => item.qty * (price[item.menu_id] + (item.addon_ids ?? []).reduce((sum, id) => sum + (addonPrice.get(id) ?? 0), 0));
    await route.fulfill(ok({ valid: true, total: items.reduce((sum, item) => sum + subtotal(item), 0), items: items.map((item) => ({ menu_id: item.menu_id, unit_price: price[item.menu_id], qty: item.qty, available: true, stock_remaining: 10, subtotal: subtotal(item), unavailable_addon_ids: [] })) }));
  });
  await page.route(`${API}/orders`, (route) => {
    if (route.request().method() === 'POST') {
      const body = route.request().postDataJSON();
      expect(body.order_type).toBe('takeaway');
      expect(body.payment_method).toBe(options.method ?? 'qris');
      if (options.orderError) return route.fulfill(options.orderError);
      const extra = options.method === 'cashier' ? { qr_token: 'TOKEN-CASH', payment: null } : {};
      return route.fulfill(ok(order('pending_payment', extra), 201));
    }
    return route.fulfill({ json: { data: [], meta: { current_page: 1, per_page: 10, total: 0, last_page: 1 } } });
  });
  await page.route(`${API}/orders/PSD-261123-0001`, (route) => route.fulfill(ok(order(current))));
  await page.route(`${API}/orders/PSD-261123-0001/payment/status`, (route) => {
    polls++;
    if (polls >= 2) current = 'paid'; // "settlement" setelah poll ke-2
    return route.fulfill(ok({ order_status: current, payment: order(current).payment }));
  });
}

/** Sudah login dan splash sudah lewat. `cart` diisi hanya bila belum ada, supaya muat ulang tidak menimpa keranjang. */
export async function seedSession(page: Page, cart?: object[]) {
  await page.addInitScript((lines) => {
    localStorage.setItem('pesduls_token', 't');
    sessionStorage.setItem('pesduls_splash', '1');
    if (lines && !localStorage.getItem('pesduls_cart')) localStorage.setItem('pesduls_cart', JSON.stringify(lines));
  }, cart);
}
