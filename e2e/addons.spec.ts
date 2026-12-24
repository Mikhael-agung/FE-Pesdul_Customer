import { expect, test, type Page } from '@playwright/test';
import { isSelectionComplete, pickAddons, toggleAddon } from '../src/lib/addons';
import { coffee, menus, mockApi, seedSession, type SentItem } from './mocks';

const option = (page: Page, name: string) => page.locator('[role=radio], [role=checkbox]').filter({ hasText: name });

async function openSheet(page: Page) {
  await page.getByRole('button', { name: 'Tambah Kopi Susu' }).click();
  return page.getByRole('dialog');
}

test('sheet: grup wajib menahan tombol', async ({ page }) => {
  await mockApi(page, { menus: [coffee] });
  await seedSession(page);
  await page.goto('/');
  const sheet = await openSheet(page);
  const confirm = sheet.getByRole('button', { name: /^Tambah/ });

  await expect(confirm).toBeDisabled();
  await option(page, 'Regular').click();
  await option(page, 'Large').click();
  await expect(option(page, 'Regular')).toHaveAttribute('aria-checked', 'false');
  await expect(option(page, 'Large')).toHaveAttribute('aria-checked', 'true');
  await expect(confirm).toBeEnabled();
});

test('sheet: batas maksimal', async ({ page }) => {
  await mockApi(page, { menus: [coffee] });
  await seedSession(page);
  await page.goto('/');
  await openSheet(page);

  await expect(option(page, 'Pudding')).toBeDisabled();
  await expect(option(page, 'Pudding')).toContainText('Habis');
  await option(page, 'Boba').click();
  await option(page, 'Jelly').click();
  await expect(option(page, 'Cheese Foam')).toBeDisabled();
  await option(page, 'Boba').click();
  await expect(option(page, 'Cheese Foam')).toBeEnabled();
});

test('sheet: level pedas dan add-on sekaligus', async ({ page }) => {
  await mockApi(page, { menus: [{ ...coffee, has_spice_level: true, spice_levels: [1, 2] }] });
  await seedSession(page);
  await page.goto('/');
  const sheet = await openSheet(page);
  const confirm = sheet.getByRole('button', { name: /^Tambah/ });

  await option(page, 'Large').click();
  await expect(confirm).toBeDisabled();
  await sheet.getByRole('button', { name: 'Level 2' }).click();
  await confirm.click();
  await page.goto('/cart');
  await expect(page.getByTestId('cart-item')).toContainText('Pedas level 2');
  await expect(page.getByTestId('cart-item')).toContainText('Large');
});

test('detail: harga termasuk add-on', async ({ page }) => {
  await mockApi(page, { menus: [coffee] });
  await seedSession(page);
  await page.goto('/menu/4');
  const add = page.getByRole('button', { name: /Tambah ke Pesanan/ });

  await expect(add).toBeDisabled();
  await option(page, 'Large').click();
  await option(page, 'Boba').click();
  await page.getByRole('button', { name: 'Tambah jumlah' }).click();
  await expect(page.getByTestId('detail-total')).toHaveText('Rp 54.000');
  await expect(add).toBeEnabled();
});

test('baris terpisah per pilihan add-on', async ({ page }) => {
  let sent: SentItem[] = [];
  await mockApi(page, {
    menus: [coffee],
    validate: (items) => {
      sent = items;
      return { status: 200, json: { data: { valid: true, total: 0, items: [] } } };
    },
  });
  await seedSession(page);
  await page.goto('/');
  for (const names of [['Large', 'Boba'], ['Boba', 'Large'], ['Regular']]) {
    const sheet = await openSheet(page);
    for (const name of names) await option(page, name).click();
    await sheet.getByRole('button', { name: /^Tambah/ }).click();
    await expect(sheet).toBeHidden();
  }
  await page.goto('/cart');

  await expect(page.getByTestId('cart-item')).toHaveCount(2);
  await expect(page.getByTestId('qty')).toHaveText(['2', '1']);
  await expect.poll(() => sent.map((item) => item.addon_ids)).toEqual([[12, 21], [11]]);
});

test('keranjang lama tanpa addons tetap terbaca', async ({ page }) => {
  let sent: SentItem[] = [];
  await mockApi(page, {
    menus,
    validate: (items) => {
      sent = items;
      return { status: 200, json: { data: { valid: true, total: 5000, items: [] } } };
    },
  });
  await seedSession(page, [{ key: '2:0', menu_id: 2, name: 'Es Teh', price: 5000, image_url: '', qty: 1, spice_level: null, note: '' }]);
  await page.goto('/cart');

  await expect(page.getByTestId('cart-item')).toContainText('Es Teh');
  await expect.poll(() => sent.map((item) => item.addon_ids)).toEqual([[]]);
});

test('pilihan yang jadi habis gugur', () => {
  const [size, topping] = coffee.addon_groups;
  const soldOut = [{ ...size, addons: size.addons.map((addon) => (addon.id === 12 ? { ...addon, is_available: false } : addon)) }, topping];

  expect(pickAddons([size, topping], [12])).toEqual([{ id: 12, name: 'Large', price: 5000 }]);
  expect(pickAddons(soldOut, [12])).toEqual([]);
  expect(isSelectionComplete(soldOut, [12])).toBe(false);
});

test('add-on yang tersedia lagi tidak membuat pilihan melebihi batas', () => {
  const topping = coffee.addon_groups[1];
  const withoutBoba = { ...topping, addons: topping.addons.map((addon) => (addon.id === 21 ? { ...addon, is_available: false } : addon)) };

  // Boba dan Jelly dipilih, Boba habis, Cheese Foam dipilih, lalu Boba tersedia lagi.
  const selected = toggleAddon(withoutBoba, [21, 22], 23);
  expect(pickAddons([topping], selected).map((addon) => addon.id)).toEqual([22, 23]);
});

for (const [min, max, text] of [[2, 3, 'Pilih 2–3'], [2, 2, 'Pilih 2'], [1, 3, 'Pilih 1–3'], [0, 2, 'Maks. 2']] as const) {
  test(`jumlah pilihan ${min} sampai ${max} tertulis "${text}"`, async ({ page }) => {
    await mockApi(page, { menus: [{ ...coffee, addon_groups: [{ ...coffee.addon_groups[1], min_select: min, max_select: max }] }] });
    await seedSession(page);
    await page.goto('/menu/4');
    await expect(page.getByText(text, { exact: true })).toBeVisible();
  });
}
