import { test } from "node:test";
import assert from "node:assert/strict";
import { cariRute, pilihanRute, ruteLewat, modaRute, menitOjek, pengingatTurun, BATAS_JALAN, type Titik, type Langkah } from "./rute";
import { hitungTarif } from "./tarif";
import { cariStasiun, jaringan, stasiunById, namaUnik, stasiunYakin } from "./jaringan";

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
  // BFS pada graf berarah (jalur + transit) agar tetap instan meski ada ribuan halte GTFS
  const adj = new Map<string, string[]>();
  const add = (a: string, b: string) => { const l = adj.get(a); if (l) l.push(b); else adj.set(a, [b]); };
  for (const j of jaringan.jalur) {
    for (const l of j.layanan) {
      for (let i = 0; i < l.stasiun.length - 1; i++) {
        add(l.stasiun[i], l.stasiun[i + 1]);
        if (!j.searah) add(l.stasiun[i + 1], l.stasiun[i]);
      }
    }
  }
  for (const t of jaringan.transit) { add(t.a, t.b); add(t.b, t.a); }
  const asal = jaringan.stasiun[0].id;
  const vis = new Set<string>([asal]);
  const q = [asal];
  while (q.length) {
    const cur = q.shift()!;
    for (const nxt of adj.get(cur) ?? []) if (!vis.has(nxt)) { vis.add(nxt); q.push(nxt); }
  }
  assert.equal(vis.size, jaringan.stasiun.length, `${jaringan.stasiun.length - vis.size} stasiun/halte tidak terhubung`);
  // Pastikan cariRute juga benar-benar menemukan rute ke sampel stasiun/halte di ujung jaringan
  for (const s of [jaringan.stasiun[10], jaringan.stasiun[Math.floor(jaringan.stasiun.length / 2)], jaringan.stasiun.at(-1)!]) {
    assert.ok(cariRute({ jenis: "stasiun", id: asal }, { jenis: "stasiun", id: s.id }), `gagal cariRute ke ${s.id}`);
  }
});

test("KA Bandara tidak dipakai untuk perjalanan yang bukan ke bandara", () => {
  for (const r of pilihanRute({ jenis: "stasiun", id: id("bogor") }, { jenis: "stasiun", id: id("jatimulya") })) {
    assert.ok(!r.jalur.includes("ka-bandara"), r.label);
  }
});

// --- jalan kaki vs ojek/angkot di ujung rute ---
const pamulang: Titik = { jenis: "tempat", nama: "Pamulang", lon: 106.7356, lat: -6.3428 };
const ojekAtauDekat = (r: { langkah: { jenis: string; meter?: number; ojek?: boolean }[] }) =>
  r.langkah.filter((l) => l.jenis === "jalan" && (l.meter ?? 0) > BATAS_JALAN).every((l) => l.ojek);

test("perkiraan ojek: 5 mnt tunggu + jarak jalan raya ±22 km/jam", () => {
  assert.equal(menitOjek(0), 5);
  assert.equal(menitOjek(6000), 27);
});

test("Pamulang → Jurangmangu: langsung ojek ke stasiun, bukan memutar lewat MRT", () => {
  const p = pilihanRute(pamulang, { jenis: "stasiun", id: id("jurangmangu") });
  assert.equal(p[0].label, "Langsung ojek");
  assert.equal(p[0].langkah.length, 1);
  for (const r of p) assert.ok(!r.jalur.some((j) => j.startsWith("mrt")), r.label);
});

test("jarak > 1,5 km ke stasiun selalu ojek/angkot, tidak pernah jalan kaki 1 jam", () => {
  for (const tujuan of ["tanjung priok", "bundaran hi", "bekasi"]) {
    for (const r of pilihanRute(pamulang, { jenis: "stasiun", id: id(tujuan) })) {
      assert.ok(ojekAtauDekat(r), `${tujuan} ${r.label}`);
      const awal = r.langkah[0];
      assert.ok(awal.jenis === "jalan" && awal.menit <= 40, `${tujuan} ${r.label}: ${awal.menit} mnt ke stasiun`);
    }
  }
});

