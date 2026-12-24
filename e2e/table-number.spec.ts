import { expect, test, type Page } from '@playwright/test';
import { branch, mockApi, ok, seedSession } from './mocks';

const API = '**/api/v1';
const line = { key: '2:0', menu_id: 2, name: 'Es Teh', price: 5000, image_url: '', qty: 1, spice_level: null, note: '' };
const seated = { id: 'e1', number: 7, party_size: 3, status: 'seated', table_number: 'A2', call_expires_at: null, position: null };

/** Buka aplikasi dengan satu menu di keranjang, lewat QR meja A1 atau tanpa QR. Isi pesanan yang dikirim dicatat. */
async function start(page: Page, options: Parameters<typeof mockApi>[1], isScanned: boolean) {
  await mockApi(page, options);
  await page.route(`${API}/companies/pesdul/tables/TOKEN`, (route) => route.fulfill(ok({ company: {}, branch: branch('01', 'Pusat'), order_type: 'dine_in', table: { number: 'A1' } })));
  const orders: Record<string, unknown>[] = [];
  await page.route(`${API}/orders`, (route) => {
    const body = route.request().postDataJSON();
    orders.push(body);
    return body.table_number === 'Z9'
      ? route.fulfill({ status: 422, json: { code: 'TABLE_NUMBER_INVALID', message: 'Meja Z9 tidak ditemukan. Cek nomor yang ada di mejamu.' } })
      : route.fulfill({ status: 409, json: { code: 'ORDER_IN_PROGRESS', message: 'x' } });
  });
  await seedSession(page, [line]);
  await page.goto(isScanned ? '/pesdul?t=TOKEN' : '/');
  await page.getByRole('link', { name: /1 Menu/ }).click();
  await page.getByRole('button', { name: 'Lanjut ke Checkout' }).click();
  return orders;
}
const pay = (page: Page) => page.getByRole('button', { name: /^Bayar Rp/ }).click();

test('manual: nomor diketik walaupun men-scan QR meja, nomor salah bisa dibetulkan', async ({ page }) => {
  const orders = await start(page, { tableInput: 'manual' }, true);
  await expect(page).toHaveURL(/\/checkout\/type$/);
  await expect(page.getByRole('banner')).not.toContainText('Meja A1');
  const input = page.getByLabel('Nomor meja');
  await expect(input).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Lanjut', exact: true })).toBeDisabled();

  await input.fill('z 9');
  await page.getByRole('button', { name: 'Lanjut', exact: true }).click();
  await expect(page.getByText('Makan di Tempat, Meja Z9')).toBeVisible();
  await pay(page);
  await expect(page.getByText('Meja Z9 tidak ditemukan')).toBeVisible();

  await page.getByRole('link', { name: 'Ubah nomor meja' }).click();
  await expect(input).toHaveValue('Z9');
  await input.fill('b7');
  await input.press('Enter');
  await pay(page);
  await expect.poll(() => orders.length).toBe(2);
  expect(orders[1]).toMatchObject({ order_type: 'dine_in', table_number: 'B7' });
  expect(orders[1]).not.toHaveProperty('table_token');
});

test('belum dapat meja tetap bisa pesan, kasir yang mengisi', async ({ page }) => {
  const orders = await start(page, { tableInput: 'manual' }, false);
  await expect(page.getByLabel('Nomor meja')).toHaveCount(0);
  await page.getByRole('button', { name: /Makan di Tempat/ }).click();
  await page.getByRole('button', { name: 'Belum dapat meja' }).click();
  await expect(page.getByText('Nomor meja diisi kasir')).toBeVisible();
  await pay(page);
  await expect.poll(() => orders.length).toBe(1);
  expect(orders[0]).not.toHaveProperty('table_number');
  expect(orders[0]).not.toHaveProperty('table_token');

  // Bawa pulang tidak pernah ditanya nomor meja.
  await page.getByRole('link', { name: 'Ubah' }).click();
  await page.getByRole('button', { name: /Bawa Pulang/ }).click();
  await expect(page).toHaveURL(/\/checkout\/review$/);
  await expect(page.getByText('Nomor meja diisi kasir')).toHaveCount(0);
});

test('otomatis: tanpa scan QR, nomor tetap diketik', async ({ page }) => {
  const orders = await start(page, { tableInput: 'auto' }, false);
  await page.getByRole('button', { name: /Makan di Tempat/ }).click();
  await page.getByLabel('Nomor meja').fill('A1');
  await page.getByRole('button', { name: 'Lanjut', exact: true }).click();
  await pay(page);
  await expect.poll(() => orders.length).toBe(1);
  expect(orders[0]).toMatchObject({ table_number: 'A1' });
});

test('cabang tanpa meja: nomor tidak ditanyakan', async ({ page }) => {
  await start(page, { tableInput: null }, false);
  await page.getByRole('button', { name: /Makan di Tempat/ }).click();
  await expect(page).toHaveURL(/\/checkout\/review$/);
  await expect(page.getByText('Nomor meja diisi kasir')).toHaveCount(0);
});

