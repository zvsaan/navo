import { test } from "node:test";
import assert from "node:assert/strict";
import { cariRute } from "./rute";
import { cekJamOperasi, rentangJam, tanggalRencana, waktuWib, JAM } from "./operasional";
import { SUMBER, GRUP_SUMBER, relasiOsm } from "./sumber";
import { jaringan } from "./jaringan";

const st = (id: string) => ({ jenis: "stasiun" as const, id });
// Jam WIB (UTC+7) yang tidak tergantung zona waktu mesin (server Navo memakai Asia/Shanghai).
const jam = (h: number, m = 0) => new Date(Date.UTC(2026, 11, 8, h - 7, m));

test("semua jalur punya jam operasi dan sumbernya terdaftar", () => {
  for (const j of jaringan.jalur) {
    assert.ok(JAM[j.id], `jam ${j.id} belum ada`);
    for (const s of JAM[j.id].sumber) assert.ok(SUMBER[s], `sumber ${s} tidak terdaftar`);
  }
  for (const g of GRUP_SUMBER) for (const s of g.sumber) assert.ok(SUMBER[s], `sumber ${s} tidak terdaftar`);
  assert.equal(rentangJam("mrt-ns"), "05.00–24.00");
});

test("tiap jalur punya sumber geometri (relasi OpenStreetMap atau GTFS resmi TransJakarta)", () => {
  const r = relasiOsm();
  assert.ok(r.every((x) => /^https:\/\/www\.openstreetmap\.org\/relation\/\d+$/.test(x.url)));
  for (const j of jaringan.jalur) {
    assert.ok(j.relasi.length > 0 || Boolean(j.sumberGtfs), `jalur ${j.id} tidak punya relasi OSM maupun sumberGtfs`);
  }
});

test("siang hari: tidak ada peringatan", () => {
  const r = cariRute(st("mrt-lebak-bulus-bank-syariah-indonesia"), st("lrtj-boulevard-utara-summarecon-mall"))!;
  assert.deepEqual(cekJamOperasi(r, jam(13)), []);
});

test("jam 2 pagi: kereta belum beroperasi", () => {
  const r = cariRute(st("krl-bogor"), st("krl-jakarta-kota"))!;
  const p = cekJamOperasi(r, jam(2));
  assert.equal(p.length, 1);
  assert.equal(p[0].jenis, "belum");
});

test("malam: LRT Jakarta di ujung rute sudah lewat jam operasi", () => {
  const r = cariRute(st("mrt-lebak-bulus-bank-syariah-indonesia"), st("lrtj-boulevard-utara-summarecon-mall"))!;
  const p = cekJamOperasi(r, jam(22, 30));
  assert.ok(p.some((x) => x.jalur === "lrt-jakarta" && x.jenis === "lewat"));
  assert.ok(!p.some((x) => x.jalur === "mrt-ns"));
});

test("KA Bandara dari Bogor: terakhir 20.00", () => {
  const r = cariRute(st("krl-bogor"), st("krl-bandara-soekarno-hatta"))!;
  assert.equal(r.langkah.find((l) => l.jenis === "naik")!.jalur, "ka-bandara");
  assert.equal(cekJamOperasi(r, jam(19, 30)).length, 0);
  assert.equal(cekJamOperasi(r, jam(20, 30))[0]?.jenis, "lewat");
});

test("tanggalRencana menghasilkan jam WIB dan jenis hari (kerja/libur) yang tepat", () => {
  // Senin 2026-12-28 10:00 WIB
  const acuan = new Date(Date.UTC(2026, 11, 28, 3, 0));
  const pagiKerja = tanggalRencana({ mode: "jadwal", hari: "kerja", jam: 6, menit: 15 }, acuan);
  const w1 = waktuWib(pagiKerja);
  assert.equal(w1.jam, 6);
  assert.equal(w1.menit, 15);
  assert.ok(w1.hari >= 1 && w1.hari <= 5, `harus hari kerja, dapat ${w1.hari}`);

  const akhirPekan = tanggalRencana({ mode: "jadwal", hari: "libur", jam: 9, menit: 30 }, acuan);
  const w2 = waktuWib(akhirPekan);
  assert.equal(w2.jam, 9);
  assert.equal(w2.menit, 30);
  assert.ok(w2.hari === 0 || w2.hari === 6, `harus akhir pekan, dapat ${w2.hari}`);
});
