# Add-on, Validasi Keranjang, dan Struk Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pelanggan bisa memilih add-on, tahu persis item yang bermasalah, dan melihat struk sejak pesanan dibayar.

**Architecture:** Aturan pilihan add-on ada di fungsi murni (`src/lib/addons.ts`) dan satu komponen `AddonPicker`, dipakai sheet dan halaman detail. Keranjang menyimpan add-on per baris. Hasil validasi dan error BE dicocokkan lewat urutan baris.

**Tech Stack:** React 19, TypeScript, React Query, Tailwind 4, Playwright (API tiruan).

**Spec:** `docs/superpowers/specs/2026-12-23-addon-struk-pelanggan-design.md`

## Global Constraints
- Tanpa dependensi baru dan tanpa perubahan BE.
- Teks antarmuka berbahasa Indonesia. Harga lewat `rupiah()`.
- Total akhir dari server. Hitungan FE hanya perkiraan sebelum validasi.
- `addon_groups`, `addons`, dan `subtotal` bisa tidak ada (BE lama), tidak boleh membuat layar rusak.
- Kerja di branch `feature/addon-struk` dari `development`. Perubahan `ReceiptCard.tsx`, `OrderDetail.tsx`, dan `e2e/flow.spec.ts` yang belum di-commit ikut terbawa.
- Pemeriksaan tiap task, dijalankan bersamaan: `npm run lint` (tanpa error, peringatan lama boleh) dan `npx playwright test` (sudah termasuk build, semua lulus di mobile dan desktop).

## Review Focus
1. Add-on yang sudah dipilih menjadi habis saat menu dimuat ulang tiap 30 detik: pilihan gugur dan tidak ikut terkirim (Task 2).
2. Keranjang lama tanpa `addons` di localStorage: tetap terbaca (Task 2).
3. Dua baris menu sama melebihi stok bersama: keduanya menampilkan sisa stok, bukan "habis" (Task 3).
4. Jumlah diubah saat validasi lama belum selesai: hasil lama tidak dipakai (Task 3).
5. Tipe pesanan diganti setelah struk dibuka: struk lama tidak tertinggal di layar (Task 5).

---

### Task 1: Tes alur utama hijau, API tiruan bisa dipakai ulang

**Files:** Create `e2e/mocks.ts`. Modify `e2e/flow.spec.ts`.

**Interfaces — Produces:** dari `e2e/mocks.ts`: `ok(data, status?)`, `menus`, `mockApi(page, opts?)`, `seedSession(page, cart?: object[])`. `opts` lama ditambah `menus?: object[]`, `validate?: (items) => { status: number; json: object }`, `orderError?: { status: number; json: object }`. Validasi bawaan juga mengembalikan `subtotal` dan `unavailable_addon_ids: []`.

- [ ] Pindahkan tiruan ke `mocks.ts` tanpa mengubah isi tes lain.
- [ ] Sesuaikan tes `daftar → pesan → bayar → QR pesanan` dengan tampilan sekarang, tanpa mengubah tampilan: `getByRole('button', { name: 'Tambah Soto' })` → `toHaveCount(0)`, dan tautan keranjang → `/3 Menu/`.
- [ ] Jalankan pemeriksaan. Hasil: 14 lulus.
- [ ] Commit `test: fix main flow and share api mocks`.

### Task 2: Pilih add-on dan simpan di keranjang

**Files:** Create `src/lib/addons.ts`, `src/components/AddonPicker.tsx`, `src/components/OptionSheet.tsx`, `e2e/addons.spec.ts`. Delete `src/components/SpiceSheet.tsx`. Modify `src/lib/types.ts`, `src/cart/CartContext.tsx`, `src/pages/Home.tsx`, `src/pages/MenuDetail.tsx`.

