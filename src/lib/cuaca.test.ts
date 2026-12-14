import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  bacaBmkg, bacaRssCap, bacaCap, bacaPintuAir, dalamPoligon, peringatanDi, jenisCuaca,
  hujanBerikut, wilayahTerdekat, slotKini, cuacaRute, urutTerdekat, cuacaDi, teksCuaca, geojsonCuaca, stasiunIdTerdampak, type Wilayah,
} from "./cuaca";

const contoh = (f: string) => readFileSync(join(import.meta.dirname, "contoh-cuaca", f), "utf8");
const wib = (s: string) => Date.parse(`${s}+07:00`);

test("bacaBmkg: lokasi dan slot 3-jam dengan waktu WIB", () => {
  const w = bacaBmkg(JSON.parse(contoh("bmkg.json")));
  assert.equal(w.id, "31.71.03.1001");
  assert.equal(w.nama, "Kemayoran");
  assert.equal(w.kota, "Jakarta Pusat");
  assert.equal(w.slot.length, 6);
  assert.deepEqual(w.slot[0], { waktu: wib("2026-12-11T15:00:00"), suhu: 28, ket: "Hujan Ringan", hujan: 3.4, lembap: 83 });
  assert.ok(w.slot.every((s, i) => i === 0 || s.waktu > w.slot[i - 1].waktu));
});

test("bacaRssCap: judul, tautan, terbit", () => {
  const r = bacaRssCap(contoh("cap-rss.xml"));
  assert.equal(r.length, 3);
  const jk = r.find((x) => x.judul.endsWith("di Jakarta"))!;
  assert.equal(jk.tautan, "https://cuaca.bmkg.go.id/data/public/cap/nowcast/id/CJK20261211003_alert.xml");
  assert.equal(jk.terbit, Date.parse("Fri, 11 Dec 2026 14:50:00 +0700"));
});

test("bacaCap: waktu berlaku, kecamatan, poligon [lat,lon]", () => {
  const p = bacaCap(contoh("cap-jakarta.xml"), "https://contoh/CJK.xml")!;
  assert.equal(p.judul, "Hujan Lebat disertai Petir di Jakarta");
  assert.equal(p.kejadian, "Hujan Lebat dan Petir");
  assert.equal(p.mulai, Date.parse("2026-12-11T15:00:00+07:00"));
  assert.equal(p.sampai, Date.parse("2026-12-11T17:00:00+07:00"));
  assert.ok(p.wilayah.includes("Bojong Gede"));
  assert.ok(p.wilayah.includes("Cikarang Pusat"));
  assert.ok(p.poligon.length >= 5);
  assert.deepEqual(p.poligon[0][0], [-6.436, 106.853]);
});

test("dalamPoligon & peringatanDi: Bojonggede kena, Manggarai tidak, kedaluwarsa diabaikan", () => {
  const p = bacaCap(contoh("cap-jakarta.xml"), "x")!;
  const bojonggede = { lat: -6.49402, lon: 106.79496 };
  const manggarai = { lat: -6.2111, lon: 106.85025 };
  assert.ok(p.poligon.some((g) => dalamPoligon(bojonggede, g)));
  assert.ok(!p.poligon.some((g) => dalamPoligon(manggarai, g)));
  const jam16 = wib("2026-12-11T16:00:00");
  assert.equal(peringatanDi(bojonggede, [p], jam16)?.judul, p.judul);
  assert.equal(peringatanDi(manggarai, [p], jam16), null);
  assert.equal(peringatanDi(bojonggede, [p], wib("2026-12-11T17:30:00")), null);
});

test("bacaPintuAir: cm dari tabel, batas siaga mm→cm, status, arah, waktu", () => {
  const d = bacaPintuAir(contoh("posko.html"));
  assert.equal(d.length, 3);
  const [kat, mgr, ikan] = d;
  assert.equal(kat.nama, "Bendung Katulampa");
  assert.equal(kat.sungai, "Ciliwung");
  assert.equal(kat.tinggi, 29);
  assert.deepEqual(kat.siaga, [200, 150, 80]);
  assert.equal(kat.status, 0);
  assert.equal(kat.waktu, wib("2026-12-11T15:30:00"));
  assert.equal(mgr.nama, "P.A. Manggarai");
  assert.equal(mgr.tinggi, 593);
  assert.equal(ikan.status, 3);
  assert.equal(ikan.arah, "naik");
  assert.ok(Math.abs(kat.lat - -6.633167) < 1e-6);
});