test("pilihan rute dibedakan per moda dan labelnya tidak kembar", () => {
  const p = pilihanRute(pamulang, { jenis: "tempat", nama: "Mall Kelapa Gading", lon: 106.9087, lat: -6.1576 });
  assert.ok(p.length >= 2);
  assert.equal(new Set(p.map((r) => r.label)).size, p.length);
  assert.ok(p.some((r) => r.jalur.includes("lrt-jakarta")), "ada pilihan lewat LRT Jakarta sampai depan mall");
  for (let i = 1; i < p.length; i++) assert.ok(p[i].menit >= p[i - 1].menit, "urut dari tercepat");
});

test("tujuan dekat: jalan kaki saja", () => {
  const a: Titik = { jenis: "tempat", nama: "A", lon: 106.8017, lat: -6.2441 };
  const b: Titik = { jenis: "tempat", nama: "B", lon: 106.8030, lat: -6.2380 };
  assert.equal(pilihanRute(a, b)[0].label, "Jalan kaki");
});

// --- TransJakarta ---
test("bus TransJakarta hanya searah urutan haltenya", () => {
  for (const j of jaringan.jalur.filter((x) => x.searah)) {
    for (const l of j.layanan) {
      const [a, b] = [l.stasiun[0], l.stasiun.at(-1)!];
      const r = cariRute({ jenis: "stasiun", id: a }, { jenis: "stasiun", id: b }, "cepat", new Set(jaringan.jalur.filter((x) => x.id !== j.id).map((x) => x.id)));
      assert.ok(r, `${j.id} ${l.nama}`);
      for (const n of r.langkah) if (n.jenis === "naik") assert.equal(n.arah, stasiunById(b)!.nama, `${j.id} arah`);
    }
  }
});

test("Monas → Blok M menawarkan TJ Koridor 1 langsung", () => {
  const p = pilihanRute({ jenis: "tempat", nama: "Monas", lon: 106.8272, lat: -6.1754 }, { jenis: "tempat", nama: "Blok M Square", lon: 106.8011, lat: -6.2443 });
  const tj = p.find((r) => r.label === "Lewat TJ");
  assert.ok(tj, p.map((r) => r.label).join(", "));
  assert.deepEqual(tj.jalur, ["tj-1"]);
});

test("cari 'Blok M' mendahulukan stasiun, 'halte Blok M' mendahulukan halte", () => {
  assert.ok(!cariStasiun("blok m")[0].id.startsWith("tj-"));
  assert.ok(cariStasiun("halte blok m")[0].id.startsWith("tj-"));
});

test("pindah halte ↔ stasiun terbentuk otomatis (Juanda)", () => {
  assert.ok(jaringan.transit.some((t) => [t.a, t.b].includes("krl-juanda") && [t.a, t.b].includes("tj-juanda")));
});

// --- preferensi pengguna ---
test("preferensi 'jalan kaki': tidak ada ojek, semua ujung jalan kaki", () => {
  for (const r of pilihanRute(pamulang, { jenis: "stasiun", id: id("tanjung priok") }, { akses: "jalan", hindari: [] })) {
    assert.ok(r.langkah.every((l) => l.jenis !== "jalan" || (!l.ojek && !l.motor)), r.label);
  }
});

test("preferensi 'motor sendiri': motor hanya untuk berangkat, ujung tujuan tetap ojek/jalan", () => {
  const mkg: Titik = { jenis: "tempat", nama: "Mall Kelapa Gading", lon: 106.9087, lat: -6.1576 };
  const p = pilihanRute(pamulang, mkg, { akses: "motor", hindari: [] });
  assert.ok(p.length > 0);
  for (const r of p) {
    const ujung = r.langkah.filter((l) => l.jenis === "jalan");
    assert.ok(ujung.slice(1).every((l) => l.jenis === "jalan" && !l.motor), `${r.label}: motor di tengah/akhir`);
  }
  assert.ok(p.some((r) => r.langkah[0].jenis === "jalan" && r.langkah[0].motor), "langkah pertama naik motor");
});

