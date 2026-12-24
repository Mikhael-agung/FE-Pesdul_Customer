import { expect, test, type Page } from '@playwright/test';
import { branch, mockApi, ok, seedSession } from './mocks';

const API = '**/api/v1';
const line = { key: '2:0', menu_id: 2, name: 'Es Teh', price: 5000, image_url: '', qty: 1, spice_level: null, note: '' };
const entry = (extra: object = {}) => ({ id: 'e1', number: 7, party_size: 3, status: 'waiting', table_number: null, call_expires_at: null, position: 2, ...extra });

async function mockWaitlist(page: Page, initial: object | null) {
  const state = { entry: initial, joined: [] as unknown[] };
  await page.route(`${API}/waitlist`, (route) => {
    const method = route.request().method();
    if (method === 'POST') {
      state.joined.push(route.request().postDataJSON());
      state.entry = entry();
      return route.fulfill(ok(state.entry, 201));
    }
    if (method === 'DELETE') {
      state.entry = entry({ status: 'cancelled', position: null });
      return route.fulfill({ status: 204 });
    }
    return route.fulfill(ok(state.entry));
  });
  return state;
}

test('penuh → ambil nomor, dipanggil, lalu batal', async ({ page }) => {
  await mockApi(page, { dineInFull: true });
  const state = await mockWaitlist(page, null);
  await seedSession(page, [line]);
  await page.goto('/checkout/type');
  await page.getByRole('link', { name: 'Ambil nomor antrean' }).click();
  await page.getByRole('button', { name: 'Tambah' }).click();
  await page.getByRole('button', { name: 'Ambil nomor antrean' }).click();
  const ticket = page.getByTestId('waitlist-ticket');
  await expect(ticket).toContainText('7');
  await expect(ticket).toContainText('1 nomor di depanmu');
  expect(state.joined).toEqual([{ party_size: 3 }]);

  state.entry = entry({ status: 'called', table_number: 'A2', position: null, call_expires_at: new Date(Date.now() + 200_000).toISOString() });
  await page.getByRole('link', { name: 'Menu' }).first().click();
  await page.reload();
  await page.getByRole('link', { name: /Nomor 7 dipanggil/ }).click();
  await expect(ticket).toContainText('Giliranmu, Meja A2');
  await expect(page.getByTestId('countdown')).toHaveText(/^03:\d\d$/);

  await page.getByRole('button', { name: 'Batalkan nomor' }).click();
  await page.getByRole('button', { name: 'Ya, batalkan' }).click();
  await expect(page.getByRole('button', { name: 'Ambil nomor antrean' })).toBeVisible();
});

test('nomor hangus dijelaskan dan bisa ambil lagi; tidak penuh → langsung pesan', async ({ page }) => {
  await mockApi(page, { dineInFull: true });
  await mockWaitlist(page, entry({ status: 'no_show', position: null }));
  await seedSession(page);
  await page.goto('/checkout/waitlist');
  await expect(page.getByText('Nomor 7 hangus')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ambil nomor antrean' })).toBeVisible();

  await mockApi(page);
  await page.goto('/checkout/waitlist');
  await expect(page.getByText('Masih ada tempat')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ambil nomor antrean' })).toHaveCount(0);
});

for (const [seat, isAllowed] of [['A1', true], ['A2', false]] as const)
  test(`penuh, dapat Meja ${seat}, scan Meja A1 → ${isAllowed ? 'boleh' : 'tidak boleh'} makan di tempat`, async ({ page }) => {
    await mockApi(page, { dineInFull: true });
    await mockWaitlist(page, entry({ status: 'seated', table_number: seat, position: null }));
    await page.route(`${API}/companies/pesdul`, (route) => route.fulfill(ok({ name: 'Pesdul', slug: 'pesdul', logo_url: null, primary_color: null })));
    await page.route(`${API}/companies/pesdul/tables/TOKEN`, (route) => route.fulfill(ok({ company: {}, branch: branch('01', 'Pusat'), order_type: 'dine_in', table: { number: 'A1' } })));
    await seedSession(page, [line]);
    await page.goto('/pesdul?t=TOKEN');
    await page.getByRole('link', { name: /1 Menu/ }).click();
    await page.getByRole('button', { name: 'Lanjut ke Checkout' }).click();
    if (isAllowed) {
      await expect(page.getByText('Makan di Tempat, Meja A1')).toBeVisible();
      await expect(page).toHaveURL(/\/checkout\/review$/);
    } else {
      await expect(page).toHaveURL(/\/checkout\/type$/);
      await expect(page.getByRole('button', { name: /Makan di Tempat/ })).toBeDisabled();
    }
  });
