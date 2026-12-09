# Navo: Rute KRL, MRT, LRT & TransJakarta Jabodetabek

PWA peta dan pencari rute Jabodetabek: KRL, MRT Jakarta, LRT Jakarta, LRT Jabodebek, KA Bandara, dan bus TransJakarta
(13 koridor BRT + rute Transjabodetabek/Royaltrans yang sudah ada di OpenStreetMap).
Bisa dipasang di layar utama HP (Android: tombol "Pasang"; iOS: Bagikan → Tambah ke Layar Utama).

- **Peta**: MapLibre GL dengan ubin gratis OpenFreeMap (tanpa API key), plus peta rute skematik.
- **Rute**: Dijkstra di `src/lib/rute.ts`, satu pilihan per kombinasi moda (Lewat KRL, TJ + MRT, ...). Bus dihitung searah.
  Ke/dari stasiun > 1,5 km dihitung ojek/angkot (perkiraan). Waktu tempuh adalah perkiraan dari panjang rute.
- **Tempat**: Photon (geocoder OSM gratis) lewat `/api/tempat`, lalu dicarikan stasiun terdekat + jalan kaki.
- **Tanya AI**: Gemini (kuota gratis) hanya membaca maksud dan merangkum; rutenya tetap dihitung program (`src/lib/asisten.ts`).
  Dikunci password supaya kuota aman. Peta dan rute terbuka untuk semua.

## Menjalankan

```bash
npm install
cp .env.example .env     # isi nilainya (hanya perlu untuk Tanya AI)
npm run dev              # pengembangan
npm run build && npm start
```

## Data: semua bisa diubah tanpa menyentuh kode

| Data | File | Cara memperbarui |
|------|------|------------------|
| Jalur, stasiun, koordinat | `src/data/jaringan.json` (hasil bangun) | `npm run perbarui-data` |
| Jam operasi, frekuensi, tarif, perubahan Gapeka | `src/data/layanan.json` | edit manual, lalu `npm test` |
| Daftar sumber (tautan bukti setiap angka) | `src/data/sumber.json` | edit manual |
| Daftar relasi OSM & transit jalan kaki | `scripts/konfigurasi-jalur.mjs` | edit, lalu `npm run data` |

- `layanan.json` divalidasi dengan zod saat aplikasi dimuat (`src/lib/layanan.ts`): format jam `HH:MM`, setiap jalur wajib ada,
  dan setiap `sumber` harus ada di `sumber.json`. Data yang salah akan langsung gagal di `npm test` / `npm run build`.
- Setiap angka di aplikasi menunjuk ke sumbernya (halaman **Sumber data**). Saat mengubah angka, perbarui juga `sumber` dan `diperiksa`.

### Pembaruan otomatis dari OpenStreetMap

```bash
npm run perbarui-data   # unduh relasi OSM → bangun jaringan.json → jalankan tes
```

`scripts/unduh-osm.mjs` mengunduh relasi ke `data-osm/` dan hanya menimpa file kalau **semua** unduhan berhasil.
Tanpa `--semua` hanya relasi yang belum ada yang diunduh (praktis setelah menambah jalur baru di konfigurasi).
Contoh cron mingguan (Senin 03.00) di server:

```cron
0 3 * * 1  cd /path/ke/navo && npm run perbarui-data && npm run build && pm2 restart navo
```

## Perintah lain

| Perintah | Fungsi |
|----------|--------|
| `npm test` | tes rute, tarif, jadwal, jam operasi, validasi data |
| `npm run lint` | ESLint |
| `npm run data` | bangun ulang `jaringan.json` dari `data-osm/` |
| `npm run skema` | bangun ulang tata letak peta skematik |
| `npm run ikon` | buat ulang ikon PWA dari `public/logo-navo.svg` |

## Struktur singkat

```
src/app/            halaman, manifest, API (tanya, tempat, masuk)
src/components/     UI; panel/ berisi tiap halaman (Beranda, Jadwal, Rute, Jalur, Stasiun, Tersimpan, Sumber, Tanya)
src/lib/            logika murni + tes (rute, tarif, jadwal, operasional, layanan, sumber)
src/data/           data JSON (jaringan, skema, layanan, sumber)
scripts/            unduh & bangun data, ikon
```

Data peta © kontributor OpenStreetMap (ODbL).
