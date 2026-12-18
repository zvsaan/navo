# Cek keramaian (CCTV) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Detail stasiun Navo punya bagian "Cek keramaian": snapshot kamera jalan DKI (diputar di lembar bawah) dan tombol kamera stasiun Kemenhub (dibuka di jendela baru).

**Architecture:** Data manual `src/data/cctv.json` dibaca lewat `src/lib/cctv.ts` (murni, dites). Komponen klien `CekKeramaian` dirender di `DetailStasiun`. Tidak ada API route, library, atau perubahan server.

**Tech Stack:** Next.js 16 / React 19 / TypeScript, `node --test` + tsx.

**Spec:** `docs/superpowers/specs/2026-12-18-cctv-keramaian-design.md`

## Global Constraints
- Tanpa dependency baru, tanpa API route, tanpa proxy stream Kemenhub.
- Video hanya jalan setelah diketuk; iframe dilepas saat lembar ditutup.
- Gaya Navo: kartu putih lembut, tanpa glow/gradien; teks UI bahasa Indonesia santai.
- Jangan commit sebelum user bilang "deploy" (commit & push bagian dari deploy). Tanpa trailer Co-Authored-By Claude.

## Data terverifikasi (2026-12-18)
Kemenhub (`https://cctv-stasiun.kemenhub.go.id/stream.html?src=<kode>`):
- krl-manggarai: Manggarai-102, Manggarai-302, Manggarai-402, Manggarai-802
- krl-jakarta-kota: Jakarta-Kota-402, Jakarta-Kota-502, Jakarta-Kota-602, Jakarta-Kota-802
- krl-tanah-abang: Tanah-Abang-102, Tanah-Abang-202
- krl-pasar-senen: Senen-302, Senen-402, Senen-602, Senen-802
- krl-jatinegara: Jatinegara-302, Jatinegara-602, Jatinegara-702
- krl-bekasi: Bekasi-302, Bekasi-402

Jalan DKI (dasar `https://dki-jkt.balitower.co.id:7028/`; `/preview.jpg` & `/embed.html`, semua hidup):
- krl-manggarai & lrtj-manggarai: `501594_JKS_DISGULKARMAT_JL.-MANGGARAI-UTARA-2-C01_CCTV-01` "Jl. Manggarai Utara"
- krl-tanah-abang: `501493_JKP_SATPOLPP_PASAR-TANAH-ABANG-C02_CCTV-02` "Pasar Tanah Abang"; `503675_JKP_BAKESBANGPOL_JL.-JATI-BARU-RAYA-C02_CCTV-01` "Jl. Jatibaru Raya"
- mrt-bundaran-hi-bank-jakarta: `501941_JKP_SATPOLPP_JL.-MH.-THAMRIN-C02_CCTV-02` "Bundaran HI"; `501941_JKP_SATPOLPP_JL.-MH.-THAMRIN-C02_CCTV-01` "Jl. MH Thamrin"
- mrt-istora-mandiri: `502155_JKP_POLDA_JL.-GERBANG-PEMUDA-C02_CCTV-01`, `502160_JKP_POLDA_JL.-GERBANG-PEMUDA-C03_CCTV-01`, `502506_JKP_SATPOL-PP_JL.-GERBANG-PEMUDA-C04_CCTV-01` "Jl. Gerbang Pemuda 1/2/3"
- Dibuang: kamera host `jakcctv.jakarta.go.id` (Benhil, Senayan, Kebon Melati) — 404.

## Review Focus
1. Snapshot 404/timeout (kamera mati) → kartu "Kamera sedang tidak aktif", tidak bisa diketuk. (Task 2, cek manual dengan URL rusak.)
2. Pindah stasiun saat lembar terbuka / tutup lembar → iframe hilang dari DOM (stream berhenti). (Task 2)
3. Stasiun tanpa entri (mis. krl-bogor) → bagian tidak muncul sama sekali. (Task 1 test + Task 2)
4. Id di cctv.json salah ketik → test gagal, bukan bagian diam-diam hilang. (Task 1 test)
5. Snapshot basi dari cache browser → `?t=` diisi waktu saat komponen dipasang. (Task 1 test `urlSnapshot`)

---

### Task 1: Data + helper

**Files:**
- Create: `src/data/cctv.json` — `Record<string, { kemenhub?: string[]; jalan?: { nama: string; url: string }[] }>` dengan isi "Data terverifikasi" di atas (url = dasar + nama kamera, tanpa garis miring akhir).
- Create: `src/lib/cctv.ts`
- Test: `src/lib/cctv.test.ts`