test("preferensi moda: KRL dimatikan → stasiun khusus KRL tetap dicapai lewat moda lain + ojek", () => {
  for (const ke of ["bekasi", "tanjung priok"]) {
    const p = pilihanRute({ jenis: "stasiun", id: id("lebak bulus") }, { jenis: "stasiun", id: id(ke) }, { akses: "otomatis", hindari: ["krl"] });
    assert.ok(p.length > 0, ke);
    for (const r of p) { assert.ok(!r.jalur.some((j) => j.startsWith("krl-")), r.label); assert.ok(!r.abaikanHindari); }
  }
});

test("preferensi moda: kalau tanpa moda itu memang tidak ada rute, semua moda dipakai + tanda", () => {
  const p = pilihanRute({ jenis: "stasiun", id: id("lebak bulus") }, { jenis: "stasiun", id: id("rangkasbitung") }, { akses: "otomatis", hindari: ["krl", "tj"] });
  assert.ok(p.length > 0);
  assert.ok(p.every((r) => r.abaikanHindari));
});

test("pindah berantai digabung jadi satu langkah jalan", () => {
  for (const r of pilihanRute({ jenis: "stasiun", id: id("lebak bulus") }, { jenis: "stasiun", id: id("tanjung priok") }, { akses: "otomatis", hindari: ["krl"] }))
    r.langkah.forEach((l, i) => {
      const pindah = (x?: Langkah) => x?.jenis === "jalan" && !("ojek" in x); // langkah akses selalu punya field ojek
      assert.ok(!(pindah(l) && pindah(r.langkah[i + 1])), r.label);
    });
});

test("nama kembar diberi penanda; halte yang sama nama dengan stasiun ditulis 'Halte …'", () => {
  assert.equal(namaUnik(stasiunById("krl-cawang")!), "Cawang KRL");
  assert.equal(namaUnik(stasiunById("lrtjbd-cawang")!), "Cawang LRT");
  assert.equal(namaUnik(stasiunById("krl-juanda")!), "Juanda");
  assert.equal(namaUnik(stasiunById("tj-juanda")!), "Halte Juanda");
  assert.equal(namaUnik(stasiunById("krl-bogor")!), "Bogor");
  assert.equal(stasiunYakin("cawang"), null, "Cawang ambigu: KRL atau LRT");
  assert.ok(stasiunYakin("bogor"));
  // KRL & LRT Jakarta Manggarai satu simpul transit: bukan ambigu, jangan sampai dicari sebagai tempat umum
  assert.equal(stasiunYakin("Manggarai")?.id, "krl-manggarai");
  assert.equal(stasiunYakin("stasiun manggarai")?.id, "krl-manggarai");
});

test("nama stasiun ditulis bebas: spasi, awalan 'Stasiun KRL', akhiran 'KRL'", () => {
  for (const q of ["Stasiun KRL Jurang Mangu", "jurang mangu", "jurangmangu krl", "st jurangmangu"]) assert.equal(stasiunYakin(q)?.id, "krl-jurangmangu", q);
  assert.equal(stasiunYakin("halte blok m")?.id, "tj-blok-m");
  assert.equal(stasiunYakin("blok m")?.id, "mrt-blok-m-bca");
});

test("pengingatTurun memperingatkan 1 pemberhentian sebelum transit/turun dan saat tiba", () => {
  const r = cariRute({ jenis: "stasiun", id: id("lebak bulus") }, { jenis: "stasiun", id: "lrtj-boulevard-utara-summarecon-mall" })!;
  const naik = r.langkah.filter((l): l is Extract<Langkah, { jenis: "naik" }> => l.jenis === "naik");
  const pertama = naik[0];
  const terakhir = naik.at(-1)!;
  // Masih jauh di awal perjalanan → null
  assert.equal(pengingatTurun(r, pertama.stasiun[0]), null);
  // 1 stasiun sebelum titik transit pertama
  const praTransit = pengingatTurun(r, pertama.stasiun[pertama.stasiun.length - 2]);
  assert.equal(praTransit?.tahap, "sebentar");
  assert.equal(praTransit?.transit, true);
  assert.match(praTransit?.pesan ?? "", /1 stasiun lagi turun .* transit/i);
  // Tepat di titik transit
  const tibaTransit = pengingatTurun(r, pertama.stasiun.at(-1)!);
  assert.equal(tibaTransit?.tahap, "tiba");
  assert.equal(tibaTransit?.transit, true);
  // 1 stasiun sebelum tujuan akhir
  const praAkhir = pengingatTurun(r, terakhir.stasiun[terakhir.stasiun.length - 2]);
  assert.equal(praAkhir?.tahap, "sebentar");
  assert.equal(praAkhir?.transit, false);
  assert.match(praAkhir?.pesan ?? "", /1 stasiun lagi turun/i);
  // Tiba di tujuan akhir
  const tibaAkhir = pengingatTurun(r, terakhir.stasiun.at(-1)!);
  assert.equal(tibaAkhir?.tahap, "tiba");
  assert.equal(tibaAkhir?.transit, false);
});

