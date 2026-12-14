import { test } from "node:test";
import assert from "node:assert/strict";
import { saranTanya } from "./saran-tanya";

const st = (id: string, label: string) => ({ jenis: "stasiun" as const, id, label });
const riwayat = [
  { asal: st("krl-depok", "Depok KRL"), tujuan: st("krl-sudirman", "Sudirman KRL"), kapan: 2 },
  { asal: st("krl-bogor", "Bogor KRL"), tujuan: st("krl-manggarai", "Manggarai KRL"), kapan: 1 },
];
const jam = (hari: string, hhmm: string) => new Date(`${hari}T${hhmm}:00+07:00`);
const kamis = (hhmm: string) => jam("2026-12-10", hhmm);
let benih = 1;
const acak = () => { benih = (benih * 16807) % 2147483647; return benih / 2147483647; };

test("selalu 4 contoh, tidak ada yang kembar", () => {
  for (let i = 0; i < 30; i++) {
    const s = saranTanya([], [], kamis("12:00"), acak);
    assert.equal(s.length, 4);
    assert.equal(new Set(s.map((x) => x.teks)).size, 4);
    assert.ok(s.every((x) => !x.pribadi));
  }
});

test("riwayat dipakai paling banyak 2; pagi searah, sore jadi rute pulang", () => {
  const pagi = saranTanya(riwayat, ["Ke Ancol naik apa?"], kamis("07:30"), acak);
  assert.deepEqual(pagi.filter((x) => x.pribadi).map((x) => x.teks), ["Dari Depok ke Sudirman", "Ke Ancol naik apa?"]);
  const sore = saranTanya(riwayat, [], kamis("17:30"), acak);
  assert.deepEqual(sore.filter((x) => x.pribadi).map((x) => x.teks), ["Pulang dari Sudirman ke Depok", "Dari Bogor ke Manggarai"]);
  assert.equal(sore.length, 4);
});

test("contoh umum berganti tiap kali dibuka", () => {
  const a = new Set(Array.from({ length: 10 }, () => saranTanya([], [], kamis("12:00")).map((x) => x.teks).join("|")));
  assert.ok(a.size > 5);
});

test("pagi hari kerja ke kantor, akhir pekan ke tempat jalan-jalan", () => {
  const kantor = /Sudirman|SCBD|Kuningan|Thamrin|Gatot Subroto|Bundaran HI|Kemayoran/;
  for (let i = 0; i < 20; i++) {
    for (const s of saranTanya([], [], kamis("07:00"), acak)) if (!s.teks.includes(" lewat ") && !s.teks.startsWith("Hujan")) assert.match(s.teks, kantor);
    for (const s of saranTanya([], [], jam("2026-12-12", "07:00"), acak)) if (!s.teks.includes(" lewat ") && !s.teks.startsWith("Hujan")) assert.doesNotMatch(s.teks, kantor);
  }
});

test("pertanyaan jalur TransJakarta memakai kata halte", () => {
  for (let i = 0; i < 200; i++) for (const x of saranTanya([], [], kamis("12:00"), acak)) if (x.teks.startsWith("TransJakarta")) assert.match(x.teks, /lewat halte/);
});

test("sesekali ada contoh pertanyaan cuaca yang sesuai jam", () => {
  const sore = new Set<string>();
  for (let i = 0; i < 200; i++) for (const x of saranTanya([], [], kamis("16:00"), acak)) if (x.teks.startsWith("Hujan")) sore.add(x.teks);
  assert.ok(sore.size > 0);
  for (const t of sore) assert.match(t, /^Hujan nggak di .+ sore ini\?$/);
  for (let i = 0; i < 50; i++) assert.ok(saranTanya([], [], kamis("07:00"), acak).filter((x) => x.teks.startsWith("Hujan")).length <= 1);
});
