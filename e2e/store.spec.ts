import { expect, test, type Page } from '@playwright/test';
import { branch, menus, mockApi, mockBranches, ok, seedSession } from './mocks';

const API = '**/api/v1';
const fail = (status: number, code: string, message = 'Pesan server.') => ({ status, json: { code, message } });
const line = { key: '2:0', menu_id: 2, name: 'Es Teh', price: 5000, image_url: '', qty: 1, spice_level: null, note: '' };
const company = { name: 'BiOCOPIS', slug: 'biocopis', logo_url: null, primary_color: null };

async function openStore(page: Page, options: Parameters<typeof mockApi>[1] = {}) {
  await page.route(`${API}/**`, (route) => route.abort());
  await mockApi(page, options);
  await page.route(`${API}/companies/biocopis`, (route) => route.fulfill(ok(company)));
  await seedSession(page);
}
const mockTable = (page: Page, number: string | null, token = 'TOKEN') =>
  page.route(`${API}/companies/biocopis/tables/${token}`, (route) =>
    route.fulfill(ok({ company, branch: branch('02', 'Dago'), order_type: number ? 'dine_in' : 'takeaway', table: number ? { number } : null })),
  );
/** Catat header dan isi pesanan yang benar-benar dikirim. */
async function captureOrders(page: Page, reply: object = fail(409, 'ORDER_IN_PROGRESS')) {
  const orders: { body: Record<string, unknown>; company?: string; branch?: string }[] = [];
  await page.route(`${API}/orders`, (route) => {
    const headers = route.request().headers();
    if (route.request().method() === 'POST') orders.push({ body: route.request().postDataJSON(), company: headers['x-company'], branch: headers['x-branch'] });
    return route.fulfill(reply);
  });
  return orders;
}

test('scan QR meja → menu, pesanan, dan meja mengikuti QR tanpa memilih tipe', async ({ page }) => {
  await openStore(page);
  await mockTable(page, 'A1');
  const menuHeaders: (string | undefined)[][] = [];
  await page.route(`${API}/menus**`, (route) => {
    const headers = route.request().headers();
    menuHeaders.push([headers['x-company'], headers['x-branch']]);
    return route.fulfill(ok(menus));
  });
  const orders = await captureOrders(page);

  await page.goto('/biocopis?t=TOKEN');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('banner')).toContainText('Dago');
  await expect(page.getByRole('banner')).toContainText('Meja A1');
  await page.getByRole('button', { name: 'Tambah Es Teh' }).click();
  await page.getByRole('link', { name: /1 Menu/ }).click();
  await page.getByRole('button', { name: 'Lanjut ke Checkout' }).click();
  await expect(page).toHaveURL(/\/checkout\/review$/);
  await expect(page.getByText('Makan di Tempat, Meja A1')).toBeVisible();
  await page.getByRole('button', { name: /^Bayar Rp/ }).click();
  await expect.poll(() => orders.length).toBe(1);
  expect(orders[0]).toMatchObject({ company: 'biocopis', branch: '02', body: { order_type: 'dine_in', table_token: 'TOKEN' } });
  expect(menuHeaders.length).toBeGreaterThan(0);
  for (const header of menuHeaders) expect(header).toEqual(['biocopis', '02']);

  // Bawa pulang dari QR meja boleh, tapi tidak terikat ke meja.
  await page.getByRole('link', { name: 'Ubah' }).click();
  await page.getByRole('button', { name: /Bawa Pulang/ }).click();
  await page.getByRole('button', { name: /^Bayar Rp/ }).click();
  await expect.poll(() => orders.length).toBe(2);
  expect(orders[1].body).not.toHaveProperty('table_token');

  // Keranjang usaha ini tidak tercampur ke usaha bawaan.
  expect(await page.evaluate(() => [localStorage.getItem('pesduls_cart:biocopis')?.includes('Es Teh'), localStorage.getItem('pesduls_cart')])).toEqual([true, null]);
  await page.reload();
  await expect(page.getByRole('banner')).toContainText('Meja A1');
});

