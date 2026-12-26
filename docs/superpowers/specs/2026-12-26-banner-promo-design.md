# Banner promo (info saja)

Tanggal: 2026-12-26. Status: disetujui di percakapan.

## Tujuan
Pelanggan melihat promo begitu membuka menu, dan pemilik usaha bisa menggantinya sendiri tanpa mengubah kode.

## Di luar cakupan
- Diskon otomatis. Banner tidak mengubah harga di keranjang, QRIS, struk, refund, atau laporan.
- Tautan ke luar aplikasi. Banner hanya bisa membuka menu, jadi tidak bisa dipakai mengarahkan pelanggan ke situs lain.
- Banner berbeda per cabang.

## Pendekatan
1. **Dipilih: banner info** yang dikelola pemilik. Promo harga dibuat sebagai menu biasa, misalnya "Paket Hemat 25rb".
2. Diskon otomatis: menyentuh semua perhitungan harga. Ditunda.
3. Banner tetap di kode: ditolak. Banner "Diskon 15%" yang lama dihapus karena menjanjikan harga yang tidak berlaku.

## Aplikasi pelanggan
- Di atas kolom cari di halaman menu. Hilang saat pelanggan mencari.
- Bisa digeser. Bergeser sendiri tiap 5 detik, dan berhenti begitu disentuh, ditunjuk mouse, atau difokus. Tidak bergeser sendiri bila perangkat meminta gerakan dikurangi.
- Gambar 5:2. Judul dibaca pembaca layar, dan tampil sebagai gantinya bila gambar gagal dimuat.
- Diketuk membuka menunya. Tanpa menu, atau menunya tidak dijual di cabang ini, banner hanya gambar.
- Tidak ada promo, atau gagal dimuat: tidak ada ruang kosong dan tidak ada pesan galat.

## Panel pemilik
Halaman "Promo", khusus pemilik: judul, gambar, menu yang dibuka, tanggal mulai dan selesai (keduanya opsional), aktif atau tidak, dan urutan. Paling banyak 5 banner per usaha, berlaku di semua cabang.

## Kontrak
`GET /promos` (pelanggan) hanya berisi promo yang aktif dan sedang dalam tanggalnya, sudah terurut:

```json
{ "data": [{ "id": 1, "title": "Paket Hemat 25rb", "image_url": "https://...", "menu_id": 4 }] }
```

Internal, khusus `super_admin`:

| Rute | Isi |
|---|---|
| `GET /internal/promos` | semua promo, ditambah `starts_on`, `ends_on`, `is_active` |
| `POST /internal/promos` | multipart: `title`, `image`, `menu_id`, `starts_on`, `ends_on`, `is_active` |
| `PATCH /internal/promos/{id}` | sama, semua opsional (POST + `_method=PATCH`) |
| `PUT /internal/promos/order` | `{ "ids": [3, 1, 2] }` |
| `DELETE /internal/promos/{id}` | 204, gambarnya ikut dihapus |

Tanggal memakai zona waktu aplikasi (Asia/Jakarta). `ends_on` masih berlaku sampai hari itu habis.

## Urutan
Pelanggan, lalu BE, lalu internal. Sebelum BE dirilis, `/promos` menjawab 404 dan banner tidak muncul.
