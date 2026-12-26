import { expect, test } from '@playwright/test';
import { mockApi, seedSession } from './mocks';

const line = { key: '4:0', menu_id: 4, name: 'Kopi Susu', price: 18000, image_url: '', qty: 1, spice_level: null, note: '', addons: [] };

test('cabang tutup: diberi tahu kapan buka, tidak bisa memesan', async ({ page }) => {
  await mockApi(page, { closed: true });
  await seedSession(page, [line]);
  await page.goto('/');
  await expect(page.getByTestId('closed-banner')).toHaveText(/Buka lagi besok jam 08\.00/);

  await page.goto('/checkout/type');
  await page.getByRole('button', { name: /Bawa Pulang/ }).click();
  await expect(page.getByRole('button', { name: 'Cabang sedang tutup' })).toBeDisabled();
});

test('ditutup selagi di halaman bayar: pesan dari server, tombol ikut terkunci', async ({ page }) => {
  await mockApi(page, { orderError: { status: 409, json: { message: 'Cabang sedang tidak menerima pesanan.', code: 'BRANCH_CLOSED' } } });
  await seedSession(page, [line]);
  await page.goto('/checkout/type');
  await page.getByRole('button', { name: /Bawa Pulang/ }).click();
  await page.route('**/api/v1/settings/public', (route) => route.fulfill({ status: 200, json: { data: { dine_in_full: false, table_input: null, ordering: { open: false, reason: 'manual', reopens: null } } } }));
  await page.getByRole('button', { name: /^Bayar Rp/ }).click();

  await expect(page.getByRole('button', { name: 'Cabang sedang tutup' })).toBeDisabled();
  await expect(page.getByTestId('closed-banner')).toHaveText('scheduleCabang sedang tidak menerima pesanan.');
});