test("jenisCuaca dari teks BMKG", () => {
  assert.equal(jenisCuaca("Cerah"), "cerah");
  assert.equal(jenisCuaca("Cerah Berawan"), "berawan");
  assert.equal(jenisCuaca("Berawan Tebal"), "berawan");
  assert.equal(jenisCuaca("Hujan Ringan"), "hujan");
  assert.equal(jenisCuaca("Hujan Lebat"), "lebat");
  assert.equal(jenisCuaca("Hujan Petir"), "petir");
  assert.equal(jenisCuaca("Kabut"), "kabut");
  assert.equal(jenisCuaca("Udara Kabur"), "kabut");
});

const slot = (jam: string, ket: string) => ({ waktu: wib(`2026-12-11T${jam}:00`), suhu: 28, ket, hujan: 0, lembap: 80 });
const contohW: Wilayah = {
  id: "a", nama: "A", kota: "K", lat: -6.2, lon: 106.8,
  slot: [slot("13:00", "Berawan"), slot("16:00", "Berawan"), slot("19:00", "Hujan Sedang"), slot("22:00", "Hujan Petir")],
};

test("slotKini: slot yang sedang berjalan (±1,5 jam)", () => {
  assert.equal(slotKini(contohW, wib("2026-12-11T15:00:00"))?.waktu, wib("2026-12-11T16:00:00"));
  assert.equal(slotKini(contohW, wib("2026-12-11T14:00:00"))?.waktu, wib("2026-12-11T13:00:00"));
  assert.equal(slotKini(contohW, wib("2026-12-12T03:00:00")), null);
});

test("hujanBerikut: hujan pertama dalam jendela jam", () => {
  assert.equal(hujanBerikut(contohW, wib("2026-12-11T15:00:00"), 3), null);
  assert.equal(hujanBerikut(contohW, wib("2026-12-11T16:30:00"), 3)?.ket, "Hujan Sedang");
  assert.equal(hujanBerikut(contohW, wib("2026-12-11T19:30:00"), 3)?.ket, "Hujan Sedang");
});

test("wilayahTerdekat", () => {
  const b: Wilayah = { ...contohW, id: "b", lat: -6.6, lon: 106.8 };
  assert.equal(wilayahTerdekat({ lat: -6.55, lon: 106.8 }, [contohW, b])?.id, "b");
  assert.equal(wilayahTerdekat({ lat: -6.55, lon: 106.8 }, []), null);
});

test("cuacaRute: peringatan menang atas prakiraan, cek stasiun naik saat berangkat & turun saat tiba", () => {
  const p = bacaCap(contoh("cap-jakarta.xml"), "x")!;
  const manggarai = { nama: "Manggarai", lat: -6.2111, lon: 106.85025 };
  const bojonggede = { nama: "Bojonggede", lat: -6.49402, lon: 106.79496 };
  const data = { wilayah: [contohW], peringatan: [p], pintuAir: [], diambil: 0 };
  // tiba di Bojonggede 16.00 → peringatan aktif
  const a = cuacaRute([{ ...manggarai, waktu: wib("2026-12-11T15:00:00") }, { ...bojonggede, waktu: wib("2026-12-11T16:00:00") }], data)!;
  assert.equal(a.jenis, "peringatan");
  assert.equal(a.tempat, "Bojonggede");
  assert.equal(a.sampai, p.sampai);
  // jam 18.00: peringatan lewat, prakiraan hujan 19.00 di wilayah terdekat Manggarai
  const b = cuacaRute([{ ...manggarai, waktu: wib("2026-12-11T18:00:00") }], data)!;
  assert.equal(b.jenis, "hujan");
  assert.equal(b.ket, "Hujan Sedang");
  assert.equal(b.waktu, wib("2026-12-11T19:00:00"));
  assert.equal(b.jenis === "hujan" && b.saatItu, true); // slot 19.00 mencakup 17.30–20.30
  const d = cuacaRute([{ ...manggarai, waktu: wib("2026-12-11T17:15:00") }], data)!; // hujan 19.00 masih ≤2 jam, tapi belum "saat itu"
  assert.ok(d.jenis === "hujan" && !d.saatItu && d.waktu === wib("2026-12-11T19:00:00"));
  const c = cuacaRute([{ ...manggarai, waktu: wib("2026-12-11T19:30:00"), saat: "tiba" }], data)!;
  assert.ok(c.jenis === "hujan" && c.saatItu && c.saat === "tiba");
  // wilayah prakiraan terlalu jauh (>15 km) → tidak dipakai
  assert.equal(cuacaRute([{ nama: "Jauh", lat: -7.5, lon: 106.8, waktu: wib("2026-12-11T18:00:00") }], data), null);
});