test('penuh: yang sudah diberi meja pelayan langsung memakai meja itu', async ({ page }) => {
  await page.route(`${API}/waitlist`, (route) => route.fulfill(ok(seated)));
  await mockApi(page, { tableInput: 'manual', dineInFull: true });
  await page.route(`${API}/waitlist`, (route) => route.fulfill(ok(seated)));
  const orders: Record<string, unknown>[] = [];
  await page.route(`${API}/orders`, (route) => {
    orders.push(route.request().postDataJSON());
    return route.fulfill({ status: 409, json: { code: 'ORDER_IN_PROGRESS', message: 'x' } });
  });
  await seedSession(page, [line]);
  await page.goto('/checkout/type');
  await expect(page.getByText('Meja A2 sudah disiapkan untukmu')).toBeVisible();
  await page.getByRole('button', { name: /Makan di Tempat/ }).click();
  await expect(page.getByText('Makan di Tempat, Meja A2')).toBeVisible();
  await pay(page);
  await expect.poll(() => orders.length).toBe(1);
  expect(orders[0]).toMatchObject({ table_number: 'A2' });
});

test('detail pesanan mengingatkan kalau nomor meja belum diisi', async ({ page }) => {
  await mockApi(page, { tableInput: 'manual', method: 'cashier' });
  await seedSession(page);
  const later = new Date(Date.now() + 600_000);
  await page.route(`${API}/orders/PSD-261123-0001`, (route) =>
    route.fulfill(ok({ code: 'PSD-261123-0001', order_type: 'dine_in', table_number: null, payment_method: 'cashier', status: 'pending_payment', status_label: 'Menunggu', total: 5000, items: [], qr_token: 'T', estimate_minutes: null, can_change_type: true, type_logs: [], payment: null, created_at: new Date(), expires_at: later })),
  );
  await page.goto('/orders/PSD-261123-0001');
  await expect(page.getByText('Sebutkan nomor mejamu ke kasir')).toBeVisible();
});

for (const tableInput of ['manual', null] as const)
  test(`ganti ke makan di tempat ${tableInput ? 'bisa sekalian isi nomor meja' : 'tidak menanyakan meja kalau cabang tidak punya'}`, async ({ page }) => {
    await mockApi(page, { tableInput, method: 'cashier' });
    await seedSession(page);
    const later = new Date(Date.now() + 600_000);
    let current: Record<string, unknown> = {
      code: 'PSD-261123-0001', order_type: 'takeaway', table_number: null, payment_method: 'cashier', status: 'pending_payment', status_label: 'Menunggu', total: 5000,
      items: [], qr_token: 'T', estimate_minutes: null, can_change_type: true, type_logs: [], payment: null, created_at: new Date(), expires_at: later,
    };
    const sent: Record<string, unknown>[] = [];
    await page.route(`${API}/orders/PSD-261123-0001`, (route) => route.fulfill(ok(current)));
    await page.route(`${API}/orders/PSD-261123-0001/type`, (route) => {
      const body = route.request().postDataJSON();
      sent.push(body);
      if (body.table_number === 'Z9') return route.fulfill({ status: 422, json: { code: 'TABLE_NUMBER_INVALID', message: 'Meja Z9 tidak ditemukan.' } });
      current = { ...current, order_type: body.order_type, table_number: body.table_number ?? null };
      return route.fulfill(ok(current));
    });
    await page.goto('/orders/PSD-261123-0001');
    await page.getByRole('button', { name: 'Ganti ke Makan di Tempat' }).click();
    const input = page.getByLabel('Nomor meja');
    if (!tableInput) {
      await expect(page.getByRole('button', { name: 'Ya, ganti' })).toBeVisible();
      return expect(input).toHaveCount(0);
    }

    // Nomor salah: panelnya tetap terbuka supaya bisa langsung dibetulkan.
    await input.fill('z 9');
    await page.getByRole('button', { name: 'Ya, ganti' }).click();
    await expect(page.getByText('Meja Z9 tidak ditemukan.')).toBeVisible();
    await expect(input).toHaveValue('Z9');
    await input.fill('a1');
    await input.press('Enter');
    await expect(page.getByText('Makan di Tempat, Meja A1')).toBeVisible();
    await expect(page.getByText('Meja Z9 tidak ditemukan.')).toHaveCount(0);

    // Ke bawa pulang tidak menanyakan meja.
    await page.getByRole('button', { name: 'Ganti ke Bawa Pulang' }).click();
    await expect(input).toHaveCount(0);
    await page.getByRole('button', { name: 'Ya, ganti' }).click();
    await expect(page.getByRole('button', { name: 'Ganti ke Makan di Tempat' })).toBeVisible();
    expect(sent.at(-1)).toEqual({ order_type: 'takeaway' });
  });
