import { expect, test, type Page } from '@playwright/test';
import { menus, mockApi, ok, seedSession } from './mocks';

const API = '**/api/v1';
const unauthenticated = { status: 401, json: { code: 'UNAUTHENTICATED', message: 'Belum login atau token tidak valid.' } };
const token = (page: Page) => page.evaluate(() => localStorage.getItem('pesduls_token'));

/** Request dengan token lama dijawab 401 setelah pelanggan login lagi, misalnya di tab lain. */
for (const path of ['menus', 'auth/me']) {
  test(`401 dari sesi lama di /${path} tidak mengeluarkan sesi baru`, async ({ page }) => {
    await mockApi(page);
    await seedSession(page);
    let answerOldRequest = () => {};
    const newLoginDone = new Promise<void>((resolve) => { answerOldRequest = resolve; });
    await page.route(`${API}/${path}**`, async (route) => {
      if (route.request().headers().authorization !== 'Bearer t') return route.fulfill(ok(path === 'menus' ? menus : { id: 1, name: 'Agung', identifier: 'a@a.com' }));
      await newLoginDone;
      return route.fulfill(unauthenticated);
    });

    const oldRequest = page.waitForRequest((request) => request.url().includes(`/api/v1/${path}`));
    const oldAnswer = page.waitForResponse((response) => response.url().includes(`/api/v1/${path}`) && response.status() === 401);
    await page.goto('/');
    await oldRequest;
    await page.evaluate(() => localStorage.setItem('pesduls_token', 'baru'));
    answerOldRequest();
    await oldAnswer;
    await page.waitForTimeout(300);

    expect(await token(page)).toBe('baru');
  });
}

test('401 untuk sesi yang sedang dipakai tetap mengeluarkan pelanggan', async ({ page }) => {
  await mockApi(page);
  await seedSession(page);
  await page.route(`${API}/menus**`, (route) => route.fulfill(unauthenticated));

  await page.goto('/');

  await expect(page).toHaveURL(/\/login$/);
});

test('halaman menu tidak menjanjikan jam buka atau waktu siap yang tidak diketahui', async ({ page }) => {
  await mockApi(page);
  await seedSession(page);

  await page.goto('/');

  await expect(page.getByTestId('menu-card')).toHaveCount(3);
  await expect(page.getByText(/Pre-Order|Estimasi siap/)).toHaveCount(0);
});

test('kode pesanan di alamat tidak bisa membelokkan request ke rute API lain', async ({ page }) => {
  await mockApi(page);
  await seedSession(page);
  await page.route(/\/orders\/\.\./, (route) => route.fulfill({ status: 404, json: { code: 'NOT_FOUND', message: 'x' } }));
  const requested: string[] = [];
  page.on('request', (request) => requested.push(new URL(request.url()).pathname));
  await page.goto('/');
  await expect(page.getByTestId('menu-card')).toHaveCount(3);
  requested.length = 0;

  const orderRequest = page.waitForRequest((request) => request.url().includes('/orders/..'));
  await page.goto('/orders/..%2Fwaitlist');
  await orderRequest;

  expect(requested.filter((path) => path.endsWith('/v1/waitlist'))).toEqual([]);
});

test('keluar di satu tab → tab lain ikut keluar', async ({ page, context }) => {
  await mockApi(page);
  await seedSession(page);
  await page.route('**/api/v1/auth/logout', (route) => route.fulfill({ status: 204 }));
  await page.goto('/me');
  const second = await context.newPage();
  await mockApi(second);
  await seedSession(second);
  await second.goto('/me');
  await expect(second.getByRole('button', { name: 'Keluar' })).toBeVisible();

  await page.getByRole('button', { name: 'Keluar' }).click();

  await expect(second).toHaveURL(/\/login$/);
});

test('server tidak menjawab saat keluar → tetap langsung keluar', async ({ page }) => {
  await mockApi(page);
  await seedSession(page);
  let authorization: string | undefined;
  await page.route('**/api/v1/auth/logout', (route) => {
    authorization = route.request().headers().authorization; // sengaja tidak pernah dijawab
  });
  await page.goto('/me');

  await page.getByRole('button', { name: 'Keluar' }).click();

  await expect(page).toHaveURL(/\/login$/);
  expect(await token(page)).toBeNull();
  await expect.poll(() => authorization).toBe('Bearer t');
});

test('akun berikutnya di tab yang sama tidak melihat pesanan akun sebelumnya', async ({ page }) => {
  await mockApi(page);
  await seedSession(page);
  await page.route('**/api/v1/auth/logout', (route) => route.fulfill({ status: 204 }));
  await page.route('**/api/v1/auth/login', (route) => route.fulfill(ok({ user: { id: 2, name: 'Budi', identifier: 'b@b.com' }, token: 'b' })));
  const orders = /\/api\/v1\/orders\?/;
  await page.route(orders, (route) => route.fulfill({ json: {
    data: [{ code: 'PSD-AKUN-LAMA', order_type: 'takeaway', payment_method: 'cashier', status: 'done', status_label: 'Selesai', total: 5000, created_at: new Date().toISOString() }],
    meta: { current_page: 1, per_page: 10, total: 1, last_page: 1 },
  } }));
  await page.goto('/orders');
  await expect(page.getByText('PSD-AKUN-LAMA')).toBeVisible();

  await page.getByRole('link', { name: 'Akun', exact: true }).click();
  await page.getByRole('button', { name: 'Keluar' }).click();
  // Riwayat akun baru belum dijawab: yang tersimpan di memori tidak boleh mengisi layar.
  await page.route(orders, () => {});
  await page.locator('#identifier').fill('b@b.com');
  await page.locator('#password').fill('rahasia123');
  await page.getByRole('button', { name: 'Masuk Sekarang' }).click();
  await expect(page.getByTestId('menu-card')).toHaveCount(3);
  await page.evaluate(() => {
    history.pushState({}, '', '/orders');
    dispatchEvent(new PopStateEvent('popstate'));
  });

  await expect(page.getByRole('heading', { name: 'Riwayat Pesanan' })).toBeVisible();
  await expect(page.getByText('Memuat...')).toBeVisible();
  await expect(page.getByText('PSD-AKUN-LAMA')).toHaveCount(0);
});
