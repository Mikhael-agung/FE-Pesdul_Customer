import { expect, test } from '@playwright/test';
import { coffee, mockApi, seedSession } from './mocks';

const open = async (page: import('@playwright/test').Page, options = {}) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await mockApi(page, { menus: [coffee], ...options });
  await seedSession(page);
  await page.goto('/menu/4');
  await expect(page.getByRole('heading', { level: 1, name: 'Kopi Susu' })).toBeVisible();
};
/** Geseran foto yang benar-benar tampil, entah dari animasi CSS atau dari gaya cadangan. */
const shift = (page: import('@playwright/test').Page) =>
  page.getByTestId('detail-photo').evaluate((element) => new DOMMatrix(getComputedStyle(element).transform).m42);
const scrollDown = (page: import('@playwright/test').Page) => page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));

test('detail: foto bergeser lebih lambat dan header muncul setelah digulir', async ({ page }) => {
  await open(page);
  const bar = page.getByTestId('detail-bar');
  const photo = page.getByTestId('detail-photo');
  await expect(page.locator('header')).toHaveCount(1);
  await expect(bar).toHaveCSS('opacity', '0');
  const blur = page.getByTestId('detail-blur');
  await expect(blur).toHaveCSS('opacity', '0');

  await scrollDown(page);
  await expect(blur).toHaveCSS('opacity', '1');
  await expect(bar).toHaveCSS('opacity', '1');
  await expect.poll(() => shift(page)).toBeGreaterThan(100);
  // Digerakkan posisi gulir oleh browser, bukan oleh JavaScript.
  expect(await photo.evaluate((element) => element.getAnimations()[0]?.timeline?.constructor.name)).toBe('ViewTimeline');
  // Separuh jalan berarti separuh geseran: mengikuti gulir, bukan diputar sekali jalan.
  const full = await shift(page);
  const height = await photo.evaluate((element) => element.clientHeight);
  await page.evaluate((y) => window.scrollTo(0, y), height / 2);
  await expect.poll(() => shift(page)).toBeLessThan(full * 0.7);
  await expect.poll(() => shift(page)).toBeGreaterThan(full * 0.3);

  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(bar).toHaveCSS('opacity', '0');
  await expect(blur).toHaveCSS('opacity', '0');
});

test('detail: pengurangan gerak mematikan paralaks, header tetap muncul', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await scrollDown(page);
  await expect(page.getByTestId('detail-bar')).toHaveCSS('opacity', '1');
  await expect.poll(() => shift(page)).toBe(0);
});

test('detail: browser tanpa animasi gulir tetap dapat paralaks', async ({ page }) => {
  await page.addInitScript(() => {
    const supports = CSS.supports.bind(CSS);
    CSS.supports = ((property: string, value?: string) => (property === 'animation-timeline' ? false : supports(property, value!))) as typeof CSS.supports;
  });
  await open(page);
  await scrollDown(page);
  await expect(page.getByTestId('detail-photo')).toHaveAttribute('style', /translate3d\(0px, [1-9]/);
  await expect(page.getByTestId('detail-blur')).toHaveAttribute('style', /opacity: 1/);
});

test('detail: cabang tutup tetap diberi tahu', async ({ page }) => {
  await open(page, { closed: true });
  await expect(page.getByTestId('closed-banner')).toContainText('besok jam 08.00');
});

test('detail: tidak layar putih di browser yang scrollTo-nya mengembalikan Promise', async ({ page }) => {
  // Chrome baru begitu. Effect yang meneruskan nilai itu membuat React mengiranya fungsi pembersih.
  await page.addInitScript(() => {
    const scrollTo = window.scrollTo.bind(window) as (...args: unknown[]) => void;
    window.scrollTo = ((...args: unknown[]) => {
      scrollTo(...args);
      return Promise.resolve();
    }) as unknown as typeof window.scrollTo;
  });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await open(page);
  await page.getByRole('button', { name: 'Kembali' }).click();
  await expect(page.getByRole('button', { name: 'Tambah Kopi Susu' })).toBeVisible();
  // Effect lama dibersihkan setelah halaman baru tergambar, jadi beri waktu sebelum menyimpulkan.
  await page.waitForTimeout(500);
  expect(errors).toEqual([]);
  await expect(page.getByRole('button', { name: 'Tambah Kopi Susu' })).toBeVisible();
});
