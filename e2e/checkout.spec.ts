import { expect, test, type Page } from '@playwright/test';
import { mockApi, seedSession } from './mocks';

const large = { id: 12, name: 'Large', price: 5000 };
const boba = { id: 21, name: 'Boba', price: 4000 };
const line = (key: string, addons: object[] = []) => ({
  key, menu_id: 4, name: 'Kopi Susu', price: 18000, image_url: '', qty: 1, spice_level: null, note: '', addons,
});
const failure = (status: number, code: string, message: string, errors?: object) => ({ status, json: { message, code, errors } });

async function openReview(page: Page, cart: object[], orderError?: ReturnType<typeof failure>) {
  await mockApi(page, { orderError });
  await seedSession(page, cart);
  await page.goto('/checkout/type');
  await page.getByRole('button', { name: /Bawa Pulang/ }).click();
}
const pay = (page: Page) => page.getByRole('button', { name: /^Bayar Rp/ });
const items = (page: Page) => page.getByTestId('review-item');

test('checkout mengirim addon_ids', async ({ page }) => {
  await openReview(page, [line('4:0:12,21', [large, boba])]);
  await expect(items(page)).toContainText('Large, Boba');
  await expect(pay(page)).toHaveText('Bayar Rp 27.000');

  const request = page.waitForRequest((r) => r.method() === 'POST' && r.url().endsWith('/orders'));
  await pay(page).click();
  expect((await request).postDataJSON().items[0].addon_ids).toEqual([12, 21]);
});

for (const [code, status, field, message, index] of [
  ['STOCK_INSUFFICIENT', 409, 'items.1.qty', 'Stok Kopi Susu tersisa 1.', 1],
  ['VALIDATION_ERROR', 422, 'items.0.addon_ids', 'Topping Minuman maksimal 2 pilihan.', 0],
] as const) {
  test(`${code} menunjuk item yang bermasalah`, async ({ page }) => {
    await openReview(page, [line('4:0:21', [boba]), line('4:0')], failure(status, code, 'Pesanan ditolak.', { [field]: [message] }));
    await pay(page).click();

    await expect(items(page).nth(index)).toContainText(message);
    await expect(items(page).nth(1 - index)).not.toContainText(message);
    await expect(page.getByRole('link', { name: 'Periksa keranjang' })).toBeVisible();
  });
}

for (const [code, message] of [
  ['ORDER_IN_PROGRESS', 'Pesanan lain sedang diproses. Coba lagi sebentar.'],
  ['ORDER_EXPIRED', 'Pesanan tertutup sebelum tagihan selesai dibuat. Coba lagi.'],
]) {
  test(`${code} bisa dicoba lagi tanpa kehilangan keranjang`, async ({ page }) => {
    await openReview(page, [line('4:0')], failure(409, code, 'Pesan dari server.'));
    await pay(page).click();

    await expect(page.getByText(message)).toBeVisible();
    await expect(pay(page)).toBeEnabled();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('pesduls_cart') ?? '[]').length);
    expect(saved).toBe(1);
  });
}
