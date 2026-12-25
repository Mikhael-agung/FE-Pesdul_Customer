import { expect, test } from '@playwright/test';
import { mockApi, ok, seedSession } from './mocks';

const API = '**/api/v1';

test('tagihan QRIS gagal: diminta pesan lagi, tanpa buat ulang tagihan', async ({ page }) => {
  await mockApi(page);
  await seedSession(page);
  const order = {
    code: 'PSD-261123-0001', order_type: 'takeaway', payment_method: 'qris', status: 'expired', total: 55000,
    table_number: null, qr_token: null, estimate_minutes: null, can_change_type: false, type_logs: [], items: [],
    payment: { status: 'failed', gross_amount: 55000, qr_string: null, qr_url: null, expires_at: new Date().toISOString() },
    created_at: new Date().toISOString(), expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
  };
  await page.route(`${API}/orders/PSD-261123-0001`, (route) => route.fulfill(ok(order)));

  await page.goto('/orders/PSD-261123-0001/pay');
  await expect(page.getByRole('heading', { name: 'Tagihan gagal' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Buat ulang tagihan' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Kembali ke menu' })).toBeVisible();

  await page.goto('/orders/PSD-261123-0001');
  await expect(page.getByTestId('expired-banner')).toContainText('Pembayaran tidak bisa diproses');

  // Lewat batas bayar: tetap dijelaskan sebagai waktu habis.
  order.expires_at = new Date(Date.now() - 1000).toISOString();
  await page.goto('/orders/PSD-261123-0001/pay');
  await expect(page.getByRole('heading', { name: 'Pesanan kedaluwarsa' })).toBeVisible();
});