test("mode 'murah' mencari rute lebih hemat & pilihanRute menandai opsi termurah", () => {
  const dari: Titik = { jenis: "tempat", nama: "Blok M", lon: 106.8011, lat: -6.2443 };
  const ke: Titik = { jenis: "tempat", nama: "Bundaran HI", lon: 106.823, lat: -6.195 };
  const siang = new Date("2026-12-28T04:00:00Z"); // 11.00 WIB
  const cepat = cariRute(dari, ke, "cepat")!;
  const murah = cariRute(dari, ke, "murah")!;
  const rpCepat = hitungTarif(cepat, siang);
  const rpMurah = hitungTarif(murah, siang);
  assert.ok((rpMurah.jaklingko?.total ?? rpMurah.total) <= (rpCepat.jaklingko?.total ?? rpCepat.total), "mode murah tidak boleh lebih mahal dari cepat");

  const opsi = pilihanRute(dari, ke, { akses: "otomatis", hindari: [] }, siang);
  assert.ok(opsi.length >= 2);
  assert.ok(opsi.some((o) => o.termurah), "harus menandai opsi termurah saat tarif antar-pilihan berbeda");
  for (let i = 1; i < opsi.length; i++) assert.ok(opsi[i].menit >= opsi[i - 1].menit, "tetap urut dari tercepat");
});

test("ruteLewat mendukung moda Bus Kota Bodetabek", () => {
  const r = ruteLewat({ jenis: "stasiun", id: "tj-terminal-depok-baru" }, { jenis: "stasiun", id: "tj-stasiun-lrt-harjamukti-1" }, "bodetabek");
  assert.ok(r && r.jalur.includes("depok-k1"), r?.jalur.join(","));
});

test("ruteLewat mode eksklusif (full 1 moda) tidak mencampur moda lain & naik dari halte terdekat", () => {
  const r = ruteLewat(pamulang, { jenis: "stasiun", id: id("tebet") }, "tj", true);
  assert.ok(r, "harus menemukan rute full TransJakarta Pamulang → Tebet");
  assert.deepEqual(modaRute(r!), ["tj"], `harus murni TJ, bukan ${modaRute(r!).join("+")}`);

  const pondokCabe: Titik = { jenis: "tempat", nama: "Pondok Cabe", lon: 106.759, lat: -6.3415 };
  const rPc = ruteLewat(pondokCabe, { jenis: "stasiun", id: id("tebet") }, "tj", true);
  assert.ok(rPc);
  const awal = rPc!.langkah[0];
  assert.ok(awal.jenis === "jalan" && !awal.ojek && (awal.meter ?? 0) <= BATAS_JALAN, "harus berangkat dari halte dekat (jalan kaki), bukan ojek jauh meloncati halte");
});

test("geometri segmen bus & Mikrotrans mengikuti lekukan jalan (tidak jatuh ke garis lurus)", () => {
  const j07 = jaringan.jalur.find((j) => j.id === "jak-07")!;
  for (const l of j07.layanan) {
    const totalTitik = l.segmen.reduce((a, s) => a + s.length, 0);
    assert.ok(totalTitik >= 80, `jak-07 ${l.id} terlalu sedikit titik (${totalTitik})`);
  }
  const j14 = jaringan.jalur.find((j) => j.id === "jak-14")!;
  assert.ok(j14.layanan[0].segmen.reduce((a, s) => a + s.length, 0) >= 150);
  const j28 = jaringan.jalur.find((j) => j.id === "jak-28")!;
  assert.ok(j28.layanan[0].segmen.reduce((a, s) => a + s.length, 0) >= 120);
});
