import { test } from "node:test";
import assert from "node:assert/strict";
import { cariRute, type Rute } from "./rute";
import { jaringan } from "./jaringan";
import {
  hitungTarif,
  ongkosKomuter,
  tarifIntegrasiAntarmoda,
  tarifKrl,
  tarifLrtJabodebek,
  tarifMrt,
  tarifTransjakarta,
} from "./tarif";

const st = (id: string) => ({ jenis: "stasiun" as const, id });
// Jam WIB (UTC+7) yang tidak tergantung zona waktu mesin. 8 Des 2026 = Selasa, 12 Des 2026 = Sabtu.
const wib = (tgl: number, h: number, m = 0) => new Date(Date.UTC(2026, 11, tgl, h - 7, m));
const SIBUK = wib(8, 7, 30);
const SEPI = wib(8, 13);
const SABTU = wib(12, 7, 30);

test("rumus KRL: Rp3.000 sampai 25 km, +Rp1.000 per 10 km berikutnya", () => {
  assert.equal(tarifKrl(10_000), 3000);
  assert.equal(tarifKrl(25_000), 3000);
  assert.equal(tarifKrl(25_100), 4000);
  assert.equal(tarifKrl(35_000), 4000);
  assert.equal(tarifKrl(54_000), 6000);
});

test("rumus MRT: Rp3.000 + Rp1.000 per stasiun, maks Rp14.000", () => {
  assert.equal(tarifMrt(1), 4000);
  assert.equal(tarifMrt(5), 8000);
  assert.equal(tarifMrt(12), 14000);
});

test("rumus LRT Jabodebek: Rp5.000 + Rp700/km, batas beda jam sibuk & tidak", () => {
  assert.equal(tarifLrtJabodebek(800, SIBUK).rp, 5000);
  assert.equal(tarifLrtJabodebek(5_000, SEPI).rp, 7800);
  assert.equal(tarifLrtJabodebek(40_000, SIBUK).rp, 20000);
  assert.equal(tarifLrtJabodebek(40_000, SEPI).rp, 10000);
  assert.equal(tarifLrtJabodebek(40_000, SABTU).rp, 10000);
});

test("rumus Integrasi Antarmoda Pergub 31/2026: Rp2.500 + Rp250/km, maks Rp10.000", () => {
  assert.equal(tarifIntegrasiAntarmoda(10_000).rp, 5000);
  assert.equal(tarifIntegrasiAntarmoda(20_000).rp, 7500);
  assert.equal(tarifIntegrasiAntarmoda(30_000).rp, 10000);
  assert.equal(tarifIntegrasiAntarmoda(45_000).rp, 10000);
  assert.equal(tarifIntegrasiAntarmoda(10_000, true).rp, 10000);
});

test("Bogor → Jakarta Kota: KRL Rp6.000", () => {
  const t = hitungTarif(cariRute(st("krl-bogor"), st("krl-jakarta-kota"))!, SEPI);
  assert.equal(t.total, 6000);
  assert.equal(t.rincian.length, 1);
});

test("Lebak Bulus → Bundaran HI: MRT Rp14.000 & rekomendasi Langganan Antarmoda Rp400.000/bln", () => {
  const t = hitungTarif(cariRute(st("mrt-lebak-bulus-bank-syariah-indonesia"), st("mrt-bundaran-hi-bank-jakarta"))!, SEPI);
  assert.equal(t.total, 14000);
  const km = ongkosKomuter(t, 22);
  assert.equal(km.bulanan, 616000);
  assert.equal(km.langganan?.harga, 400000);
  assert.equal(km.langganan?.hemat, 216000);
});

test("Lebak Bulus → Boulevard Utara: MRT + KRL + LRT Jakarta dijumlah per moda + hemat Integrasi Antarmoda", () => {
  const t = hitungTarif(cariRute(st("mrt-lebak-bulus-bank-syariah-indonesia"), st("lrtj-boulevard-utara-summarecon-mall"))!, SEPI);
  assert.deepEqual(t.rincian.map((x) => x.moda), ["MRT", "KRL", "LRT Jakarta"]);
  assert.equal(t.rincian[2].rp, 5000);
  assert.equal(t.total, t.rincian.reduce((a, x) => a + x.rp, 0));
  assert.ok(t.jaklingko, "harus menawarkan Tarif Integrasi Antarmoda");
  assert.equal(t.jaklingko.maks, 10000);
  assert.ok(t.jaklingko.batas <= 10000);
  assert.ok(t.jaklingko.hemat > 0);
  assert.equal(t.jaklingko.total, t.total - t.jaklingko.hemat);

  const km = ongkosKomuter(t, 22);
  assert.equal(km.pp, t.total * 2);
  assert.equal(km.bulanan, t.total * 44);
  assert.equal(km.jaklingkoBulanan, t.jaklingko.total * 44);
  assert.equal(km.hematBulanan, t.jaklingko.hemat * 44);
});

test("KA Bandara: BNI City Rp70.000, Batuceper Rp35.000, Bogor promo Rp85.000", () => {
  const ke = st("krl-bandara-soekarno-hatta");
  const bandara = (asal: string) => hitungTarif(cariRute(st(asal), ke)!, SEPI).rincian.find((x) => x.moda === "KA Bandara")?.rp;
  assert.equal(bandara("krl-bni-city"), 70000);
  assert.equal(bandara("krl-batu-ceper"), 35000);
  assert.equal(bandara("krl-bogor"), 85000);
});

test("TransJakarta (Pergub 31/2026): flat Rp5.000 / 3 jam, tarif pagi Rp2.000 dihapus", () => {
  assert.equal(tarifTransjakarta().rp, 5000);
});

