import { expect, test, type Page } from '@playwright/test';
import { menus, mockApi, seedSession } from './mocks';

const IMAGE = 'https://cdn.test/promo.svg';
const promo = (id: number, title: string, menuId: number | null = null, image = IMAGE) => ({ id, title, image_url: image, menu_id: menuId });
const three = [promo(1, 'Paket Hemat', 1), promo(2, 'Es Teh Gratis'), promo(3, 'Menu Baru')];

const carousel = (page: Page) => page.getByRole('region', { name: 'Promo' });
const scrolled = (page: Page) => carousel(page).getByRole('list').evaluate((list) => list.scrollLeft);

async function open(page: Page, promos: object[]) {
  await page.clock.install();
  await page.route(IMAGE, (route) => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="480"><rect width="1200" height="480" fill="#c40"/></svg>' }));
  await mockApi(page, { promos });
  await seedSession(page);
  await page.goto('/');
  await expect(page.getByTestId('menu-card')).toHaveCount(menus.length);
}

/** Setelah ini waktu hanya maju lewat runFor. Tanpa dibekukan, banner bisa bergeser sekali lagi saat komputer sedang lambat. */
const freeze = async (page: Page) => page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);

test('promo: tampil di atas pencarian dan membuka menunya', async ({ page }) => {
  await open(page, three);
  const banner = await carousel(page).boundingBox();
  const search = await page.getByLabel('Cari menu').boundingBox();
  expect(banner!.y + banner!.height).toBeLessThanOrEqual(search!.y);
  await carousel(page).getByRole('link', { name: 'Paket Hemat' }).click();
  await expect(page).toHaveURL(/\/menu\/1$/);
});

test('promo: tanpa menu yang dijual di sini tidak bisa diketuk', async ({ page }) => {
  await open(page, [promo(1, 'Info Libur'), promo(2, 'Menu Cabang Lain', 99)]);
  await expect(carousel(page).getByRole('img', { name: 'Info Libur' })).toBeVisible();
  await expect(carousel(page).getByRole('img', { name: 'Menu Cabang Lain' })).toBeAttached();
  await expect(carousel(page).getByRole('link')).toHaveCount(0);
});

test('promo: kosong atau gagal dimuat tidak menyisakan apa pun', async ({ page }) => {
  await open(page, []);
  await expect(carousel(page)).toHaveCount(0);
  await page.route('**/api/v1/promos', (route) => route.fulfill({ status: 404, json: { message: 'Not Found' } }));
  await page.reload();
  await expect(page.getByTestId('menu-card')).toHaveCount(menus.length);
  await page.clock.runFor(3000);
  await expect(carousel(page)).toHaveCount(0);
  await expect(page.getByText('Tidak bisa terhubung')).toHaveCount(0);
});

test('promo: hilang saat mencari menu', async ({ page }) => {
  await open(page, three);
  await page.getByLabel('Cari menu').fill('soto');
  await expect(carousel(page)).toHaveCount(0);
  await page.getByLabel('Cari menu').fill('');
  await expect(carousel(page)).toBeVisible();
});

test('promo: judul menggantikan gambar yang gagal dimuat', async ({ page }) => {
  await page.route('https://cdn.test/hilang.svg', (route) => route.fulfill({ status: 404 }));
  await open(page, [promo(1, 'Paket Hemat', 1, 'https://cdn.test/hilang.svg')]);
  await expect(carousel(page).getByText('Paket Hemat')).toBeVisible();
  await expect(carousel(page).getByRole('link', { name: 'Paket Hemat' })).toBeVisible();
});

test.describe('di HP', () => {
  test.use({ viewport: { width: 390, height: 800 } });

  test('promo: bergeser sendiri, kembali ke awal, dan berhenti saat disentuh', async ({ page }) => {
    await open(page, three);
    await freeze(page);
    const slide = 390 - 32 + 12;
    await page.clock.runFor(5000);
    await expect.poll(() => scrolled(page)).toBeCloseTo(slide, -1);
    await expect(carousel(page).getByRole('button', { name: 'Promo 2' })).toHaveAttribute('aria-current', 'true');
    await page.clock.runFor(5000);
    await expect.poll(() => scrolled(page)).toBeCloseTo(slide * 2, -1);
    await page.clock.runFor(5000);
    await expect.poll(() => scrolled(page)).toBe(0);

    await carousel(page).getByRole('list').dispatchEvent('pointerover', { pointerType: 'touch' });
    await page.clock.runFor(15_000);
    expect(await scrolled(page)).toBe(0);
  });

  test('promo: titik membuka promonya', async ({ page }) => {
    await open(page, three);
    await carousel(page).getByRole('button', { name: 'Promo 3' }).click();
    await expect.poll(() => scrolled(page)).toBeCloseTo((390 - 32 + 12) * 2, -1);
    await expect(carousel(page).getByRole('img', { name: 'Menu Baru' })).toBeInViewport();
  });

  test('promo: diam bila perangkat meminta gerakan dikurangi', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, three);
    await freeze(page);
    await page.clock.runFor(11_000);
    expect(await scrolled(page)).toBe(0);
  });

  test('promo: satu promo tanpa titik, dan halaman tidak melebar', async ({ page }) => {
    await open(page, [promo(1, 'Paket Hemat', 1)]);
    await expect(carousel(page).getByRole('img', { name: 'Paket Hemat' })).toBeInViewport();
    await expect(carousel(page).getByRole('button')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
});
