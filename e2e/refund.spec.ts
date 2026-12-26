import { expect, test, type Page } from '@playwright/test';
import { mockApi, ok, seedSession } from './mocks';

const CODE = 'PSD-261123-0001';

async function openOrder(page: Page, extra: object) {
  await mockApi(page);
  await page.route(`**/api/v1/orders/${CODE}`, (route) => route.fulfill(ok({
    code: CODE, order_type: 'takeaway', payment_method: 'qris', status: 'cooking', status_label: 'Dimasak', total: 55000, refunded_total: 0,
    items: [{ menu_id: 1, name: 'Nasi Goreng', qty: 2, unit_price: 25000, spice_level: null, note: null }, { menu_id: 2, name: 'Es Teh', qty: 1, unit_price: 5000, spice_level: null, note: null }],
    qr_token: null, estimate_minutes: null, can_change_type: false, type_logs: [], payment: null,
    created_at: new Date().toISOString(), expires_at: new Date(Date.now() - 60_000).toISOString(), ...extra,
  })));
  await seedSession(page);
  await page.goto(`/orders/${CODE}`);
  await expect(page.getByRole('heading', { name: CODE })).toBeVisible();
}

test('direfund semua: jumlahnya jelas, progresnya hilang, struknya tetap ada', async ({ page }) => {
  await openOrder(page, { status: 'refunded', status_label: 'Direfund', refunded_total: 55000 });
  const notice = page.getByTestId('refund-banner');
  await expect(notice).toContainText('Pesanan direfund');
  await expect(notice).toContainText('Rp 55.000');
  await expect(notice).toContainText('hubungi kasir');
  await expect(page.getByLabel('Progres pesanan')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Lihat Struk' })).toBeVisible();
});

test('direfund sebagian: pesanannya tetap berjalan', async ({ page }) => {
  await openOrder(page, { refunded_total: 25000 });
  const notice = page.getByTestId('refund-banner');
  await expect(notice).toContainText('Sebagian pesanan direfund');
  await expect(notice).toContainText('Rp 25.000');
  await expect(page.getByLabel('Progres pesanan')).toBeVisible();
  await expect(page.getByText('Pesanan sedang dimasak')).toBeVisible();
});

test('tanpa refund, tidak ada pemberitahuan refund', async ({ page }) => {
  await openOrder(page, {});
  await expect(page.getByLabel('Progres pesanan')).toBeVisible();
  await expect(page.getByTestId('refund-banner')).toHaveCount(0);
});

test('pesanan direfund tampil di daftar pesanan dan tidak lagi ditanyakan terus', async ({ page }) => {
  await page.clock.install();
  let asked = 0;
  await openOrder(page, { status: 'refunded', status_label: 'Direfund', refunded_total: 55000 });
  await page.route(`**/api/v1/orders/${CODE}`, (route) => {
    asked++;
    return route.abort();
  });
  await page.clock.fastForward(60_000);
  expect(asked).toBe(0);
});