**Interfaces — Produces:**
```ts
// types.ts
type Addon = { id: number; name: string; price: number; is_available: boolean | null };
type AddonGroup = { id: number; name: string; min_select: number; max_select: number; addons: Addon[] };
type CartAddon = Pick<Addon, 'id' | 'name' | 'price'>;
// Menu.addon_groups?: AddonGroup[]    CartItemInput.addon_ids?: number[]
// OrderItem.addons?: { group_name: string; name: string; price: number }[]    OrderItem.subtotal?: number

// addons.ts: hanya is_available === false yang dianggap habis. Add-on habis tidak pernah dihitung terpilih.
toggleAddon(group: AddonGroup, selected: number[], addonId: number): number[]
isSelectionComplete(groups: AddonGroup[], selected: number[]): boolean
pickAddons(groups: AddonGroup[], selected: number[]): CartAddon[]

// CartContext.tsx
// CartLine.addons: CartAddon[]
add(menu, spice?, note?, qty?, addons?: CartAddon[])
lineTotal(line: CartLine): number   // qty x (price + jumlah harga add-on)

AddonPicker({ groups, selected, onChange }: { groups: AddonGroup[]; selected: number[]; onChange: (ids: number[]) => void })
OptionSheet({ menu, onClose, onConfirm }: { menu: Menu; onClose: () => void; onConfirm: (spice: number | null, addons: CartAddon[]) => void })
```
Kunci baris: `menuId:spice` bila tanpa add-on (sama seperti sekarang), selain itu `menuId:spice:id,id` dengan id terurut.

Data tes, menu 4 "Kopi Susu" Rp18.000 tanpa level pedas: Ukuran (min 1, max 1: 11 Regular 0, 12 Large 5000), Topping Minuman (min 0, max 2: 21 Boba 4000, 22 Jelly 3000, 23 Cheese Foam 6000, 24 Pudding 3000 habis).

- [ ] Tulis tes gagal:
  - `sheet: grup wajib menahan tombol`: "Tambah" nonaktif sampai Large dipilih, memilih Regular lalu Large menyisakan Large saja.
  - `sheet: batas maksimal`: setelah Boba dan Jelly, Cheese Foam nonaktif. Boba dilepas, Cheese Foam aktif lagi. Pudding nonaktif dan bertuliskan "Habis".
  - `detail: harga termasuk add-on`: Large + Boba, jumlah 2, `detail-total` = `Rp 54.000`.
  - `baris terpisah`: Large+Boba, Boba+Large, lalu Regular menghasilkan 2 baris dengan jumlah 2 dan 1. Badan `/cart/validate` memuat `addon_ids` `[12,21]` dan `[11]`.
  - `keranjang lama terbaca`: baris localStorage tanpa `addons` tampil, dan `addon_ids` yang dikirim `[]`.
  - `pilihan yang jadi habis gugur`: uji `pickAddons` dan `isSelectionComplete` langsung dengan Large `is_available: false` → hasil `[]` dan `false`.
- [ ] Jalankan `npx playwright test e2e/addons.spec.ts`. Hasil: gagal karena add-on belum ada.
- [ ] Implementasi. Grup max 1 dan wajib memakai `role="radio"`, sisanya `role="checkbox"`, dengan `aria-checked`. Kepala grup menampilkan "Wajib" atau "Opsional" dan "Pilih 1" atau "Maks. N". Sheet bisa digulir (`max-h-[85dvh]`) dan muncul bila menu punya level pedas atau `addon_groups` tidak kosong.
- [ ] Jalankan pemeriksaan. Commit `feat: choose addons from menu sheet and detail page`.

### Task 3: Keranjang menunjuk item yang bermasalah

**Files:** Modify `src/lib/api.ts`, `src/pages/Cart.tsx`, `src/components/CartItem.tsx`, `src/cart/CartContext.tsx`. Test `e2e/cart.spec.ts`.

**Interfaces — Consumes:** `CartLine.addons`, `lineTotal`. **Produces:**
```ts
itemErrors(errors?: Record<string, string[]>): Record<number, string[]>   // api.ts, kunci "items.N.*" → N
type LineCheck = { menu_id: number; unit_price: number; qty: number; available: boolean; stock_remaining: number; subtotal: number; unavailable_addon_ids?: number[] }
CartItem props: line, check?: LineCheck, menuQty: number, errors?: string[], onQty, onNote
```