test('QR takeaway → hanya bawa pulang, tokennya ikut dikirim', async ({ page }) => {
  await openStore(page);
  await mockTable(page, null);
  const orders = await captureOrders(page, fail(422, 'TABLE_INVALID'));
  await page.addInitScript((line) => localStorage.setItem('pesduls_cart:biocopis', JSON.stringify([line])), line);
  await page.goto('/biocopis?t=TOKEN');
  await expect(page.getByRole('banner')).toContainText('Bawa pulang');
  await page.getByRole('link', { name: /1 Menu/ }).click();
  await page.getByRole('button', { name: 'Lanjut ke Checkout' }).click();
  await page.getByRole('link', { name: 'Ubah' }).click();
  await expect(page.getByRole('button', { name: /Makan di Tempat/ })).toHaveCount(0);
  await page.getByRole('button', { name: /Bawa Pulang/ }).click();
  await page.getByRole('button', { name: /^Bayar Rp/ }).click();
  await expect(page.getByText('QR meja ini sudah tidak berlaku')).toBeVisible();
  expect(orders[0].body).toMatchObject({ order_type: 'takeaway', table_token: 'TOKEN' });
});

test('QR tidak berlaku → penjelasan, lalu bisa pesan tanpa QR', async ({ page }) => {
  await openStore(page);
  await mockBranches(page, 'biocopis', [branch('01', 'Pusat'), branch('02', 'Dago', 'Jl. Dago 1')]);
  await page.route(`${API}/companies/biocopis/tables/LAMA`, (route) => route.fulfill(fail(404, 'TABLE_NOT_FOUND')));
  let menuRequests = 0;
  const menuBranches: (string | undefined)[] = [];
  await page.route(`${API}/menus**`, (route) => {
    menuRequests++;
    menuBranches.push(route.request().headers()['x-branch']);
    return route.fulfill(ok(menus));
  });
  await page.goto('/biocopis?t=LAMA');
  await expect(page.getByRole('heading', { name: 'QR tidak berlaku' })).toBeVisible();
  expect(menuRequests).toBe(0);
  await page.getByRole('button', { name: 'Pesan tanpa QR meja' }).click();
  await page.getByRole('button', { name: /Dago/ }).click();
  await expect(page.getByTestId('menu-card')).toHaveCount(3);
  expect(menuBranches).toEqual(expect.arrayContaining(['02']));
  expect(menuBranches).not.toContain('01');

  await page.getByRole('button', { name: 'Ganti cabang, sekarang Dago' }).click();
  await page.getByRole('button', { name: /Pusat/ }).click();
  await expect(page.getByRole('button', { name: 'Ganti cabang, sekarang Pusat' })).toBeVisible();
  await expect.poll(() => menuBranches.at(-1)).toBe('01');
});

test('cabang ditutup saat aplikasi terbuka → pilih cabang lagi, akun tidak keluar', async ({ page }) => {
  await openStore(page);
  let branches = [branch('01', 'Pusat'), branch('02', 'Dago')];
  await page.route(`${API}/companies/biocopis/branches`, (route) => route.fulfill(ok(branches)));
  await page.goto('/biocopis');
  await page.getByRole('button', { name: /Dago/ }).click();
  await expect(page.getByTestId('menu-card')).toHaveCount(3);

  branches = [branch('01', 'Pusat'), branch('03', 'Buah Batu')];
  const closed = async (route: Parameters<Parameters<Page['route']>[1]>[0]) =>
    route.request().headers()['x-branch'] === '02' ? route.fulfill(fail(404, 'BRANCH_NOT_FOUND')) : route.fallback();
  await page.route(`${API}/menus**`, closed);
  await page.route(`${API}/auth/me`, closed);
  await page.reload();
  await page.getByRole('button', { name: /Buah Batu/ }).click();
  await expect(page.getByTestId('menu-card')).toHaveCount(3);
});

