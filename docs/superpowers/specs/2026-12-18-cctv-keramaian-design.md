# Cek keramaian lewat CCTV — desain singkat

## Tujuan
Pengguna Navo bisa melihat keramaian di sekitar stasiun secara real-time sebelum berangkat, langsung dari halaman detail stasiun.

## Bukan tujuan
- Menghitung keramaian otomatis (AI/angka kepadatan).
- Menyimpan rekaman.
- Stasiun di luar daftar di bawah (Bogor, Depok, Tangerang, dll. belum punya kamera publik).

## Anti-tujuan
- Menyedot atau menayangkan ulang stream Kemenhub lewat server Navo, atau mengakali blokirnya.
- Video jalan otomatis sehingga menghabiskan kuota pengguna.

## Sumber (dicek 2026-12-18)
| Sumber | Isi | Bisa diputar di Navo? |
|---|---|---|
| Kemenhub DJKA `cctv-stasiun.kemenhub.go.id` | Kamera di dalam stasiun, H.265 via go2rtc | Tidak. X-Frame-Options SAMEORIGIN, API diblokir WAF. Hanya dibuka di jendela baru: `/stream.html?src=<Kode>` |
| Pemprov DKI `jakcctv.jakarta.go.id/publik` (host Bali Tower) | 52 kamera jalan raya, H.264 640×360 | Ya. `…/<kamera>/embed.html` boleh di-iframe, `…/preview.jpg` untuk snapshot, CORS `*` |

## Pendekatan
- A. Hanya tombol kamera Kemenhub. Paling sederhana, tapi stasiun MRT tidak dapat apa-apa.
- **B. (dipilih)** Tombol Kemenhub + kamera jalan DKI dekat stasiun yang diputar langsung di Navo.
- C. Minta izin resmi Kemenhub agar bisa diputar langsung. Lambat dan belum pasti; bisa diajukan terpisah dari kode ini.
- Ditolak: proxy/restream lewat server Navo (melanggar maksud blokir mereka, berat untuk server 2 vCPU).

## Desain
**Data**: `src/data/cctv.json`, disusun manual. Kunci = id stasiun Navo.
```json
{ "krl-manggarai": {
    "kemenhub": ["Manggarai-102", "Manggarai-302", "Manggarai-402", "Manggarai-802"],
    "jalan": [{ "nama": "Jl. Manggarai Utara 2", "url": "https://dki-jkt.balitower.co.id:7028/501594_…_CCTV-01" }] } }
```
- Kemenhub (KRL): krl-manggarai, krl-jakarta-kota, krl-tanah-abang, krl-pasar-senen, krl-jatinegara, krl-bekasi. Kode kamera diambil sekali dari halaman publik tiap stasiun.
- Jalan DKI: Manggarai (krl + lrtj), Tanah Abang (Pasar Tanah Abang, Jati Baru), MRT Bendungan Hilir, Bundaran HI (Thamrin), Senayan & Istora (Gerbang Pemuda / Senayan). Hanya kamera yang benar-benar menghadap area dekat pintu stasiun.

**Tampilan**: bagian baru "Cek keramaian" di `DetailStasiun` (src/components/panel/Stasiun.tsx), setelah "Jalur yang berhenti". Muncul hanya kalau stasiun punya entri.
```
Cek keramaian
┌────────────────────┐ ┌────────────────────┐
│ [snapshot]      ▶  │ │ [snapshot]      ▶  │
│ Jl. Manggarai Ut.2 │ │ …                  │
└────────────────────┘ └────────────────────┘
Kamera di dalam stasiun · dibuka di situs Kemenhub
( Kamera 1 ↗ ) ( Kamera 2 ↗ ) ( Kamera 3 ↗ ) ( Kamera 4 ↗ )
Kamera jalan milik Pemprov DKI, bukan di dalam stasiun.
```
- Kartu kamera jalan: snapshot `preview.jpg` (lazy, `?t=` waktu saat bagian dibuka). Ketuk → lembar bawah (pola lembar Navo) berisi iframe `embed.html`, tombol tutup. Iframe dilepas saat lembar ditutup supaya stream berhenti.
- Tombol Kemenhub: chip gaya Navo, `target="_blank" rel="noopener"`.
- Snapshot gagal dimuat → kartu menampilkan "Kamera sedang tidak aktif" (tidak bisa diketuk).
- Gaya mengikuti komponen Navo yang ada: kartu putih lembut, tanpa glow/gradien.

**Tanpa** library baru, tanpa perubahan server/nginx, tanpa API route baru.

## Diserahkan ke pembuat
- Nama label kamera Kemenhub tetap "Kamera 1–n" (arah kamera tidak bisa dicek; video H.265 tidak terputar di browser uji).
- Penempatan persis kartu dan ukuran snapshot, mengikuti gaya kartu di panel yang sama.
- Apakah `krl-manggarai` dan `lrtj-manggarai` berbagi entri (Navo menganggap Manggarai satu simpul).

## Risiko
- Daftar kamera DKI bisa berubah/dimatikan; data manual perlu dicek ulang sesekali.
- Tidak ada izin tertulis untuk embed kamera DKI (tidak ada larangan teknis maupun tertulis yang ditemukan).
- Video H.265 Kemenhub bisa gagal di HP lama / sebagian laptop — itu di luar kendali Navo.
