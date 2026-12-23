# Add-on, validasi keranjang, dan struk (FE pelanggan)

Tanggal: 2026-12-23. Status: disetujui di percakapan.

## Tujuan
BE (`feature/web-hardening`) sudah mendukung add-on, penahanan stok, dan struk. Aplikasi pelanggan belum memakainya. Pelanggan harus bisa memilih add-on, tahu persis item mana yang bermasalah, dan melihat struk setelah membayar.

## Di luar cakupan
- FE internal (repo `pesduls-internal`), dikerjakan terpisah.
- QR meja asli, `X-Branch`, `table_token`, dan waiting list.
- Perubahan BE.

## Batasan
- Harga dan total akhir selalu dari server. Hitungan di FE hanya perkiraan sebelum validasi.
- Kontrak: `Back-End-Pesdul/public/api-spec.yaml`. `GET /orders/{code}/receipt?format=png|jpg` belum tercatat di sana. Perilakunya dari `OrderController::receipt`: 422 bila `paid_at` kosong, batas 10 permintaan per menit.
- Perubahan pengguna yang belum di-commit (`ReceiptCard.tsx`, `OrderDetail.tsx`, `e2e/flow.spec.ts`) dipertahankan dan dilanjutkan.

## Pendekatan
1. **Dipilih: satu komponen pilihan add-on**, dipakai di halaman detail dan di sheet tombol "Tambah". Pesan cepat tetap cepat, aturan pilihan hanya ada di satu tempat.
2. Tombol "Tambah" membuka halaman detail. Lebih sederhana, tapi menambah langkah untuk tiap menu yang punya add-on.

## Perilaku
### Pilih add-on
- Sheet muncul bila menu punya level pedas atau add-on, dan memuat keduanya. Menu tanpa keduanya langsung masuk keranjang.
- `max_select` = 1: pilih satu, memilih yang lain menggantikan. Bisa dibatalkan bila `min_select` = 0.
- `max_select` > 1: centang sampai batas, sisanya nonaktif saat batas tercapai.
- `is_available` = false: tampil nonaktif dengan tulisan "Habis".
- `min_select` > 0: berlabel "Wajib", tombol tambah nonaktif sampai terpenuhi.
- Harga di tombol sudah termasuk add-on.
- `addon_groups` tidak ada (BE lama): dianggap kosong.

### Keranjang
- Baris dibedakan oleh menu, level pedas, dan himpunan add-on. Urutan memilih tidak berpengaruh.
- Keranjang lama di localStorage tanpa add-on tetap terbaca.
- Hasil `/cart/validate` dicocokkan per urutan baris, bukan per `menu_id`, dan hanya dipakai bila isi keranjang belum berubah sejak dicek.
- `unavailable_addon_ids` ditampilkan dengan nama add-on di baris itu.
- Stok kurang dari jumlah: "Stok tersisa N". Sisa 0: "sudah habis". Jumlah dihitung lintas baris untuk menu yang sama.
- Perubahan harga dideteksi dari `subtotal`, jadi mencakup harga add-on.
- 422 dengan `errors["items.N.*"]` ditampilkan di baris N.

### Checkout
- `addon_ids` ikut dikirim, add-on tampil di ringkasan.
- `STOCK_INSUFFICIENT` dan `VALIDATION_ERROR`: pesan dari `errors` tampil di item N, dengan tautan ke keranjang.
- `ORDER_IN_PROGRESS` dan `ORDER_EXPIRED`: minta coba lagi. Keranjang tidak dikosongkan.

### Detail pesanan
- Menampilkan add-on tiap item dan memakai `subtotal` dari server. Bila `subtotal` tidak ada, pakai `qty x unit_price`.
- Struk tersedia saat status `paid`, `cooking`, `done`, atau `picked_up`. Tidak ada saat `pending_payment` atau `expired`.

## Tes
- Playwright, mobile dan desktop, dengan API tiruan.
- Alur utama yang sudah gagal sebelum pekerjaan ini diperbaiki mengikuti tampilan sekarang (menu habis tidak punya tombol "Tambah", tautan keranjang bertuliskan "N Menu").
- Tes baru: aturan pilihan, baris terpisah, muatan `addon_ids`, add-on habis, pesan stok, error checkout, struk per status.
- Tes lama "belum selesai → tidak ada tombol struk" diubah menjadi "belum dibayar".
