import { expect, test, type Page } from '@playwright/test';
import { mockApi, mockBranches, ok, seedSession } from './mocks';

test('daftar → pesan → bayar → QR pesanan', async ({ page }) => {
  await mockApi(page);
  await page.goto('/register');
  await expect(page.getByTestId('splash')).toBeHidden({ timeout: 5000 });
  await page.getByLabel('Nama').fill('Agung');
  await page.getByLabel('Nomor HP atau Email').fill('a@a.com');
  await page.getByLabel('Kata Sandi', { exact: true }).fill('password123');
  await page.getByLabel('Ulangi Kata Sandi').fill('password123');
  await page.getByRole('button', { name: 'Daftar Sekarang' }).click();

  // Menu
  await expect(page.getByTestId('menu-card')).toHaveCount(3);
  await expect(page.getByText('Habis', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tambah Soto' })).toHaveCount(0);

  // Menu pedas → sheet wajib pilih level
  await page.getByRole('button', { name: 'Tambah Nasi Goreng' }).click();
  const confirm = page.getByRole('dialog').getByRole('button', { name: 'Tambah' });
  await expect(confirm).toBeDisabled();
  await page.getByRole('button', { name: 'Level 2' }).click();
  await confirm.click();
  await page.getByRole('button', { name: 'Tambah Nasi Goreng' }).click();
  await page.getByRole('button', { name: 'Level 2' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Tambah' }).click();
  await page.getByRole('button', { name: 'Tambah Es Teh' }).click();

  // Keranjang
  await page.getByRole('link', { name: /3 Menu/ }).click();
  await expect(page.getByTestId('cart-item')).toHaveCount(2);
  await expect(page.getByTestId('total')).toHaveText(/55\.000/);
  await page.getByRole('button', { name: 'Lanjut ke Checkout' }).click();

  // Checkout
  await page.getByRole('button', { name: /Bawa Pulang/ }).click();
  await expect(page.getByText('Rp 55.000').first()).toBeVisible();
  await expect(page.getByRole('radio', { name: /QRIS/ })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('radio', { name: /Virtual Account/ })).toBeDisabled();
  await page.getByRole('button', { name: /^Bayar/ }).click();

  // Bayar: QR + countdown, polling → paid → halaman detail dengan QR pesanan
  await expect(page.getByRole('heading', { name: 'Bayar dengan QRIS' })).toBeVisible();
  await expect(page.getByTestId('countdown')).toHaveText(/^1[45]:\d\d$/);
  // Poll #1 saat halaman terbuka, poll #2 dari klik manual → mock jadi 'paid'.
  await page.getByRole('button', { name: 'Cek status pembayaran' }).click();
  await expect(page).toHaveURL(/\/orders\/PSD-261123-0001$/);
  await expect(page.getByText('Tunjukkan QR ini ke kasir')).toBeVisible();
  await expect(page.getByTestId('order-code')).toHaveText('PSD-261123-0001');
  await expect(page.getByText(/Ganti ke Makan di Tempat/)).toBeVisible();
});

test('dine in ditolak saat penuh', async ({ page }) => {
  await mockApi(page, { dineInFull: true });
  await page.addInitScript(() => {
    localStorage.setItem('pesduls_token', 't');
    sessionStorage.setItem('pesduls_splash', '1');
    localStorage.setItem('pesduls_cart', JSON.stringify([{ key: '2:0', menu_id: 2, name: 'Es Teh', price: 5000, image_url: '', qty: 1, spice_level: null, note: '' }]));
  });
  await page.goto('/checkout/type');
  await expect(page.getByText('Tempat makan sedang penuh')).toBeVisible();
  await expect(page.getByRole('button', { name: /Makan di Tempat/ })).toBeDisabled();
});

test('belum login → diarahkan ke /login', async ({ page }) => {
  await mockBranches(page);
  await page.addInitScript(() => sessionStorage.setItem('pesduls_splash', '1'));
  await page.goto('/cart');
  await expect(page).toHaveURL(/\/login$/);
});

const seedCart = () => {
  localStorage.setItem('pesduls_token', 't');
  sessionStorage.setItem('pesduls_splash', '1');
  localStorage.setItem('pesduls_cart', JSON.stringify([{ key: '2:0', menu_id: 2, name: 'Es Teh', price: 5000, image_url: '', qty: 1, spice_level: null, note: '' }]));
};

test('bayar di kasir → langsung ke QR pesanan, tanpa layar QRIS', async ({ page }) => {
  await mockApi(page, { method: 'cashier' });
  await page.addInitScript(seedCart);
  await page.goto('/checkout/type');
  await page.getByRole('button', { name: /Bawa Pulang/ }).click();
  await page.getByRole('radio', { name: /Bayar di Kasir/ }).click();
  await page.getByRole('button', { name: /Pesan, bayar di kasir/ }).click();

  await expect(page).toHaveURL(/\/orders\/PSD-261123-0001$/);
  await expect(page.getByTestId('cashier-banner')).toContainText('55.000');
  await expect(page.getByText(/Tunjukkan QR ini ke kasir/)).toBeVisible();
  await expect(page.getByTestId('order-code')).toHaveText('PSD-261123-0001');
  await expect(page.getByRole('link', { name: 'Lanjut bayar' })).toHaveCount(0);
  await expect(page.getByText(/Ganti ke Makan di Tempat/)).toBeVisible();
});

test('BE lama tanpa payment_methods → hanya QRIS', async ({ page }) => {
  await mockApi(page);
  await page.route('**/api/v1/settings/public', (route) => route.fulfill(ok({ dine_in_full: false })));
  await page.addInitScript(seedCart);
  await page.goto('/checkout/type');
  await page.getByRole('button', { name: /Bawa Pulang/ }).click();
  await expect(page.getByRole('radio')).toHaveCount(1);
  await expect(page.getByRole('radio', { name: /QRIS/ })).toHaveAttribute('aria-checked', 'true');
});

const PNG_1PX = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

async function mockReceiptOrder(page: Page, status: string, item: object = {}, extra: object = {}) {
  await mockApi(page);
  let orderType = 'takeaway';
  const order = () => ok({
    code: 'PSD-261123-0001', order_type: orderType, payment_method: 'qris', status, status_label: status, total: 55000,
    items: [{ menu_id: 1, name: 'Nasi Goreng', qty: 2, unit_price: 25000, spice_level: null, note: null, ...item }],
    qr_token: null, estimate_minutes: null, can_change_type: status === 'paid', type_logs: [], payment: null,
    created_at: new Date().toISOString(), expires_at: new Date(Date.now() + 15 * 60_000).toISOString(), ...extra,
  });
  await page.route('**/api/v1/orders/PSD-261123-0001', (route) => route.fulfill(order()));
  await page.route('**/api/v1/orders/PSD-261123-0001/type', (route) => {
    orderType = route.request().postDataJSON().order_type;
    return route.fulfill(order());
  });
  await page.route('**/api/v1/orders/PSD-261123-0001/receipt**', (route) => route.fulfill({ status: 200, contentType: 'image/png', body: PNG_1PX }));
  await seedSession(page);
}

test('lihat struk dan simpan PNG', async ({ page }) => {
  await mockReceiptOrder(page, 'picked_up');
  await page.goto('/orders/PSD-261123-0001');

  await page.getByRole('button', { name: 'Lihat Struk' }).click();
  await expect(page.getByRole('img', { name: 'Struk PSD-261123-0001' })).toBeVisible();

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Simpan Struk' }).click();
  expect((await download).suggestedFilename()).toBe('receipt-PSD-261123-0001.png');
});

for (const [status, count] of [['paid', 1], ['cooking', 1], ['done', 1], ['picked_up', 1], ['pending_payment', 0], ['expired', 0]] as const) {
  test(`struk ${count ? 'tersedia' : 'tidak ada'} saat ${status}`, async ({ page }) => {
    await mockReceiptOrder(page, status);
    await page.goto('/orders/PSD-261123-0001');
    await expect(page.getByRole('heading', { name: 'PSD-261123-0001' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Lihat Struk' })).toHaveCount(count);
  });
}

test('ganti tipe menutup struk lama', async ({ page }) => {
  await mockReceiptOrder(page, 'paid');
  await page.goto('/orders/PSD-261123-0001');
  await page.getByRole('button', { name: 'Lihat Struk' }).click();
  await expect(page.getByRole('img', { name: /^Struk/ })).toBeVisible();

  await page.getByRole('button', { name: 'Ganti ke Makan di Tempat' }).click();
  await page.getByRole('button', { name: 'Ya, ganti' }).click();
  await expect(page.getByRole('button', { name: 'Ganti ke Bawa Pulang' })).toBeVisible();
  await expect(page.getByRole('img', { name: /^Struk/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Lihat Struk' })).toBeVisible();
});

test('struk dimuat ulang setelah discan kasir', async ({ page }) => {
  await page.clock.install();
  await mockReceiptOrder(page, 'paid');
  await page.goto('/orders/PSD-261123-0001');
  await page.getByRole('button', { name: 'Lihat Struk' }).click();
  await expect(page.getByRole('img', { name: /^Struk/ })).toBeVisible();

  await mockReceiptOrder(page, 'cooking');
  await page.clock.fastForward(11_000);
  await expect(page.getByText('Pesanan sedang dimasak')).toBeVisible();
  await expect(page.getByRole('img', { name: /^Struk/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Lihat Struk' })).toBeVisible();
});

test('struk dimuat ulang setelah mejanya diganti kasir', async ({ page }) => {
  await page.clock.install();
  await mockReceiptOrder(page, 'cooking', {}, { order_type: 'dine_in', table_number: 'A1' });
  await page.goto('/orders/PSD-261123-0001');
  await page.getByRole('button', { name: 'Lihat Struk' }).click();
  await expect(page.getByRole('img', { name: /^Struk/ })).toBeVisible();

  await mockReceiptOrder(page, 'cooking', {}, { order_type: 'dine_in', table_number: 'A2' });
  await page.clock.fastForward(11_000);
  await expect(page.getByText('Makan di Tempat, Meja A2')).toBeVisible();
  await expect(page.getByRole('img', { name: /^Struk/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Lihat Struk' })).toBeVisible();
});

const COFFEE_ITEM = {
  name: 'Kopi Susu', qty: 2, unit_price: 18000,
  addons: [{ group_name: 'Ukuran', name: 'Large', price: 5000 }, { group_name: 'Topping Minuman', name: 'Boba', price: 4000 }],
};

test('detail pesanan: add-on dan subtotal server', async ({ page }) => {
  await mockReceiptOrder(page, 'done', { ...COFFEE_ITEM, subtotal: 54000 });
  await page.goto('/orders/PSD-261123-0001');
  await expect(page.getByText('Large, Boba')).toBeVisible();
  await expect(page.getByText('Rp 54.000')).toBeVisible();
});

test('detail pesanan: BE lama tanpa addons dan subtotal', async ({ page }) => {
  await mockReceiptOrder(page, 'done');
  await page.goto('/orders/PSD-261123-0001');
  await expect(page.getByText('Rp 50.000')).toBeVisible();
});
