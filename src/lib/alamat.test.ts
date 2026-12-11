import { test } from "node:test";
import assert from "node:assert/strict";
import { keAlamat, dariAlamat, bacaTitik, tulisTitik, judulLayar, type Layar, type Konteks } from "./alamat";

const kosong: Konteks = { asal: null, tujuan: null, jalurPeta: null };
const manggarai = bacaTitik("krl-manggarai")!;
const tempat = { jenis: "tempat" as const, nama: "Summarecon Mall, Kelapa Gading", lat: -6.15712, lon: 106.90861, label: "Summarecon Mall, Kelapa Gading" };

test("setiap halaman punya alamat sendiri", () => {
  const kasus: [Layar, string][] = [
    [{ j: "beranda" }, "/"],
    [{ j: "semua" }, "/jalur"],
    [{ j: "semua", moda: "krl" }, "/jalur?moda=krl"],
    [{ j: "jalur", id: "krl-bogor" }, "/jalur/krl-bogor"],
    [{ j: "stasiun", id: "krl-manggarai" }, "/stasiun/krl-manggarai"],
    [{ j: "rute" }, "/rute"],
    [{ j: "peta", fokus: "jaringan" }, "/peta"],
    [{ j: "tanya" }, "/tanya"],
    [{ j: "simpan" }, "/tersimpan"],
    [{ j: "sumber" }, "/sumber"],
    [{ j: "sumber", tab: "tarif" }, "/sumber/tarif"],
    [{ j: "jadwal" }, "/jadwal"],
    [{ j: "jadwal", id: "krl-manggarai" }, "/jadwal/krl-manggarai"],
    [{ j: "cuaca" }, "/cuaca"],
  ];
  for (const [l, url] of kasus) assert.equal(keAlamat(l, kosong), url);
});

test("rute dan peta rute menulis asal & tujuan; peta jaringan menulis jalur yang disorot", () => {
  const k = { asal: manggarai, tujuan: tempat, jalurPeta: "krl-bogor" };
  assert.equal(keAlamat({ j: "rute" }, k), "/rute?dari=krl-manggarai&ke=@-6.15712,106.90861,Summarecon+Mall,+Kelapa+Gading");
  assert.equal(keAlamat({ j: "peta", fokus: "rute" }, k), "/peta?dari=krl-manggarai&ke=@-6.15712,106.90861,Summarecon+Mall,+Kelapa+Gading");
  assert.equal(keAlamat({ j: "peta", fokus: "jaringan" }, k), "/peta?jalur=krl-bogor");
  assert.equal(keAlamat({ j: "rute" }, { ...kosong, tujuan: manggarai }), "/rute?ke=krl-manggarai");
});

test("alamat bolak-balik: tulis lalu baca menghasilkan halaman & titik yang sama", () => {
  const k = { asal: manggarai, tujuan: tempat, jalurPeta: null };
  const url = new URL(keAlamat({ j: "rute" }, k), "https://x");
  const h = dariAlamat(url.pathname, url.search);
  assert.deepEqual(h.tumpuk.map((l) => l.j), ["beranda", "rute"]);
  assert.deepEqual(h.asal, manggarai);
  assert.deepEqual(h.tujuan, tempat);
  assert.equal(tulisTitik(h.tujuan!), tulisTitik(tempat));
});

test("link langsung menyertakan halaman induk supaya tombol kembali tidak keluar aplikasi", () => {
  const j = (p: string, s = "") => dariAlamat(p, s).tumpuk.map((l) => ("id" in l && l.id ? `${l.j}:${l.id}` : l.j));
  assert.deepEqual(j("/"), ["beranda"]);
  assert.deepEqual(j("/jalur/krl-bogor"), ["beranda", "semua", "jalur:krl-bogor"]);
  assert.deepEqual(dariAlamat("/jalur/krl-bogor").tumpuk[1], { j: "semua", moda: "krl" });
  assert.deepEqual(dariAlamat("/jalur", "?moda=lrt").tumpuk[1], { j: "semua", moda: "lrt" });
  assert.equal(dariAlamat("/jalur", "?moda=kapal").kenal, false);
  assert.deepEqual(j("/stasiun/krl-manggarai"), ["beranda", "stasiun:krl-manggarai"]);
  assert.deepEqual(j("/jadwal/krl-manggarai"), ["beranda", "jadwal", "jadwal:krl-manggarai"]);
  assert.deepEqual(j("/peta", "?dari=krl-manggarai&ke=krl-bogor"), ["beranda", "rute", "peta"]);
  assert.deepEqual(j("/tersimpan/"), ["beranda", "simpan"]);
  assert.deepEqual(j("/cuaca"), ["beranda", "cuaca"]);
  assert.equal(dariAlamat("/cuaca/x").kenal, false);
});

test("alamat ngawur jatuh ke Beranda / halaman induk dan ditandai tidak dikenal", () => {
  assert.deepEqual(dariAlamat("/stasiun/tidak-ada").tumpuk, [{ j: "beranda" }]);
  assert.equal(dariAlamat("/stasiun/tidak-ada").kenal, false);
  assert.deepEqual(dariAlamat("/jalur/ngawur").tumpuk.map((l) => l.j), ["beranda", "semua"]);
  assert.equal(dariAlamat("/apa-ini").kenal, false);
  assert.equal(dariAlamat("/sumber/xx").kenal, false);
  assert.equal(dariAlamat("/jalur/krl-bogor/lebih").kenal, false);
  assert.equal(dariAlamat("/peta", "?jalur=ngawur").jalurPeta, null);
  assert.equal(bacaTitik("@999,1,X"), null);
  assert.equal(bacaTitik("@abc,1,X"), null);
  assert.equal(dariAlamat("/stasiun/%E0%A4%A").kenal, false);
});

test("judul tab mengikuti halaman", () => {
  assert.equal(judulLayar({ j: "stasiun", id: "krl-manggarai" }, kosong), "Manggarai KRL · Navo");
  assert.match(judulLayar({ j: "jalur", id: "krl-bogor" }, kosong), /Bogor.* · Navo$/);
  assert.equal(judulLayar({ j: "rute" }, { asal: manggarai, tujuan: tempat, jalurPeta: null }), "Manggarai KRL → Summarecon Mall, Kelapa Gading · Navo");
});