**Interfaces — Produces:**
- `type KameraJalan = { nama: string; url: string }`
- `type CctvStasiun = { kemenhub: string[]; jalan: KameraJalan[] }`
- `cctvStasiun(id: string): CctvStasiun | null` — null bila tidak ada entri atau dua-duanya kosong; field kosong jadi `[]`.
- `urlKemenhub(kode: string): string` → `https://cctv-stasiun.kemenhub.go.id/stream.html?src=${encodeURIComponent(kode)}`
- `urlSnapshot(url: string, t: number): string` → `${url}/preview.jpg?t=${t}`
- `urlEmbed(url: string): string` → `${url}/embed.html`

- [ ] **Step 1: Tulis test**
```ts
test("cctvStasiun: Manggarai KRL & LRT berbagi kamera jalan", () => {
  const k = cctvStasiun("krl-manggarai")!;
  assert.equal(k.kemenhub.length, 4);
  assert.deepEqual(cctvStasiun("lrtj-manggarai")!.jalan, k.jalan);
  assert.deepEqual(cctvStasiun("lrtj-manggarai")!.kemenhub, []);
});
test("cctvStasiun: stasiun tanpa kamera → null", () => assert.equal(cctvStasiun("krl-bogor"), null));
test("cctv.json: semua id ada di jaringan, url & kode valid", () => {
  for (const [id, v] of Object.entries(data)) {
    assert.ok(stasiunById(id), id);
    for (const j of v.jalan ?? []) assert.match(j.url, /^https:\/\/dki-jkt\.balitower\.co\.id:7028\/[^/]+$/);
    for (const k of v.kemenhub ?? []) assert.match(k, /^[A-Za-z-]+-\d{3}$/);
  }
});
test("url pembantu", () => {
  assert.equal(urlKemenhub("Manggarai-102"), "https://cctv-stasiun.kemenhub.go.id/stream.html?src=Manggarai-102");
  assert.equal(urlSnapshot("https://x/k", 123), "https://x/k/preview.jpg?t=123");
  assert.equal(urlEmbed("https://x/k"), "https://x/k/embed.html");
});
```
- [ ] **Step 2:** `npm test` → FAIL (modul belum ada).
- [ ] **Step 3:** Buat `cctv.json` dan `cctv.ts` (import json seperti `jaringan.ts`).
- [ ] **Step 4:** `npm test` → semua lulus.

### Task 2: Komponen + pemasangan

**Files:**
- Create: `src/components/panel/CekKeramaian.tsx` — `export function CekKeramaian({ id }: { id: string })`
- Modify: `src/components/panel/Stasiun.tsx` — render `<CekKeramaian id={id} />` setelah section "Jalur yang berhenti".
- Modify: `src/components/Ikon.tsx` — tambah ikon `kamera`.
- Modify: `src/app/globals.css` — kelas `.keramaian-*`; lembar memakai ulang `.pasang-latar` + `.pasang`.

**Interfaces — Consumes:** semua ekspor Task 1.

Perilaku:
- `cctvStasiun(id)` null → render `null`.
- `<section className="seksi">` judul "Cek keramaian".
- Kamera jalan: grid 2 kolom kartu (`button`), `<img loading="lazy">` dari `urlSnapshot(url, t)` dengan `t` = `Date.now()` saat mount (useState initializer), label nama, ikon putar. `onError` → kartu jadi non-tombol "Kamera sedang tidak aktif".
- Ketuk kartu → lembar bawah (`role="dialog" aria-modal`, judul nama kamera, tombol tutup `Ikon tutup`) berisi `<iframe src={urlEmbed(url)} allow="autoplay; fullscreen" allowFullScreen referrerPolicy="no-referrer">` rasio 16:9. Tutup (tombol, klik latar, Escape) → state null → iframe lepas. Reset state saat `id` berubah (`key={id}` di Stasiun.tsx).
- Kemenhub: teks kecil "Kamera di dalam stasiun · dibuka di situs Kemenhub", baris chip `<a target="_blank" rel="noopener noreferrer">Kamera n <Ikon luar/></a>`.
- Catatan kaki bila ada kamera jalan: "Kamera jalan milik Pemprov DKI, bukan di dalam stasiun."

- [ ] **Step 1:** Implementasi komponen, ikon, CSS, pemasangan.
- [ ] **Step 2:** `npx tsc --noEmit` & `npm run lint` → 0 error.
- [ ] **Step 3:** `npm run build`, jalankan lokal, uji headless (HP 390×844): detail Manggarai (snapshot muncul, ketuk → iframe ada, tutup → iframe hilang), Tanah Abang, Bundaran HI (tanpa chip Kemenhub), Bogor (bagian tidak ada), dan satu kamera dengan URL dirusak sementara → "Kamera sedang tidak aktif".
- [ ] **Step 4:** Laporkan ke user dengan screenshot; commit menunggu "deploy".