test("TransJakarta: ganti koridor dalam 3 jam tetap Rp5.000 & rekomendasi Langganan Intramoda Rp200.000/bln", () => {
  const r = cariRute(st("tj-pulo-mas"), st("tj-ragunan"))!;
  assert.ok(r.transit >= 1, "Pulo Mas → Ragunan perlu ganti koridor");
  assert.ok(r.jalur.every((j) => j.startsWith("tj-")));
  const t = hitungTarif(r, SEPI);
  assert.equal(t.total, 5000);
  assert.equal(t.rincian.length, 1);

  const km = ongkosKomuter(t, 22);
  assert.equal(km.bulanan, 220000);
  assert.equal(km.langganan?.harga, 200000);
  assert.equal(km.langganan?.hemat, 20000);
});

test("Mikrotrans (JAK-xx) Rp2.000 / 3 jam; lanjut TransJakarta cukup tambah Rp3.000 (total Rp5.000)", () => {
  const selainJak = new Set(jaringan.jalur.map((j) => j.id).filter((id) => id !== "jak-02"));
  const j02 = jaringan.jalur.find((j) => j.id === "jak-02")!;
  const r = cariRute(st(j02.layanan[0].stasiun[0]), st(j02.layanan[0].stasiun[4]), "cepat", selainJak)!;
  const t = hitungTarif(r, SEPI);
  assert.equal(t.total, 2000);
  assert.equal(t.rincian[0].moda, "Mikrotrans");

  // Simulasi gabungan Mikrotrans → BRT TJ dalam 1 perjalanan (< 3 jam)
  const ruteGabung: Rute = {
    menit: 40,
    transit: 1,
    stasiun: 6,
    jalur: ["jak-02", "tj-1"],
    langkah: [
      { jenis: "naik", jalur: "jak-02", dari: "A", ke: "B", stasiun: ["a", "b"], arah: "Kampung Melayu", menit: 15, tunggu: 8, meter: 3000, garis: [] },
      { jenis: "naik", jalur: "tj-1", dari: "B", ke: "C", stasiun: ["b", "c"], arah: "Kota", menit: 15, tunggu: 5, meter: 5000, garis: [] },
    ],
  };
  const tg = hitungTarif(ruteGabung, SEPI);
  assert.deepEqual(tg.rincian.map((x) => [x.moda, x.rp]), [["Mikrotrans", 2000], ["TransJakarta", 3000]]);
  assert.equal(tg.total, 5000);
});

test("Transjabodetabek Rp10.000 / 3 jam (termasuk rute baru P11 Bogor–Blok M & S22 lanjut TJ)", () => {
  // P11 Bogor – Blok M (kode P, Transjabodetabek resmi GTFS)
  const selainP11 = new Set(jaringan.jalur.map((j) => j.id).filter((id) => id !== "tj-p11"));
  const rP11 = cariRute(st("tj-botani-square"), st("tj-blok-m-jalur-4"), "cepat", selainP11)!;
  assert.deepEqual(rP11.jalur, ["tj-p11"]);
  const tP11 = hitungTarif(rP11, SEPI);
  assert.equal(tP11.total, 10000);
  assert.equal(tP11.rincian[0].moda, "Transjabodetabek");

  // S22 + lanjut TJ 7 dalam 3 jam tetap total Rp10.000
  const ruteS22Tj7: Rute = {
    menit: 95,
    transit: 1,
    stasiun: 20,
    jalur: ["tj-s22", "tj-7"],
    langkah: [
      { jenis: "naik", jalur: "tj-s22", dari: "Pool BMP Ciputat", ke: "Flyover Raya Bogor", stasiun: ["a", "b"], arah: "Kampung Rambutan", menit: 50, tunggu: 15, meter: 16000, garis: [] },
      { jenis: "naik", jalur: "tj-7", dari: "Flyover Raya Bogor", ke: "Bidara Cina", stasiun: ["b", "c"], arah: "Kampung Melayu", menit: 25, tunggu: 5, meter: 8000, garis: [] },
    ],
  };
  const tGabung = hitungTarif(ruteS22Tj7, SEPI);
  assert.equal(tGabung.total, 10000);
  assert.deepEqual(tGabung.rincian.map((x) => [x.moda, x.rp]), [["Transjabodetabek", 10000], ["TransJakarta", 0]]);
});

test("Royaltrans tetap tarif premium Rp20.000 di luar integrasi", () => {
  const selainB13 = new Set(jaringan.jalur.map((j) => j.id).filter((id) => id !== "tj-b13"));
  const r = cariRute(st("tj-summarecon-bekasi"), st("tj-blok-m-jalur-6"), "cepat", selainB13)!;
  assert.deepEqual(r.jalur, ["tj-b13"]);
  assert.deepEqual(hitungTarif(r, SEPI).rincian.map((x) => [x.moda, x.rp]), [["Royaltrans", 20000]]);
});

test("Bus Kota Bodetabek (Tayo Tangerang, Trans Depok, Trans Wibawa Mukti Bekasi) memakai tarif operator masing-masing", () => {
  for (const [idJalur, harga] of [["tayo-k1", 2000], ["depok-k1", 6000], ["bekasi-k1", 4500], ["bogor-k1", 4000]] as const) {
    const j = jaringan.jalur.find((x) => x.id === idJalur)!;
    const selain = new Set(jaringan.jalur.map((x) => x.id).filter((id) => id !== idJalur));
    const stops = j.layanan[0].stasiun;
    const r = cariRute(st(stops[0]), st(stops[Math.min(3, stops.length - 1)]), "cepat", selain)!;
    const t = hitungTarif(r, SEPI);
    assert.equal(t.rincian[0].moda, "Bus Kota", idJalur);
    assert.equal(t.total, harga, idJalur);
  }
});
