import { test } from "node:test";
import assert from "node:assert/strict";
import data from "../data/jadwal-krl.json";
import { pilihanJalur, jadwalRute, jamMenit, gantiDi, GANTI_JALUR, punyaJadwal, papanStasiun, ringkasJalur } from "./keberangkatan";
import { pilihanRute } from "./rute";
import { JALUR_BERJADWAL } from "./berjadwal";

// Kamis 10 Des 2026 & Sabtu 12 Des 2026, jam WIB (UTC+7)
const kamis = (hhmm: string) => new Date(`2026-12-10T${hhmm}:00+07:00`);
const sabtu = (hhmm: string) => new Date(`2026-12-12T${hhmm}:00+07:00`);
const menit = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
const st = (id: string) => ({ jenis: "stasiun" as const, id });

test("data jadwal: semua jalur KRL & KA Bandara ada, stasiun dikenal", () => {
  for (const j of ["krl-bogor", "krl-cikarang", "krl-rangkas", "krl-tangerang", "krl-priok", "ka-bandara"]) assert.ok(punyaJadwal(j), j);
  assert.ok(!punyaJadwal("mrt-ns"));
  assert.deepEqual([...new Set(data.perjalanan.map((p) => String(p[1])))].sort(), [...JALUR_BERJADWAL].sort(), "berjadwal.ts harus sama dengan data");
  assert.ok(data.perjalanan.length > 1000, `${data.perjalanan.length} perjalanan`);
});

test("Depok → Jakarta Kota: kereta pertama KA 1125 04.05, tiba 05.04 (sesuai PDF)", () => {
  const o = pilihanJalur("krl-bogor", "krl-depok", "krl-jakarta-kota", menit("04:00"), false)[0];
  assert.equal(o.naik[0].ka, "1125");
  assert.equal(jamMenit(o.berangkat), "04.05");
  assert.equal(jamMenit(o.tiba), "05.04");
});

test("Jurangmangu → Rangkasbitung jam 19.30: urut, tiba setelah berangkat, tidak ada pilihan yang kalah", () => {
  const opsi = pilihanJalur("krl-rangkas", "krl-jurangmangu", "krl-rangkasbitung", menit("19:30"), false);
  assert.equal(opsi[0].naik[0].ka, "1760");
  assert.equal(jamMenit(opsi[0].berangkat), "19.30");
  assert.equal(jamMenit(opsi[0].tiba), "20.51");
  for (let i = 0; i < opsi.length; i++) {
    assert.ok(opsi[i].tiba > opsi[i].berangkat);
    if (i) { assert.ok(opsi[i].berangkat > opsi[i - 1].berangkat); assert.ok(opsi[i].tiba > opsi[i - 1].tiba); }
  }
  // kereta terakhir lewat tengah malam tetap ada (KA 1804 tiba 01.14)
  assert.equal(jamMenit(opsi.at(-1)!.tiba), "01.14");
});

test("kereta yang cuma sampai stasiun antara: ganti kereta dihitung", () => {
  // Jakarta Kota → Bojonggede pagi: sebagian kereta dari Kota cuma sampai Manggarai, lanjut kereta lain
  const opsi = pilihanJalur("krl-bogor", "krl-jakarta-kota", "krl-bojonggede", menit("05:00"), false);
  assert.ok(opsi.length > 10);
  const ganti = opsi.filter((o) => o.naik.length > 1);
  assert.ok(ganti.length > 0, "ada pilihan yang ganti kereta");
  for (const o of ganti) {
    assert.ok(gantiDi(o).length >= 1);
    for (let i = 1; i < o.naik.length; i++) assert.ok(o.naik[i].berangkat >= o.naik[i - 1].tiba + 2, "waktu ganti minimal 2 menit");
  }
});

test("Sabtu: kereta yang batal di akhir pekan tidak muncul", () => {
  const batal = new Set(data.perjalanan.filter((p) => p[2] === 1).map((p) => String(p[0])));
  assert.ok(batal.size > 0);
  const opsi = pilihanJalur("krl-bogor", "krl-bogor", "krl-jakarta-kota", 0, true);
  assert.ok(opsi.length > 20);
  assert.ok(opsi.every((o) => o.naik.every((n) => !batal.has(n.ka))));
});

test("jadwalRute: Jurangmangu → Rangkasbitung, Kamis 20.00", () => {
  const [r] = pilihanRute(st("krl-jurangmangu"), st("krl-rangkasbitung"));
  const j = jadwalRute(r, kamis("20:00"))!;
  assert.equal(j.dari, "Jurangmangu");
  assert.equal(j.sampai, "Rangkasbitung");
  assert.equal(j.libur, false);
  assert.equal(j.sebagian, false);
  assert.ok(j.opsi[0].berangkat >= menit("20:00"));
  assert.equal(j.besok, null);
});

test("jadwalRute: pindah jalur (Bogor → Tanah Abang lewat Manggarai) disambung dengan jeda pindah", () => {
  const r = pilihanRute(st("krl-bogor"), st("krl-tanah-abang")).find((p) => p.langkah.filter((l) => l.jenis === "naik").length === 2 && p.langkah.every((l) => l.jenis !== "naik" || punyaJadwal(l.jalur)));
  assert.ok(r, "ada rute KRL dua jalur");
  const j = jadwalRute(r, kamis("07:00"))!;
  assert.equal(j.dari, "Bogor");
  assert.equal(j.sampai, "Tanah Abang");
  const o = j.opsi[0];
  const pindah = o.naik.findIndex((n, i) => i > 0 && n.jalur !== o.naik[i - 1].jalur);
  assert.ok(pindah > 0);
  assert.ok(o.naik[pindah].berangkat >= o.naik[pindah - 1].tiba + GANTI_JALUR);
});

