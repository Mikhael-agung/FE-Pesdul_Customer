import { expect, test, type Page } from '@playwright/test';
import { defaultCompany, mockApi, mockBranches, ok, seedSession } from './mocks';

const API = '**/api/v1';
const LOGO = 'https://cdn.test/logo.svg';
const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="120"><rect width="400" height="120" fill="#4e2e2a"/></svg>';
const company = (extra: object = {}) => ({ name: 'BiOCOPIS', slug: 'biocopis', logo_url: LOGO, primary_color: '#4e2e2a', ...extra });

/** Pasang sebelum mock lain: rute yang didaftarkan belakangan menang. */
async function mockCompany(page: Page, reply: object = ok(company())) {
  await page.route(`${API}/**`, (route) => route.abort());
  // goto menunggu semua berkas, jadi skrip dari internet bisa membuat splash keburu selesai.
  await page.route(/google/, (route) => route.abort());
  await page.route(LOGO, (route) => route.fulfill({ contentType: 'image/svg+xml', body: svg }));
  await page.route(`${API}/companies/biocopis`, (route) => route.fulfill(reply));
  await mockBranches(page);
  await mockBranches(page, 'biocopis');
  await page.route(`${API}/companies/biocopis/tables/TOKEN`, (route) =>
    route.fulfill(ok({ company: company(), branch: { code: '01', name: 'Pusat', address: null }, order_type: 'dine_in', table: { number: 'A1' } })),
  );
}
const buttonColors = (page: Page) => page.getByRole('button', { name: 'Masuk Sekarang' }).evaluate((element) => [getComputedStyle(element).backgroundColor, getComputedStyle(element).color]);

test('scan QR → splash, halaman login, judul tab, dan warna memakai merek usaha', async ({ page }) => {
  await mockCompany(page);
  await page.goto('/biocopis?t=TOKEN');
  const splash = page.getByTestId('splash');
  await expect(splash.locator('img')).toHaveAttribute('src', LOGO);
  await expect(page).toHaveTitle('BiOCOPIS');
  await expect(splash).toHaveCount(0);

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'BiOCOPIS' })).toBeVisible();
  await expect(page.getByText("PESDUL'S")).toHaveCount(0);
  expect(await buttonColors(page)).toEqual(['rgb(78, 46, 42)', 'rgb(255, 255, 255)']);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#4e2e2a');

  // Muat ulang tetap di usaha yang sama, tanpa splash lagi.
  await page.reload();
  await expect(page.getByRole('heading', { name: 'BiOCOPIS' })).toBeVisible();
  await expect(splash).toHaveCount(0);
});

test('header aplikasi memakai logo usaha setelah login', async ({ page }) => {
  await mockCompany(page);
  await mockApi(page);
  await seedSession(page);
  await page.goto('/biocopis');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('link', { name: 'BiOCOPIS' }).locator('img')).toHaveAttribute('src', LOGO);
  // Logo memanjang sudah berisi nama usaha.
  await expect(page.getByRole('link', { name: 'BiOCOPIS' }).locator('span')).toHaveCount(0);
});

test('usaha tanpa logo dan berwarna terang: nama tampil, teks tombol tetap terbaca', async ({ page }) => {
  await mockCompany(page, ok(company({ logo_url: null, primary_color: '#ffd400' })));
  await page.goto('/biocopis');
  await expect(page.getByTestId('splash')).toContainText('BiOCOPIS');
  await expect(page.getByTestId('splash')).toHaveCount(0);
  expect(await buttonColors(page)).toEqual(['rgb(255, 212, 0)', 'rgb(18, 28, 42)']);
});

test('logo gagal dimuat → nama usaha, bukan gambar rusak', async ({ page }) => {
  await mockCompany(page);
  await page.route(LOGO, (route) => route.fulfill({ status: 404 }));
  await page.goto('/biocopis');
  await expect(page.getByTestId('splash')).toContainText('BiOCOPIS');
  await expect(page.getByTestId('splash').locator('img')).toHaveCount(0);
});

test('alamat usaha tidak dikenal → merek usaha bawaan, sama dengan menu yang dibuka', async ({ page }) => {
  await mockCompany(page, { status: 404, json: { message: 'Perusahaan tidak ditemukan.', code: 'COMPANY_NOT_FOUND' } });
  await page.goto('/biocopis');
  await expect(page.getByTestId('splash')).toContainText(defaultCompany.name);
  await expect(page.getByRole('heading', { name: defaultCompany.name })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem('pesduls_company'))).toBeNull();
});

