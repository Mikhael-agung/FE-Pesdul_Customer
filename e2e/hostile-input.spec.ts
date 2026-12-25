import { expect, test, type Page, type Request } from '@playwright/test';
import { mockApi, ok, seedSession } from './mocks';

const API = '**/api/v1';
const RUN = 'window.__xss=1';
const HOSTILE: Record<string, string> = {
  'gambar onerror': `<img src=x onerror=${RUN}>`,
  'tag script': `<script>${RUN}</script>`,
  'keluar dari atribut': `"><svg onload=${RUN}> " onfocus=${RUN} autofocus x="`,
  'alamat javascript': `javascript:${RUN}`,
  'SQL OR': "' OR 1=1--",
  'SQL DROP': "x'); DROP TABLE orders;--",
  'karakter null': 'a\0b',
  'huruf tak terlihat': 'a\u202Eb\u200B',
  'aksen bertumpuk': `Z${'\u0301'.repeat(60)}`,
  'emoji terpotong': 'a\ud800b',
  'nama prototype': '__proto__',
  'naik folder': '../../auth/me',
  'persen': '%00%2e%2e%2f%s',
  'sangat panjang': 'A'.repeat(20_000),
  'garis miring': '/'.repeat(20_000),
};

/** Setiap error halaman, dialog, dan request ke host yang tidak dikenal selama tes. */
function watch(page: Page) {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(`error: ${error.message}`));
  page.on('dialog', (dialog) => {
    problems.push(`dialog: ${dialog.message()}`);
    void dialog.dismiss();
  });
  return problems;
}

/** Isian tampil sebagai teks: tidak dijalankan, tidak menjadi elemen, dan halamannya tidak kosong. */
async function expectHarmless(page: Page, problems: string[]) {
  await expect(page.locator('#root')).not.toBeEmpty();
  const found = await page.evaluate(() => ({
    executed: '__xss' in window,
    elements: document.querySelectorAll('[onerror],[onload],[onfocus],[src="x"],a[href^="javascript:"],#root script').length,
  }));
  expect(found).toEqual({ executed: false, elements: 0 });
  expect(problems).toEqual([]);
}

const sent = (page: Page, path: string, method: string) =>
  page.waitForRequest((request: Request) => request.url().endsWith(`/api/v1${path}`) && request.method() === method);

for (const [name, text] of Object.entries(HOSTILE)) {
  test(`isian jahat di form daftar dan masuk: ${name}`, async ({ page }) => {
    const problems = watch(page);
    await page.addInitScript(() => sessionStorage.setItem('pesduls_splash', '1'));
    await mockApi(page);
    const user = { id: 1, name: text, identifier: text };
    await page.route(`${API}/auth/me`, (route) => route.fulfill(ok(user)));

    // Pesan error server yang mengulang isian juga harus tampil sebagai teks.
    await page.route(`${API}/auth/login`, (route) => route.fulfill({ status: 422, json: { code: 'X', message: text } }));
    await page.goto('/login');
    await page.locator('#identifier').fill(text);
    await page.locator('#password').fill(text);
    const login = sent(page, '/auth/login', 'POST');
    await page.getByRole('button', { name: 'Masuk Sekarang' }).click();
    expect((await login).postDataJSON().password).toBe(text.toWellFormed());
    await expect(page.getByRole('button', { name: 'Masuk Sekarang' })).toBeEnabled();
    await expectHarmless(page, problems);

    await page.route(`${API}/auth/register`, (route) => route.fulfill({ status: 422, json: { code: 'VALIDATION_ERROR', message: 'x', errors: { name: [text], identifier: [text], password: [text] } } }));
    await page.goto('/register');
    for (const id of ['name', 'identifier']) await page.locator(`#${id}`).fill(text);
    for (const id of ['password', 'password_confirmation']) await page.locator(`#${id}`).fill('rahasia123');
    const submit = page.getByRole('button', { name: 'Daftar Sekarang' });
    await submit.click();
    await expect(submit).toBeEnabled();
    await expectHarmless(page, problems);

    await page.route(`${API}/auth/register`, (route) => route.fulfill({ status: 201, json: { data: { user, token: 't' } } }));
    await submit.click();
    await expect(page.getByTestId('menu-card')).toHaveCount(3);
    await page.goto('/me');
    await expect(page.getByRole('button', { name: 'Keluar' })).toBeVisible();
    await expectHarmless(page, problems);
  });

  test(`isian jahat dari cari menu sampai pesanan: ${name}`, async ({ page }) => {
    const problems = watch(page);
    await mockApi(page, { tableInput: 'manual', method: 'cashier' });
    await seedSession(page);
    const later = new Date(Date.now() + 600_000);
    const order = {
      code: 'PSD-261123-0001', order_type: 'takeaway', table_number: null, payment_method: 'cashier', status: 'pending_payment', status_label: 'Menunggu', total: 5000,
      // Sepanjang yang bisa dikirim BE: nama menu 100 huruf, catatan 200 huruf.
      items: [{ menu_id: 2, name: text.slice(0, 100), qty: 1, unit_price: 5000, spice_level: null, note: text.slice(0, 200) }],
      qr_token: 'T', estimate_minutes: null, can_change_type: true, type_logs: [], payment: null, created_at: new Date(), expires_at: later,
    };
    await page.route(`${API}/orders`, (route) => route.fulfill(ok(order, 201)));
    await page.route(`${API}/orders/PSD-261123-0001`, (route) => route.fulfill(ok(order)));
    await page.route(`${API}/orders/PSD-261123-0001/type`, (route) => route.fulfill({ status: 422, json: { code: 'TABLE_NUMBER_INVALID', message: text.slice(0, 200) } }));

    await page.goto('/');
    await expect(page.getByTestId('menu-card')).toHaveCount(3);
    await page.getByLabel('Cari menu').fill(text);
    await expect(page.getByTestId('menu-card')).toHaveCount(0);
    await expectHarmless(page, problems);

    await page.goto('/menu/2');
    await page.locator('#cooking-notes').fill(text);
    await page.getByRole('button', { name: /Tambah ke Pesanan/ }).click();
    await page.goto('/cart');
    const note = page.getByPlaceholder(/Catatan/);
    await expect(note).toBeVisible();
    await note.fill(`${text} `);
    await expectHarmless(page, problems);

    await page.goto('/checkout/type');
    await page.getByRole('button', { name: /Makan di Tempat/ }).click();
    await page.getByLabel('Nomor meja').fill(text);
    await expect(page.getByLabel('Nomor meja')).toHaveValue(/^[A-Z0-9-]{0,10}$/);
    await page.getByRole('button', { name: 'Belum dapat meja' }).click();
    await expect(page).toHaveURL(/\/checkout\/review$/);
    await expectHarmless(page, problems);

    await page.getByText('Bayar di Kasir').click();
    const checkout = sent(page, '/orders', 'POST');
    await page.getByRole('button', { name: /Pesan, bayar di kasir/ }).click();
    expect((await checkout).postDataJSON().items).toHaveLength(1);
    await page.getByRole('button', { name: 'Ganti ke Makan di Tempat' }).click();
    await page.getByLabel('Nomor meja').fill(text);
    const change = sent(page, '/orders/PSD-261123-0001/type', 'PATCH');
    await page.getByRole('button', { name: 'Ya, ganti' }).click();
    expect((await change).postDataJSON().table_number ?? '').toMatch(/^[A-Z0-9-]{0,10}$/);
    await expect(page.getByRole('button', { name: 'Ya, ganti' })).toBeEnabled();
    await expectHarmless(page, problems);
  });
}

