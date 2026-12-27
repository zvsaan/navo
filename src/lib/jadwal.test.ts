import { test } from "node:test";
import assert from "node:assert/strict";
import { FREKUENSI, PERUBAHAN, PERJALANAN_KRL, DAFTAR_KELOMPOK, LABEL_KELOMPOK, kelompok, ringkasan, statusJalur, suasana, jamSibuk } from "./jadwal";
import { SUMBER } from "./sumber";
import { jaringan } from "./jaringan";

// Jam WIB yang tidak tergantung zona waktu mesin. 8 Des 2026 = Selasa, 12 Des 2026 = Sabtu.
const wib = (tgl: number, h: number, m = 0) => new Date(Date.UTC(2026, 11, tgl, h - 7, m));

test("semua jalur punya data frekuensi & sumbernya terdaftar", () => {
  for (const j of jaringan.jalur) {
    const f = FREKUENSI[j.id];
    assert.ok(f, `frekuensi ${j.id} belum ada`);
    assert.ok(f.sibuk > 0 && f.biasa >= f.sibuk, `${j.id}: angka tidak masuk akal`);
    // angka yang bukan perkiraan wajib punya sumber
    if (!f.perkiraan) assert.ok(f.sumber.length > 0, `${j.id} tanpa sumber tapi tidak ditandai perkiraan`);
    for (const s of f.sumber) assert.ok(SUMBER[s], `sumber ${s} tidak terdaftar`);
  }
  for (const p of PERUBAHAN) {
    assert.ok(FREKUENSI[p.jalur], `perubahan untuk jalur tak dikenal ${p.jalur}`);
    assert.ok(p.sumber.length > 0 && p.sumber.every((s) => SUMBER[s]));
  }
  assert.ok(PERJALANAN_KRL.sumber.every((s) => SUMBER[s]));
  assert.equal(PERJALANAN_KRL.kerja.baru, 1079);
});

test("kelompok jalur untuk filter", () => {
  assert.equal(kelompok("krl-bogor"), "krl");
  assert.equal(kelompok("ka-bandara"), "bandara");
  assert.equal(kelompok("mrt-ns"), "mrt");
  assert.equal(kelompok("lrt-jakarta"), "lrt");
  assert.equal(kelompok("lrt-bekasi"), "lrt");
  assert.equal(kelompok("tj-14"), "tj");
  assert.equal(kelompok("jak-02"), "mikrotrans");
  assert.equal(kelompok("tayo-k1"), "bodetabek");
  assert.equal(kelompok("depok-k1"), "bodetabek");
  assert.equal(kelompok("bogor-k1"), "bodetabek");
});

test("MRT: jam sibuk hari kerja tiap 5 menit, siang tiap 10, akhir pekan tiap 10", () => {
  assert.equal(statusJalur("mrt-ns", wib(8, 8)).tiap, 5);
  assert.equal(statusJalur("mrt-ns", wib(8, 13)).tiap, 10);
  assert.equal(jamSibuk("mrt-ns", wib(12, 8)), false);
  assert.equal(statusJalur("mrt-ns", wib(12, 8)).tiap, 10);
});

test("status buka/tutup memakai WIB", () => {
  const siang = statusJalur("krl-bogor", wib(8, 13));
  assert.equal(siang.buka, true);
  assert.ok(siang.progres! > 0 && siang.progres! < 1);
  assert.match(siang.keterangan, /Terakhir ±23\.55/);

  const subuh = statusJalur("krl-priok", wib(8, 4));
  assert.equal(subuh.buka, false);
  assert.equal(subuh.label, "Belum buka");
  assert.match(subuh.keterangan, /Buka 05\.30 · 1 j 30 m lagi/);

  const malam = statusJalur("krl-priok", wib(8, 22));
  assert.equal(malam.label, "Sudah tutup");
  assert.equal(malam.progres, null);
});

test("suasana & ringkasan status", () => {
  assert.equal(suasana(wib(8, 7, 30)), "Jam sibuk pagi · sampai 09.00");
  assert.equal(suasana(wib(8, 12)), "Di luar jam sibuk · sibuk lagi 16.00");
  assert.equal(suasana(wib(8, 22)), "Di luar jam sibuk");
  assert.equal(suasana(wib(12, 8)), "Akhir pekan, tanpa jam sibuk");
  const siang = ringkasan(wib(8, 12));
  assert.equal(siang.buka, siang.total);
  const dini = ringkasan(wib(8, 2));
  assert.equal(dini.buka, 0);
  assert.match(dini.keterangan, /^Kereta pertama ±0\d\.\d\d$/);
});

test("filter kelompok mengikuti data", () => {
  assert.deepEqual(DAFTAR_KELOMPOK, ["krl", "mrt", "lrt", "tj", "mikrotrans", "bodetabek", "bandara"]);
  for (const k of DAFTAR_KELOMPOK) assert.ok(LABEL_KELOMPOK[k]);
});

test("teks singkat banner muat satu baris", () => {
  for (const [tgl, jam] of [[8, 2], [8, 7], [8, 12], [8, 17], [8, 22], [12, 10]] as const) {
    const s = ringkasan(wib(tgl, jam)).singkat;
    assert.ok(s.judul.length <= 18, `judul terlalu panjang: ${s.judul}`);
    assert.ok(s.keterangan.length <= 28, `keterangan terlalu panjang: ${s.keterangan}`);
  }
  assert.equal(ringkasan(wib(8, 12)).singkat.keterangan, "Jam sibuk mulai 16.00");
});

test("peta skema hanya kereta: tidak ada halte TransJakarta", async () => {
  const skema = (await import("@/data/skema.json")).default as { stasiun: { id: string }[] };
  assert.ok(skema.stasiun.every((s) => !s.id.startsWith("tj-")));
  assert.equal(skema.stasiun.length, jaringan.stasiun.filter((s) => s.jaringan !== "TJ").length);
});

test("banner status hanya menghitung kereta", () => {
  assert.equal(ringkasan(new Date(Date.UTC(2026, 11, 8, 6))).total, jaringan.jalur.filter((j) => j.jaringan !== "TJ").length);
});