test("urutTerdekat: wilayah diurutkan dari titik", () => {
  const b: Wilayah = { ...contohW, id: "b", lat: -6.6, lon: 106.8 };
  const c: Wilayah = { ...contohW, id: "c", lat: -6.4, lon: 106.8 };
  assert.deepEqual(urutTerdekat({ lat: -6.58, lon: 106.8 }, [contohW, b, c]).map((w) => w.id), ["b", "c", "a"]);
});

test("cuacaDi: slot kini, hujan berikut, peringatan yang mencakup titik", () => {
  const p = bacaCap(contoh("cap-jakarta.xml"), "x")!;
  const data = { wilayah: [contohW], peringatan: [p] };
  const dekat = cuacaDi({ lat: -6.21, lon: 106.85 }, data, wib("2026-12-11T17:00:00"))!;
  assert.equal(dekat.wilayah?.id, "a");
  assert.equal(dekat.kini?.ket, "Berawan");
  assert.equal(dekat.hujan?.ket, "Hujan Sedang");
  assert.equal(dekat.peringatan, null);
  // Bojonggede: wilayah prakiraan >15 km, tapi peringatan tetap muncul
  const bg = cuacaDi({ lat: -6.49402, lon: 106.79496 }, data, wib("2026-12-11T16:00:00"))!;
  assert.equal(bg.wilayah, null);
  assert.equal(bg.peringatan?.id, p.id);
  // jauh dari semuanya → null
  assert.equal(cuacaDi({ lat: -7.5, lon: 106.8 }, data, wib("2026-12-11T16:00:00")), null);
});

test("teksCuaca: fakta untuk asisten (peringatan, prakiraan, pintu air)", () => {
  const p = bacaCap(contoh("cap-jakarta.xml"), "x")!;
  const pintuAir = bacaPintuAir(contoh("posko.html"));
  const w: Wilayah = { ...contohW, nama: "Kemang, Bogor", lat: -6.5, lon: 106.79 };
  const t = teksCuaca({ lat: -6.49402, lon: 106.79496 }, "Bojonggede", { wilayah: [w], peringatan: [p], pintuAir, diambil: 0 }, wib("2026-12-11T15:00:00"));
  assert.match(t, /PERINGATAN DINI BMKG di Bojonggede: Hujan Lebat dan Petir, sampai 17\.00 WIB/);
  assert.match(t, /wilayah Kemang, Bogor/);
  assert.match(t, /16\.00 Berawan 28°C/);
  assert.match(t, /Bendung Katulampa 29 cm \(Normal/);
  assert.match(t, /Pompa Pasar Ikan 176 cm \(Siaga 3/);
  // jauh dari peringatan → disebut sebagai peringatan lain, bukan di titik itu
  const t2 = teksCuaca({ lat: -6.2111, lon: 106.85025 }, "Manggarai", { wilayah: [contohW], peringatan: [p], pintuAir: [], diambil: 0 }, wib("2026-12-11T15:00:00"));
  assert.doesNotMatch(t2, /PERINGATAN DINI BMKG di Manggarai/);
  assert.match(t2, /Peringatan dini lain/);
  assert.match(t2, /Bojonggede/);
});

test("geojsonCuaca: poligon dibalik ke [lon,lat], pintu air & label wilayah", () => {
  const p = bacaCap(contoh("cap-jakarta.xml"), "x")!;
  const pintuAir = bacaPintuAir(contoh("posko.html"));
  const g = geojsonCuaca({ wilayah: [contohW], peringatan: [p], pintuAir, diambil: 0 }, wib("2026-12-11T16:00:00"));
  assert.equal(g.area.features.length, p.poligon.length);
  const cincin = g.area.features[0].geometry.coordinates[0];
  assert.deepEqual(cincin[0], [106.853, -6.436]);
  assert.deepEqual(cincin.at(-1), cincin[0]); // cincin poligon tertutup
  assert.equal(g.pintu.features.length, 3);
  assert.deepEqual(g.pintu.features[0].properties, { nama: "Bendung Katulampa", tinggi: 29, status: 0 });
  assert.deepEqual(g.wilayah.features[0].properties, { teks: "28° Berawan", hujan: 0 });
  // peringatan kedaluwarsa tidak digambar
  assert.equal(geojsonCuaca({ wilayah: [], peringatan: [p], pintuAir: [], diambil: 0 }, wib("2026-12-11T18:00:00")).area.features.length, 0);
});

test("stasiunIdTerdampak: id stasiun rel di area peringatan", () => {
  const p = bacaCap(contoh("cap-jakarta.xml"), "x")!;
  const id = stasiunIdTerdampak(p);
  assert.ok(id.includes("krl-bojonggede"));
  assert.ok(!id.includes("krl-manggarai"));
});