test('isian jahat di alamat halaman', async ({ page }) => {
  test.slow(); // puluhan halaman dibuka satu per satu
  const problems = watch(page);
  await mockApi(page);
  await seedSession(page);
  await page.route(/\/api\/v1\/(orders\/(?!PSD)|companies\/pesdul\/tables\/)/, (route) => route.fulfill({ status: 404, json: { code: 'NOT_FOUND', message: 'x' } }));
  // Teks yang sangat panjang ditolak server web sebelum sampai ke aplikasi, dan emoji terpotong tidak bisa jadi URL.
  for (const text of Object.values(HOSTILE).filter((value) => value.length < 1000 && value.isWellFormed())) {
    const encoded = encodeURIComponent(text);
    for (const path of [`/pesdul?t=${encoded}`, `/menu/${encoded}`, `/orders/${encoded}`, `/orders/${encoded}/pay`, `/#${encoded}`]) {
      const response = await page.goto(path);
      if (response && response.status() >= 400) continue;
      await expectHarmless(page, problems);
    }
  }
});

test('teks terpanjang tanpa spasi tidak melebarkan halaman', async ({ page }) => {
  const name = 'N'.repeat(100);
  const note = 'C'.repeat(200);
  const menu = { id: 2, name, price: 5000, image_url: '', category: { id: 2, name: 'Minuman' }, description: note, has_spice_level: false, spice_levels: [], stock_remaining: 3, is_available: true };
  await mockApi(page, { tableInput: 'manual', method: 'cashier', menus: [menu] });
  await seedSession(page, [{ key: '2', menu_id: 2, name, price: 5000, image_url: '', qty: 1, spice_level: null, note, addons: [] }]);
  await page.route(`${API}/auth/me`, (route) => route.fulfill(ok({ id: 1, name, identifier: `${'i'.repeat(88)}@contoh.com` })));
  await page.route(`${API}/orders/PSD-261123-0001`, (route) =>
    route.fulfill(ok({
      code: 'PSD-261123-0001', order_type: 'takeaway', table_number: null, payment_method: 'cashier', status: 'pending_payment', status_label: 'Menunggu', total: 5000,
      items: [{ menu_id: 2, name, qty: 1, unit_price: 5000, spice_level: null, note }],
      qr_token: 'T', estimate_minutes: null, can_change_type: true, type_logs: [], payment: null, created_at: new Date(), expires_at: new Date(Date.now() + 600_000),
    })),
  );

  const wide: string[] = [];
  for (const path of ['/', '/menu/2', '/cart', '/checkout/type', '/checkout/review', '/orders/PSD-261123-0001', '/me']) {
    await page.goto(path);
    await expect(page.locator('#root')).not.toBeEmpty();
    await page.waitForLoadState('networkidle');
    const extra = await page.evaluate(() => {
      const width = document.documentElement.clientWidth;
      const culprit = [...document.querySelectorAll('#root *')].find((element) => element.getBoundingClientRect().right > width + 1 && !element.closest('.overflow-x-auto, .truncate'));
      return Math.max(document.documentElement.scrollWidth, window.innerWidth) - width > 1 ? `${culprit?.tagName} ${culprit?.className}` : null;
    });
    if (extra) wide.push(`${path}: ${extra}`);
  }
  expect(wide).toEqual([]);
});
