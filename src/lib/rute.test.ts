import { test } from "node:test";
import assert from "node:assert/strict";
import { cariRute, pilihanRute } from "./rute";
import { cariStasiun, jaringan, stasiunById } from "./jaringan";

const id = (q: string) => {
  const s = cariStasiun(q)[0];
  assert.ok(s, `stasiun "${q}" tidak ketemu`);
  return s.id;
};
const ringkas = (r: NonNullable<ReturnType<typeof cariRute>>) =>
  r.langkah.map((l) => (l.jenis === "naik" ? `${l.jalur}:${l.dari}>${l.ke}` : `jalan:${l.dari}>${l.ke}`));

test("cari stasiun dari teks bebas", () => {
  assert.equal(cariStasiun("lebak bulus")[0].id, "mrt-lebak-bulus-bank-syariah-indonesia");
  assert.equal(cariStasiun("Summarecon Mall Kelapa Gading")[0].id, "lrtj-boulevard-utara-summarecon-mall");
  assert.equal(cariStasiun("stasiun manggarai")[0].nama, "Manggarai");
  assert.equal(cariStasiun("bandara")[0].id, "krl-bandara-soekarno-hatta");
  assert.deepEqual(cariStasiun("zzzz"), []);
});

test("Lebak Bulus → Boulevard Utara: MRT, KRL ke Manggarai, LRT Jakarta", () => {
  const r = cariRute({ jenis: "stasiun", id: id("lebak bulus") }, { jenis: "stasiun", id: "lrtj-boulevard-utara-summarecon-mall" })!;
  assert.ok(r);
  const l = ringkas(r);
  assert.equal(l[0], "mrt-ns:Lebak Bulus Bank Syariah Indonesia>Dukuh Atas BNI");
  assert.ok(l.some((x) => x.startsWith("jalan:Dukuh Atas BNI>")), l.join(" | "));
  assert.equal(l.at(-1), "lrt-jakarta:Manggarai>Boulevard Utara Summarecon Mall");
  assert.ok(r.menit > 45 && r.menit < 110, `total ${r.menit} menit`);
});

test("satu jalur tanpa transit", () => {
  const r = cariRute({ jenis: "stasiun", id: id("jakarta kota") }, { jenis: "stasiun", id: id("bogor") })!;
  assert.deepEqual(ringkas(r), ["krl-bogor:Jakarta Kota>Bogor"]);
  assert.equal(r.transit, 0);
  assert.equal(r.stasiun, 23);
  const naik = r.langkah[0];
  assert.ok(naik.jenis === "naik" && naik.arah === "Bogor");
});

test("arah berlawanan & pindah peron di stasiun yang sama", () => {
  const r = cariRute({ jenis: "stasiun", id: id("depok") }, { jenis: "stasiun", id: id("tanah abang") })!;
  const l = ringkas(r);
  assert.ok(l[0].startsWith("krl-bogor:Depok>Manggarai"), l.join(" | "));
  assert.ok(l[1].startsWith("krl-cikarang:Manggarai>Tanah Abang"), l.join(" | "));
  const naik = r.langkah[0];
  assert.ok(naik.jenis === "naik" && naik.arah === "Jakarta Kota");
  assert.equal(r.transit, 1);
});

test("asal & tujuan sama → rute nol atau sangat singkat tidak meledak", () => {
  const s = id("manggarai");
  const r = cariRute({ jenis: "stasiun", id: s }, { jenis: "stasiun", id: s });
  assert.ok(r);
  assert.equal(r!.stasiun, 0);
});

test("dari titik tempat: jalan kaki ke stasiun terdekat lalu naik", () => {
  // dekat Summarecon Mall Kelapa Gading
  const r = cariRute(
    { jenis: "stasiun", id: id("bogor") },
    { jenis: "tempat", nama: "Mall Kelapa Gading", lon: 106.9087, lat: -6.1576 },
  )!;
  assert.ok(r);
  const akhir = r.langkah.at(-1)!;
  assert.equal(akhir.jenis, "jalan");
  assert.equal(akhir.ke, "Mall Kelapa Gading");
});

test("ke bandara memakai KA Bandara, rute biasa tidak", () => {
  const r = cariRute({ jenis: "stasiun", id: id("manggarai") }, { jenis: "stasiun", id: id("bandara") })!;
  assert.ok(r.jalur.includes("ka-bandara"));
  const r2 = cariRute({ jenis: "stasiun", id: id("manggarai") }, { jenis: "stasiun", id: id("duri") })!;
  assert.ok(!r2.jalur.includes("ka-bandara"), ringkas(r2).join(" | "));
});

test("pilihan rute tidak kembar dan semua stasiun valid", () => {
  const p = pilihanRute({ jenis: "stasiun", id: id("lebak bulus") }, { jenis: "stasiun", id: id("bekasi") });
  assert.ok(p.length >= 1);
  const kunci = new Set(p.map((r) => JSON.stringify(ringkas(r))));
  assert.equal(kunci.size, p.length);
  for (const r of p) for (const l of r.langkah) if (l.jenis === "naik") for (const s of l.stasiun) assert.ok(stasiunById(s));
});

test("setiap pasangan stasiun saling terhubung", () => {
  const asal = jaringan.stasiun[0].id;
  let gagal = 0;
  for (const s of jaringan.stasiun) if (!cariRute({ jenis: "stasiun", id: asal }, { jenis: "stasiun", id: s.id })) gagal++;
  assert.equal(gagal, 0);
});

test("KA Bandara tidak dipakai untuk perjalanan yang bukan ke bandara", () => {
  for (const r of pilihanRute({ jenis: "stasiun", id: id("bogor") }, { jenis: "stasiun", id: id("jatimulya") })) {
    assert.ok(!r.jalur.includes("ka-bandara"), r.label);
  }
});
