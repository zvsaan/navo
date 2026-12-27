import { test } from "node:test";
import assert from "node:assert/strict";
import { cariRute } from "./rute";
import { jaringan } from "./jaringan";
import { hitungTarif, ongkosKomuter, tarifKrl, tarifLrtJabodebek, tarifMrt, tarifTransjakarta } from "./tarif";

const st = (id: string) => ({ jenis: "stasiun" as const, id });
// Selasa 9 Des 2026: 07.30 (jam sibuk) dan 13.00 (bukan jam sibuk); Sabtu 12 Des 07.30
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

test("Bogor → Jakarta Kota: KRL Rp6.000", () => {
  const t = hitungTarif(cariRute(st("krl-bogor"), st("krl-jakarta-kota"))!, SEPI);
  assert.equal(t.total, 6000);
  assert.equal(t.rincian.length, 1);
});

test("Lebak Bulus → Bundaran HI: MRT Rp14.000", () => {
  const t = hitungTarif(cariRute(st("mrt-lebak-bulus-bank-syariah-indonesia"), st("mrt-bundaran-hi-bank-jakarta"))!, SEPI);
  assert.equal(t.total, 14000);
});

test("Lebak Bulus → Boulevard Utara: MRT + KRL + LRT Jakarta dijumlah per moda", () => {
  const t = hitungTarif(cariRute(st("mrt-lebak-bulus-bank-syariah-indonesia"), st("lrtj-boulevard-utara-summarecon-mall"))!, SEPI);
  assert.deepEqual(t.rincian.map((x) => x.moda), ["MRT", "KRL", "LRT Jakarta"]);
  assert.equal(t.rincian[2].rp, 5000);
  assert.equal(t.total, t.rincian.reduce((a, x) => a + x.rp, 0));
});

test("KA Bandara: BNI City Rp70.000, Batuceper Rp35.000, Bogor promo Rp85.000", () => {
  const ke = st("krl-bandara-soekarno-hatta");
  const bandara = (asal: string) => hitungTarif(cariRute(st(asal), ke)!, SEPI).rincian.find((x) => x.moda === "KA Bandara")?.rp;
  assert.equal(bandara("krl-bni-city"), 70000);
  assert.equal(bandara("krl-batu-ceper"), 35000);
  assert.equal(bandara("krl-bogor"), 85000);
});

test("TransJakarta: Rp3.500, Rp2.000 pukul 05.00–07.00", () => {
  assert.equal(tarifTransjakarta(wib(8, 6, 30)).rp, 2000);
  assert.equal(tarifTransjakarta(wib(8, 7)).rp, 3500);
  assert.equal(tarifTransjakarta(SEPI).rp, 3500);
});

test("TransJakarta: ganti koridor di halte yang sama cukup sekali bayar", () => {
  const r = cariRute(st("tj-pulo-mas"), st("tj-grogol"))!;
  assert.ok(r.transit >= 1, "Pulo Mas → Grogol perlu ganti koridor");
  assert.ok(r.jalur.every((j) => j.startsWith("tj-")));
  const t = hitungTarif(r, SEPI);
  assert.equal(t.total, 3500);
  assert.equal(t.rincian.length, 1);
});

test("Royaltrans dihitung tarif premium, per perjalanan", () => {
  const selainB13 = new Set(jaringan.jalur.map((j) => j.id).filter((id) => id !== "tj-b13"));
  const r = cariRute(st("tj-mega-mall-bekasi"), st("tj-blok-m-jalur-4"), "cepat", selainB13)!;
  assert.deepEqual(r.jalur, ["tj-b13"]);
  assert.deepEqual(hitungTarif(r, SEPI).rincian.map((x) => [x.moda, x.rp]), [["Royaltrans", 20000]]);
});

test("Mikrotrans (JAK-xx) bertarif Rp0 dengan catatan wajib tap kartu", () => {
  const selainJak = new Set(jaringan.jalur.map((j) => j.id).filter((id) => id !== "jak-02"));
  const j02 = jaringan.jalur.find((j) => j.id === "jak-02")!;
  const r = cariRute(st(j02.layanan[0].stasiun[0]), st(j02.layanan[0].stasiun[4]), "cepat", selainJak)!;
  const t = hitungTarif(r, SEPI);
  assert.equal(t.total, 0);
  assert.equal(t.rincian[0].moda, "Mikrotrans");
  assert.match(t.rincian[0].catatan ?? "", /tap kartu/i);
});

test("Tarif Integrasi JakLingko membatasi gabungan TJ/MRT/LRT Jakarta maks Rp10.000", () => {
  // MRT (Rp14.000) + KRL (Rp3.000) + LRT Jakarta (Rp5.000) = normal Rp22.000;
  // bagian integrasi MRT+LRTJ (Rp19.000) dipangkas jadi Rp10.000 → total JakLingko Rp13.000 (hemat Rp9.000)
  const t = hitungTarif(cariRute(st("mrt-lebak-bulus-bank-syariah-indonesia"), st("lrtj-boulevard-utara-summarecon-mall"))!, SEPI);
  assert.ok(t.jaklingko, "harus menawarkan tarif integrasi JakLingko");
  assert.equal(t.jaklingko.batas, 10000);
  assert.ok(t.jaklingko.hemat > 0);
  assert.equal(t.jaklingko.total, t.total - t.jaklingko.hemat);

  const km = ongkosKomuter(t, 22);
  assert.equal(km.pp, t.total * 2);
  assert.equal(km.bulanan, t.total * 44);
  assert.equal(km.jaklingkoBulanan, t.jaklingko.total * 44);
  assert.equal(km.hematBulanan, t.jaklingko.hemat * 44);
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