test('pesanan yang dibuka di tab baru dicari di usaha terakhir, tanpa mejanya', async ({ page, context }) => {
  await openStore(page);
  await mockTable(page, 'A1');
  await page.goto('/biocopis?t=TOKEN');
  await expect(page.getByRole('banner')).toContainText('Meja A1');

  const tab = await context.newPage();
  await openStore(tab);
  let sentTo: (string | undefined)[] = [];
  await tab.route(`${API}/orders/PSD-261123-0001`, async (route) => {
    const headers = route.request().headers();
    sentTo = [headers['x-company'], headers['x-branch']];
    return route.fallback();
  });
  await tab.goto('/orders/PSD-261123-0001');
  await expect(tab.getByRole('heading', { name: 'PSD-261123-0001' })).toBeVisible();
  expect(sentTo).toEqual(['biocopis', '02']);
  await expect(tab.getByRole('banner')).not.toContainText('Meja');
});

test('server mati → bisa dicoba lagi, tidak diam-diam masuk ke usaha lain', async ({ page }) => {
  await openStore(page);
  await page.route(`${API}/companies/biocopis/tables/TOKEN`, (route) => route.abort());
  await page.goto('/biocopis?t=TOKEN');
  await expect(page.getByRole('heading', { name: 'Restoran belum bisa dibuka' })).toBeVisible();
  await mockTable(page, 'A1');
  await page.getByRole('button', { name: 'Coba lagi' }).click();
  await expect(page.getByRole('banner')).toContainText('Meja A1');
});

test('nomor meja tampil di detail pesanan', async ({ page }) => {
  await openStore(page);
  await page.route(`${API}/orders/PSD-261123-0001`, async (route) => {
    const now = new Date();
    return route.fulfill(ok({ code: 'PSD-261123-0001', order_type: 'dine_in', table_number: 'A1', payment_method: 'qris', status: 'cooking', status_label: 'Dimasak', total: 5000, items: [], qr_token: null, estimate_minutes: 5, can_change_type: false, type_logs: [], payment: null, created_at: now, expires_at: now }));
  });
  await page.goto('/orders/PSD-261123-0001');
  await expect(page.getByText(/Makan di Tempat, Meja A1/)).toBeVisible();
});

test('akun: hubungkan Google, lalu keluar', async ({ page }) => {
  await openStore(page);
  await page.route('https://accounts.google.com/**', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: `let cb; window.google={accounts:{id:{initialize:(c)=>{cb=c.callback},renderButton:(el)=>{const b=document.createElement('button');b.type='button';b.textContent='Google';b.onclick=()=>cb({credential:'ID_TOKEN'});el.append(b)}}}}` }),
  );
  let attempt = 0;
  await page.route(`${API}/auth/google/link`, (route) => {
    expect(route.request().postDataJSON()).toEqual({ id_token: 'ID_TOKEN' });
    return route.fulfill(++attempt === 1 ? fail(409, 'GOOGLE_ACCOUNT_CONFLICT', 'Akun Google ini sudah dipakai akun lain.') : ok({ id: 1, name: 'Agung', identifier: 'a@a.com', google_linked: true }));
  });
  await page.route(`${API}/auth/logout`, (route) => route.fulfill({ status: 204 }));
  await page.goto('/');
  await page.getByRole('link', { name: 'Akun' }).click();
  await page.getByRole('button', { name: 'Google' }).click();
  await expect(page.getByRole('alert')).toContainText('sudah dipakai akun lain');
  await page.getByRole('button', { name: 'Google' }).click();
  await expect(page.getByText('Sudah terhubung')).toBeVisible();
  await page.getByRole('button', { name: 'Keluar' }).click();
  await expect(page).toHaveURL(/\/login$/);
});