- [ ] Tulis tes gagal:
  - `add-on habis`: baris 0 punya Boba, baris 1 menu sama tanpa Boba, respons `unavailable_addon_ids: [21]` hanya di baris 0. Hanya baris 0 menampilkan "Boba sedang habis. Hapus item ini lalu pilih ulang."
  - `stok bersama`: dua baris menu sama, jumlah 2 dan 3, sisa 3. Keduanya "Stok tersisa 3. Kurangi jumlah."
  - `stok nol`: "Menu ini sudah habis. Hapus dari keranjang."
  - `menu dimatikan`: `available: false` padahal stok cukup → "Menu ini sedang tidak tersedia."
  - `harga berubah`: `subtotal` berbeda → "Harga berubah menjadi Rp X per porsi." dari `subtotal / qty`.
  - `422 per item`: `errors["items.1.addon_ids"]` tampil di baris 1, tombol checkout nonaktif.
  - `hasil lama diabaikan`: respons pertama ditahan, jumlah diubah, lalu respons lama dilepas. Total mengikuti respons terbaru.
- [ ] Jalankan `npx playwright test e2e/cart.spec.ts`. Hasil: gagal.
- [ ] Implementasi. Simpan hasil bersama sidik isi keranjang (termasuk id add-on) dan pakai hanya bila sidiknya sama. Baris menampilkan nama add-on dan harga per porsi termasuk add-on. "Coba Lagi" hanya untuk kegagalan selain 422.
- [ ] Jalankan pemeriksaan. Commit `feat: show cart problems on the affected item`.

### Task 4: Checkout mengirim add-on dan menangani error

**Files:** Modify `src/pages/CheckoutReview.tsx`. Test `e2e/checkout.spec.ts`.

**Interfaces — Consumes:** `itemErrors`, `lineTotal`, `opts.orderError`.

- [ ] Tulis tes gagal:
  - `kirim addon_ids`: badan `POST /orders` memuat `[12,21]`, dan ringkasan menampilkan "Large, Boba" serta total Rp 27.000.
  - `STOCK_INSUFFICIENT`: `errors["items.1.qty"]` tampil di item 1, tautan "Periksa keranjang" ada.
  - `VALIDATION_ERROR`: `errors["items.0.addon_ids"]` tampil di item 0, tautan yang sama ada.
  - `ORDER_IN_PROGRESS`: "Pesanan lain sedang diproses. Coba lagi sebentar."
  - `ORDER_EXPIRED`: "Pesanan tertutup sebelum tagihan selesai dibuat. Coba lagi."
  - Untuk dua kode terakhir, tombol bayar aktif lagi dan `pesduls_cart` tidak kosong.
- [ ] Jalankan `npx playwright test e2e/checkout.spec.ts`. Hasil: gagal.
- [ ] Implementasi, lalu jalankan pemeriksaan. Commit `feat: send addons at checkout and handle order errors`.

### Task 5: Add-on dan struk di detail pesanan

**Files:** Modify `src/pages/OrderDetail.tsx`, `src/components/ReceiptCard.tsx` (hanya bila tes menuntut). Test `e2e/flow.spec.ts`.

- [ ] Tulis tes gagal:
  - `struk sejak dibayar`: "Lihat Struk" ada untuk `paid`, `cooking`, `done`, `picked_up`, dan tidak ada untuk `pending_payment` dan `expired`. Tes ini menggantikan `pesanan belum selesai → tidak ada tombol struk`.
  - `add-on dan subtotal server`: item 2x Rp18.000 + Large + Boba dengan `subtotal: 54000` menampilkan "Large, Boba" dan "Rp 54.000". Tanpa `subtotal`, yang tampil `qty x unit_price`.
  - `ganti tipe menutup struk lama`: struk dibuka saat `paid`, tipe diganti, gambar hilang dan "Lihat Struk" muncul lagi.
- [ ] Jalankan `npx playwright test e2e/flow.spec.ts`. Hasil: gagal.
- [ ] Implementasi. Pasang `key` dari kode dan `order_type` pada `ReceiptCard`.
- [ ] Jalankan pemeriksaan. Commit `feat: show addons and receipt once an order is paid`.
