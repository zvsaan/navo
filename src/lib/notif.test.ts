import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { bacaCap } from "./cuaca";
import { stasiunPantau, pilihKiriman, isiNotif, jamSenyap, type Langganan } from "./notif";

const cap = bacaCap(readFileSync(join(import.meta.dirname, "contoh-cuaca", "cap-jakarta.xml"), "utf8"), "x")!;
const wib = (s: string) => Date.parse(`${s}+07:00`);
const lg = (stasiun: string[], terkirim: string[] = []): Langganan => ({ endpoint: `https://push.contoh/${stasiun.join("-")}`, keys: { p256dh: "p", auth: "a" }, stasiun, terkirim, diubah: 0 });

test("stasiunPantau: rute tersimpan, stasiun tersimpan, 3 riwayat; tempat → stasiun rel terdekat; tanpa halte/kembar", () => {
  const s = (id: string, label = id) => ({ jenis: "stasiun" as const, id, label });
  const rute = [{ asal: s("krl-bogor"), tujuan: s("krl-manggarai"), kapan: 1 }];
  const riwayat = [
    { asal: { jenis: "tempat" as const, nama: "Rumah", lat: -6.4936, lon: 106.7950, label: "Rumah" }, tujuan: s("krl-bogor"), kapan: 3 },
    { asal: s("krl-depok"), tujuan: s("krl-citayam"), kapan: 2 },
    { asal: s("krl-cilebut"), tujuan: s("krl-bogor"), kapan: 1 },
    { asal: s("krl-tebet"), tujuan: s("krl-bogor"), kapan: 0 }, // riwayat ke-4: tidak ikut
  ];
  const id = stasiunPantau(rute, ["krl-duri"], riwayat);
  assert.deepEqual(new Set(id), new Set(["krl-bogor", "krl-manggarai", "krl-duri", "krl-bojonggede", "krl-depok", "krl-citayam", "krl-cilebut"]));
  assert.ok(!id.includes("krl-tebet"));
  assert.equal(new Set(id).size, id.length);
});

test("jamSenyap 22.00–05.00 WIB", () => {
  assert.equal(jamSenyap(wib("2026-12-11T21:59:00")), false);
  assert.equal(jamSenyap(wib("2026-12-11T22:00:00")), true);
  assert.equal(jamSenyap(wib("2026-12-12T04:59:00")), true);
  assert.equal(jamSenyap(wib("2026-12-12T05:00:00")), false);
});

test("pilihKiriman: hanya yang stasiunnya kena, sekali per peringatan, tidak saat senyap/kedaluwarsa", () => {
  const kena = lg(["krl-bojonggede", "krl-manggarai"]);
  const aman = lg(["krl-manggarai"]);
  const sudah = lg(["krl-bojonggede"], [cap.id]);
  const k = pilihKiriman([kena, aman, sudah], [cap], wib("2026-12-11T15:30:00"));
  assert.equal(k.length, 1);
  assert.equal(k[0].endpoint, kena.endpoint);
  assert.deepEqual(k[0].stasiun, ["Bojonggede"]);
  assert.equal(pilihKiriman([kena], [cap], wib("2026-12-11T17:30:00")).length, 0); // sudah lewat
  assert.equal(pilihKiriman([kena], [cap], wib("2026-12-11T13:30:00")).length, 0); // mulai >1 jam lagi
  assert.equal(pilihKiriman([kena], [{ ...cap, mulai: wib("2026-12-11T22:00:00"), sampai: wib("2026-12-12T01:00:00") }], wib("2026-12-11T23:00:00")).length, 0); // senyap
});

test("isiNotif: judul, isi, tautan ke /cuaca, tag = id peringatan", () => {
  const n = isiNotif({ endpoint: "x", peringatan: cap, stasiun: ["Bojonggede", "Citayam", "Cibinong"] });
  assert.equal(n.title, "Peringatan BMKG: hujan lebat dan petir");
  assert.equal(n.body, "Dekat stasiun Bojonggede, Citayam, +1 lainnya sampai 17.00 WIB.");
  assert.equal(n.url, "/cuaca");
  assert.equal(n.tag, cap.id);
});
