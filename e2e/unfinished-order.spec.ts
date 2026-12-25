import { expect, test } from '@playwright/test';
import { mockApi, ok, seedSession } from './mocks';

const API = '**/api/v1';
const code = 'PSD-261123-0001';
const line = { key: '4:0', menu_id: 4, name: 'Kopi Susu', price: 18000, image_url: '', qty: 1, spice_level: null, note: '', addons: [] };
const order = (status: string) => ({
  code, order_type: 'takeaway', payment_method: 'qris', status, total: 55000, table_number: null, qr_token: null,
  estimate_minutes: null, can_change_type: false, type_logs: [], items: [],
  payment: { status: status === 'pending_payment' ? 'pending' : 'failed', gross_amount: 55000, qr_string: '000201QRIS', qr_url: null, expires_at: new Date(Date.now() + 10 * 60_000).toISOString() },
  created_at: new Date().toISOString(), expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
});

test('masih ada pesanan belum dibayar: diingatkan, bisa dilanjutkan atau dibatalkan', async ({ page }) => {
  await mockApi(page, { orderError: { status: 409, json: { message: `Pesanan ${code} belum dibayar. Selesaikan atau batalkan dulu.`, code: 'UNFINISHED_ORDER', errors: { order_code: [code] } } } });
  await seedSession(page, [line]);
  let cancelled = 0;
  await page.route(`${API}/orders/${code}/cancel`, (route) => {
    cancelled++;
    return route.fulfill(ok(order('cancelled')));
  });
  await page.goto('/checkout/type');
  await page.getByRole('button', { name: /Bawa Pulang/ }).click();
  await page.getByRole('button', { name: /^Bayar Rp/ }).click();

  const reminder = page.getByTestId('unfinished-order');
  await expect(reminder).toContainText('belum dibayar');
  await expect(reminder.getByRole('link', { name: 'Selesaikan pembayaran' })).toHaveAttribute('href', new RegExp(`/orders/${code}/pay$`));

  // Menolak konfirmasi tidak membatalkan apa pun.
  page.once('dialog', (dialog) => dialog.dismiss());
  await reminder.getByRole('button', { name: 'Batalkan pesanan itu' }).click();
  await expect(reminder).toBeVisible();
  expect(cancelled).toBe(0);

  page.once('dialog', (dialog) => dialog.accept());
  await reminder.getByRole('button', { name: 'Batalkan pesanan itu' }).click();
  await expect(reminder).toHaveCount(0);
  expect(cancelled).toBe(1);
  await expect(page.getByRole('button', { name: /^Bayar Rp/ })).toBeEnabled();
});

for (const path of [`/orders/${code}`, `/orders/${code}/pay`]) {
  test(`batalkan dari ${path}`, async ({ page }) => {
    await mockApi(page);
    await seedSession(page);
    let status = 'pending_payment';
    await page.route(`${API}/orders/${code}`, (route) => route.fulfill(ok(order(status))));
    await page.route(`${API}/orders/${code}/payment/status`, (route) => route.fulfill(ok({ order_status: status, payment: order(status).payment })));
    await page.route(`${API}/orders/${code}/cancel`, (route) => {
      status = 'cancelled';
      return route.fulfill(ok(order(status)));
    });
    await page.goto(path);

    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Batalkan pesanan' }).click();

    await expect(page.getByText('Pesanan dibatalkan').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Batalkan pesanan' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Lanjut bayar' })).toHaveCount(0);
  });
}