test("jadwalRute: rute tanpa KRL tidak punya jadwal; MRT lalu KRL → jadwal mulai dari stasiun KRL", () => {
  const [mrt] = pilihanRute(st("mrt-lebak-bulus-bank-syariah-indonesia"), st("mrt-bundaran-hi-bank-jakarta"));
  assert.equal(jadwalRute(mrt, kamis("08:00")), null);
  const r = pilihanRute(st("mrt-lebak-bulus-bank-syariah-indonesia"), st("krl-tanah-abang")).find((p) => {
    const naik = p.langkah.filter((l) => l.jenis === "naik");
    return naik.length > 1 && !punyaJadwal(naik[0].jalur) && naik.some((l) => punyaJadwal(l.jalur));
  });
  assert.ok(r, "ada rute MRT lalu KRL");
  const j = jadwalRute(r, kamis("08:00"))!;
  const i = r.langkah.findIndex((l) => l.jenis === "naik" && punyaJadwal(l.jalur));
  const sebelum = r.langkah.slice(0, i).reduce((t, l) => t + l.menit + (l.jenis === "naik" ? l.tunggu : 0), 0);
  assert.notEqual(j.dari, "Lebak Bulus Bank Syariah Indonesia");
  assert.ok(j.opsi[0].berangkat >= menit("08:00") + sebelum, "kereta pertama setelah sampai di stasiun KRL");
});

test("jadwalRute: sudah lewat kereta terakhir → kereta pertama besok", () => {
  const [r] = pilihanRute(st("krl-jakarta-kota"), st("krl-tanjung-priuk"));
  const j = jadwalRute(r, kamis("23:59"))!;
  assert.equal(j.opsi.length, 0);
  assert.ok(j.besok);
  assert.ok(j.besok!.berangkat < menit("07:00"));
});

test("papan stasiun: kereta berikutnya dari Manggarai, urut jam, punya beberapa arah", () => {
  const p = papanStasiun("krl-manggarai", kamis("08:00"))!;
  assert.ok(p.arah.length >= 4, `arah: ${p.arah.map((a) => a.kunci).join(",")}`);
  assert.ok(p.daftar.length > 50);
  assert.ok(p.daftar[0].jam >= menit("08:00"));
  for (let i = 1; i < p.daftar.length; i++) assert.ok(p.daftar[i].jam >= p.daftar[i - 1].jam);
  assert.ok(p.daftar.every((b) => b.tujuan !== "krl-manggarai"), "kereta yang berakhir di Manggarai bukan keberangkatan");
  assert.deepEqual(p.besok, []);
});

test("papan stasiun: stasiun ujung hanya satu arah, label arah = tujuan terbanyak", () => {
  const p = papanStasiun("krl-bogor", kamis("10:00"))!;
  const bogor = p.arah.filter((a) => a.jalur === "krl-bogor");
  assert.equal(bogor.length, 1);
  assert.equal(bogor[0].ke, "krl-jakarta-kota");
});

test("papan stasiun: akhir pekan tanpa kereta yang batal Sabtu/Minggu", () => {
  const batal = new Set(data.perjalanan.filter((p) => p[2] === 1).map((p) => String(p[0])));
  assert.ok(batal.size > 0);
  const p = papanStasiun("krl-manggarai", sabtu("05:00"))!;
  assert.ok(p.libur);
  assert.ok(p.daftar.every((b) => !batal.has(b.ka)));
});

test("papan stasiun: lewat tengah malam masih tampil, dan setelah habis tampil kereta pertama besok", () => {
  // cari satu perhentian >= 24.00 di data, lalu buka papannya di dini hari berikutnya
  let contoh: { s: string; m: number; ka: string } | null = null;
  for (const p of data.perjalanan) {
    const h = p.slice(3) as number[];
    for (let i = 0; i < h.length - 2 && !contoh; i += 2) if (h[i + 1] > 1440 && p[2] === 0) contoh = { s: data.stasiun[h[i]], m: h[i + 1], ka: String(p[0]) };
    if (contoh) break;
  }
  assert.ok(contoh, "ada kereta lewat tengah malam");
  const jam = contoh!.m - 1440 - 1;
  const p = papanStasiun(contoh!.s, new Date(`2026-12-11T${String(Math.floor(jam / 60)).padStart(2, "0")}:${String(jam % 60).padStart(2, "0")}:00+07:00`))!;
  assert.ok(p.daftar.some((b) => b.ka === contoh!.ka && b.jam === contoh!.m - 1440));
  const habis = papanStasiun("krl-bogor", kamis("23:59"))!;
  if (!habis.daftar.length) assert.ok(habis.besok.length >= 1 && habis.besok[0].jam < menit("06:00"));
  assert.equal(papanStasiun("mrt-lebak-bulus-bank-syariah-indonesia", kamis("08:00")), null);
});

test("ringkasan jalur: dua arah, jam pertama/terakhir & jarak antar-kereta dari jadwal resmi", () => {
  const r = ringkasJalur("krl-bogor")!;
  assert.equal(r.arah.length, 2);
  assert.deepEqual(new Set(r.arah.map((a) => a.ke)), new Set(["krl-jakarta-kota", "krl-bogor"]));
  for (const a of r.arah) {
    assert.ok(a.pertama.jam < menit("05:00"), `pertama ${jamMenit(a.pertama.jam)}`);
    assert.ok(a.terakhir.jam > menit("22:00"), `terakhir ${jamMenit(a.terakhir.jam)}`);
    assert.ok(a.sibuk! >= 2 && a.sibuk! <= a.siang!, `sibuk ${a.sibuk} siang ${a.siang}`);
  }
  assert.ok(r.kerja > 300 && r.libur <= r.kerja);
  assert.equal(ringkasJalur("mrt-jakarta"), null);
});
