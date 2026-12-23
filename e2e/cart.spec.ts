import { expect, test, type Page } from '@playwright/test';
import { mockApi, seedSession, type SentItem } from './mocks';

const boba = { id: 21, name: 'Boba', price: 4000 };
const line = (key: string, qty: number, addons: object[] = []) => ({
  key, menu_id: 4, name: 'Kopi Susu', price: 18000, image_url: '', qty, spice_level: null, note: '', addons,
});
const check = (qty: number, extra: object = {}) => ({
  menu_id: 4, unit_price: 18000, qty, available: true, stock_remaining: 20, subtotal: 18000 * qty, unavailable_addon_ids: [], ...extra,
});
const reply = (items: object[], valid = false, total = 0) => ({ status: 200, json: { data: { valid, total, items } } });

const rows = (page: Page) => page.getByTestId('cart-item');
const checkout = (page: Page) => page.getByRole('button', { name: 'Lanjut ke Checkout' });

async function openCart(page: Page, cart: object[], validate: (items: SentItem[]) => ReturnType<typeof reply> | Promise<ReturnType<typeof reply>>) {
  await mockApi(page, { validate });
  await seedSession(page, cart);
  await page.goto('/cart');
}

test('add-on habis hanya ditunjuk di barisnya', async ({ page }) => {
  await openCart(page, [line('4:0:21', 1, [boba]), line('4:0', 1)], () =>
    reply([check(1, { available: false, subtotal: 22000, unavailable_addon_ids: [21] }), check(1)]));

  await expect(rows(page).nth(0)).toContainText('Boba sedang habis. Hapus item ini lalu pilih ulang.');
  await expect(rows(page).nth(0)).toContainText('Rp 22.000');
  await expect(rows(page).nth(1)).not.toContainText('habis');
  await expect(checkout(page)).toBeDisabled();
});

test('stok bersama dua baris menu sama', async ({ page }) => {
  await openCart(page, [line('4:0:21', 2, [boba]), line('4:0', 3)], () =>
    reply([check(2, { available: false, stock_remaining: 3, subtotal: 44000 }), check(3, { available: false, stock_remaining: 3 })]));

  for (const index of [0, 1]) await expect(rows(page).nth(index)).toContainText('Stok tersisa 3. Kurangi jumlah.');
});

test('stok nol', async ({ page }) => {
  await openCart(page, [line('4:0', 1)], () => reply([check(1, { available: false, stock_remaining: 0 })]));
  await expect(rows(page)).toContainText('Menu ini sudah habis. Hapus dari keranjang.');
});

test('menu dimatikan padahal stok cukup', async ({ page }) => {
  await openCart(page, [line('4:0', 1)], () => reply([check(1, { available: false })]));
  await expect(rows(page)).toContainText('Menu ini sedang tidak tersedia.');
});

test('harga berubah dihitung dengan add-on', async ({ page }) => {
  await openCart(page, [line('4:0:21', 2, [boba])], () => reply([check(2, { subtotal: 46000 })], true, 46000));
  await expect(rows(page)).toContainText('Harga berubah menjadi Rp 23.000 per porsi.');
  await expect(checkout(page)).toBeEnabled();
});

test('422 per item', async ({ page }) => {
  await openCart(page, [line('4:0', 1), line('4:0:21', 1, [boba])], () => ({
    status: 422,
    json: { message: 'Data tidak valid.', code: 'VALIDATION_ERROR', errors: { 'items.1.addon_ids': ['Pilihan tambahan tidak tersedia untuk menu ini.'] } },
  }) as never);

  await expect(rows(page).nth(1)).toContainText('Pilihan tambahan tidak tersedia untuk menu ini.');
  await expect(rows(page).nth(0)).not.toContainText('Pilihan tambahan');
  await expect(checkout(page)).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Coba Lagi' })).toHaveCount(0);
});

test('hasil validasi lama diabaikan', async ({ page }) => {
  let releaseOld = () => {};
  const oldHeld = new Promise<void>((resolve) => { releaseOld = resolve; });
  let calls = 0;
  await openCart(page, [line('4:0', 1)], async (items) => {
    calls++;
    const qty = items[0].qty;
    if (qty === 1) await oldHeld;
    return reply([check(qty)], true, 1000 * qty);
  });

  await expect.poll(() => calls).toBe(1);
  await page.getByRole('button', { name: 'Tambah', exact: true }).click();
  await expect(page.getByTestId('total')).toHaveText('Rp 2.000');
  const oldResponse = page.waitForResponse('**/cart/validate');
  releaseOld();
  await oldResponse;
  await expect(page.getByTestId('total')).toHaveText('Rp 2.000');
});

test('hasil lama tidak dipakai selama isi baru belum diperiksa', async ({ page }) => {
  await openCart(page, [line('4:0', 1)], async (items) => {
    if (items[0].qty > 1) await new Promise(() => {});
    return reply([check(1)], true, 18000);
  });

  await expect(checkout(page)).toBeEnabled();
  await page.getByRole('button', { name: 'Tambah', exact: true }).click();
  await expect(page.getByTestId('total')).toHaveText('Rp 36.000');
  await expect(page.getByRole('button', { name: 'Memeriksa stok...' })).toBeDisabled();
});

test('BE lama tanpa subtotal tidak dianggap harga berubah', async ({ page }) => {
  await openCart(page, [line('4:0:21', 2, [boba])], () => reply([check(2, { subtotal: undefined })], true, 44000));
  await expect(checkout(page)).toBeEnabled();
  await expect(rows(page)).not.toContainText('Harga berubah');
});