test('server tidak menjawab → splash tetap selesai', async ({ page }) => {
  await mockCompany(page);
  await page.route(`${API}/companies/biocopis`, () => {});
  await page.goto('/biocopis');
  await expect(page.getByTestId('splash')).toBeVisible();
  await expect(page.getByTestId('splash').locator('img')).toHaveCount(0);
  await expect(page.getByTestId('splash')).toHaveCount(0, { timeout: 5000 });
  await expect(page.getByRole('button', { name: 'Masuk Sekarang' })).toBeVisible();
});

test('tanpa QR → header, judul tab, dan warna memakai merek terbaru usaha bawaan', async ({ page }) => {
  await mockCompany(page);
  await mockApi(page);
  await page.route(`${API}/companies/pesdul`, (route) => route.fulfill(ok({ ...defaultCompany, logo_url: LOGO })));
  await page.goto('/login');
  await expect(page.getByTestId('splash').locator('img')).toHaveAttribute('src', LOGO);

  await seedSession(page);
  await page.goto('/');
  await expect(page.getByRole('link', { name: defaultCompany.name }).locator('img')).toHaveAttribute('src', LOGO);
  await expect(page).toHaveTitle(defaultCompany.name);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#533623');
  await expect(page.getByText("PESDUL'S")).toHaveCount(0);
});

test('tanpa QR dan server mati → tampilan bawaan; scan yang pernah dibuka tetap langsung tampil', async ({ page, context }) => {
  await mockCompany(page);
  await page.goto('/biocopis');
  await expect(page.getByTestId('splash').locator('img')).toHaveAttribute('src', LOGO);

  const plain = await context.newPage();
  await plain.route(`${API}/**`, (route) => route.abort());
  await plain.goto('/login');
  await expect(plain.getByTestId('splash').getByAltText("PESDUL'S")).toBeVisible();
  await expect(plain).toHaveTitle("PESDUL'S");

  await plain.route(LOGO, (route) => route.fulfill({ contentType: 'image/svg+xml', body: svg }));
  await plain.goto('/biocopis');
  await expect(plain.getByTestId('splash').locator('img')).toHaveAttribute('src', LOGO);
});

test('logo tegak dipotong jadi kotak bersudut bulat, logo memanjang tetap utuh', async ({ page }) => {
  await mockCompany(page);
  const tall = '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="763"><rect width="512" height="763" fill="#371f13"/></svg>';
  await page.route(LOGO, (route) => route.fulfill({ contentType: 'image/svg+xml', body: tall }));
  await page.goto('/biocopis');
  await expect(page.getByTestId('splash')).toHaveCount(0);
  const logo = page.locator(`img[src="${LOGO}"]`);
  const look = () => logo.evaluate((element) => ({ ratio: element.clientWidth / element.clientHeight, fit: getComputedStyle(element).objectFit, radius: parseFloat(getComputedStyle(element).borderRadius) }));
  await expect(logo).toBeVisible();
  const square = await look();
  expect(square).toMatchObject({ ratio: 1, fit: 'cover' });
  expect(square.radius).toBeGreaterThan(0);

  await page.route(LOGO, (route) => route.fulfill({ contentType: 'image/svg+xml', body: svg }));
  await page.reload();
  await expect(logo).toBeVisible();
  const wide = await look();
  expect(wide.fit).toBe('contain');
  expect(wide.ratio).toBeGreaterThan(2);
});

test('slogan di halaman login mengikuti usaha, kosong berarti slogan bawaan', async ({ page }) => {
  await mockCompany(page, ok(company({ tagline: 'Kopi enak, harga pas' })));
  await page.goto('/biocopis');
  await expect(page.getByText('Kopi enak, harga pas')).toBeVisible();
  await expect(page.getByText('Pesan Dulu Bebas Antre')).toHaveCount(0);

  await page.route(`${API}/companies/biocopis`, (route) => route.fulfill(ok(company({ tagline: null }))));
  await page.reload();
  await expect(page.getByText('Pesan Dulu Bebas Antre')).toBeVisible();
});
