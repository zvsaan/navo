// Tata letak peta rute skematik (gaya peta KRL: garis lurus, sudut 45°).
// Titik jangkar ditentukan manual (satuan grid); stasiun di antaranya dibagi rata sepanjang garis.
// Label ditempatkan otomatis: dicoba 8 posisi, dipilih yang paling sedikit menabrak garis/label lain.
// Dipakai oleh scripts/bangun-skema.ts → src/data/skema.json (dihitung sekali, bukan di browser).
import { jaringan, jalurById, stasiunRel, jalurRel, halte, stasiunById, type NamaJaringan } from "./jaringan";

// Peta skema hanya kereta: halte & jalur TransJakarta tidak ikut digambar.
const transitRel = jaringan.transit.filter((t) => !halte(stasiunById(t.a)!) && !halte(stasiunById(t.b)!));

export type P = [number, number];
type Entri = { n: string; p?: P } | { b: P };
type SpekBiasa = { id: string; jalur: string; isi: Entri[] };
type SpekSalin = { id: string; jalur: string; geser: number; ikut: [string, string, string][]; ekor?: Entri[]; berhenti?: string[] };
type Spek = SpekBiasa | SpekSalin;

const JAR: Record<string, NamaJaringan> = Object.fromEntries(jalurRel.map((j) => [j.id, j.jaringan]));

export const SPEK: Spek[] = [
  { id: "bogor", jalur: "krl-bogor", isi: [
    { n: "Jakarta Kota", p: [22, 4] }, { n: "Jayakarta" }, { n: "Mangga Besar" }, { n: "Sawah Besar" }, { n: "Juanda", p: [22, 9.6] },
    { n: "Gondangdia" }, { n: "Cikini", p: [22, 13.2] }, { n: "Manggarai", p: [22, 17] }, { n: "Tebet" }, { n: "Cawang", p: [22, 19.4] },
    { n: "Duren Kalibata", p: [22, 21] }, { n: "Pasar Minggu Baru" }, { n: "Pasar Minggu" }, { n: "Tanjung Barat" }, { n: "Lenteng Agung" },
    { n: "Universitas Pancasila" }, { n: "Universitas Indonesia" }, { n: "Pondok Cina" }, { n: "Depok Baru" }, { n: "Depok" },
    { n: "Citayam", p: [22, 33] }, { n: "Bojonggede" }, { n: "Cilebut" }, { n: "Bogor", p: [22, 36.6] },
  ] },
  { id: "nambo", jalur: "krl-bogor", isi: [{ n: "Citayam", p: [22, 33] }, { n: "Cibinong" }, { n: "Nambo", p: [26.5, 33] }] },
  { id: "cik-a", jalur: "krl-cikarang", isi: [
    { n: "Cikarang", p: [44, 17] }, { n: "Metland Telagamurni" }, { n: "Cibitung" }, { n: "Tambun" }, { n: "Bekasi Timur" }, { n: "Bekasi" },
    { n: "Kranji" }, { n: "Cakung" }, { n: "Klender Baru" }, { n: "Buaran" }, { n: "Klender" }, { n: "Jatinegara", p: [28, 17] },
    { n: "Pondok Jati" }, { n: "Kramat" }, { n: "Gang Sentiong" }, { n: "Pasar Senen", p: [28, 8] }, { n: "Kemayoran", p: [28, 5.5] },
    { b: [28, 4] }, { b: [25, 1] }, { n: "Rajawali", p: [23, 1] }, { n: "Kampung Bandan", p: [19, 1] },
  ] },
  { id: "cik-b", jalur: "krl-cikarang", isi: [
    { n: "Kampung Bandan", p: [19, 1] }, { n: "Angke", p: [14, 6] }, { n: "Duri", p: [14, 9] }, { n: "Tanah Abang", p: [14, 13] },
    { n: "BNI City", p: [14.8, 14] }, { n: "Sudirman", p: [17.2, 14] }, { b: [17.8, 14] }, { b: [20.8, 17] }, { n: "Manggarai", p: [22, 17] },
    { n: "Matraman" }, { n: "Jatinegara", p: [28, 17] },
  ] },
  { id: "priok", jalur: "krl-priok", isi: [
    { n: "Jakarta Kota", p: [22, 4] }, { n: "Kampung Bandan", p: [19, 1] }, { b: [19, -1] }, { n: "Ancol", p: [24, -1] }, { n: "Tanjung Priuk", p: [30, -1] },
  ] },
  { id: "tangerang", jalur: "krl-tangerang", isi: [
    { n: "Duri", p: [14, 9] }, { n: "Grogol" }, { n: "Pesing" }, { n: "Taman Kota" }, { n: "Bojong Indah" }, { n: "Rawa Buaya" },
    { n: "Kalideres" }, { n: "Poris" }, { n: "Batu Ceper" }, { n: "Tanah Tinggi" }, { n: "Tangerang", p: [1, 9] },
  ] },
  { id: "rangkas", jalur: "krl-rangkas", isi: [
    { n: "Tanah Abang", p: [14, 13] }, { b: [12, 15] }, { n: "Palmerah" }, { b: [12, 18] }, { n: "Kebayoran" }, { b: [8, 22] }, { n: "Pondok Ranji" },
    { n: "Jurangmangu" }, { n: "Sudimara" }, { n: "Rawa Buntu" }, { n: "Serpong" }, { n: "Cisauk" }, { n: "Cicayur" }, { n: "Jatake" },
    { n: "Parungpanjang" }, { n: "Cilejit" }, { n: "Daru" }, { n: "Tenjo" }, { n: "Tigaraksa" }, { n: "Maja" }, { n: "Citeras" },
    { n: "Rangkasbitung", p: [8, 42] },
  ] },
  { id: "bandara", jalur: "ka-bandara", geser: 0.42,
    ikut: [["bogor", "Bogor", "Manggarai"], ["cik-b", "Manggarai", "Duri"], ["tangerang", "Duri", "Batu Ceper"]],
    ekor: [{ b: [1.6, 7] }, { n: "Bandara Soekarno Hatta", p: [1.6, 4] }],
    berhenti: ["Bogor", "Depok Baru", "Manggarai", "BNI City", "Duri", "Rawa Buaya", "Batu Ceper", "Bandara Soekarno Hatta"] },
  { id: "mrt", jalur: "mrt-ns", isi: [
    { n: "Bundaran HI Bank Jakarta", p: [16, 10.4] }, { n: "Dukuh Atas BNI", p: [16, 12] }, { n: "Setiabudi Astra" }, { n: "Bendungan Hilir" },
    { n: "Istora Mandiri" }, { n: "Senayan Mastercard", p: [16, 19] }, { b: [16, 19.5] }, { n: "ASEAN Headquarters" }, { n: "Blok M BCA" },
    { b: [12.5, 23] }, { n: "Blok A VISA" }, { n: "Haji Nawi" }, { n: "Cipete Raya TUKU" }, { n: "Fatmawati Indomaret" },
    { n: "Lebak Bulus Bank Syariah Indonesia", p: [12.5, 27] },
  ] },
  { id: "lrtj", jalur: "lrt-jakarta", isi: [
    { n: "Manggarai", p: [23, 16] }, { n: "Proklamasi" }, { n: "Matraman" }, { b: [25.4, 13.6] }, { n: "Pramuka" }, { n: "Rawamangun" },
    { n: "Velodrome" }, { b: [31, 13.6] }, { n: "Equestrian" }, { n: "Pulomas" }, { n: "Boulevard Selatan" },
    { n: "Boulevard Utara Summarecon Mall" }, { n: "Kelapa Gading", p: [36, 8.6] },
  ] },
  { id: "cibubur", jalur: "lrt-cibubur", isi: [
    { n: "Dukuh Atas Bank Syariah Indonesia", p: [18.6, 12.4] }, { n: "Setiabudi", p: [18.6, 13.9] }, { n: "Rasuna Said", p: [18.6, 15.8] }, { n: "Kuningan" },
    { n: "Pancoran", p: [18.6, 18.6] }, { b: [18.6, 20] }, { n: "Cikoko", p: [21, 20] }, { n: "Ciliwung", p: [23.3, 20] }, { n: "Cawang", p: [25, 20] },
    { n: "Taman Mini" }, { n: "Kampung Rambutan" }, { n: "Ciracas" }, { n: "Harjamukti", p: [25, 27] },
  ] },
  { id: "bekasi", jalur: "lrt-bekasi", geser: -0.42,
    ikut: [["cibubur", "Dukuh Atas Bank Syariah Indonesia", "Cawang"]],
    ekor: [{ n: "Halim" }, { n: "Jatibening Baru" }, { n: "Cikunir 1" }, { n: "Cikunir 2" }, { n: "Bekasi Barat" }, { n: "Jatimulya", p: [37, 20] }] },
];

// ---------- geometri kecil ----------
const tambah = (a: P, b: P): P => [a[0] + b[0], a[1] + b[1]];
const kurang = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1]];
const kali = (a: P, k: number): P => [a[0] * k, a[1] * k];
const panjang = (a: P) => Math.hypot(a[0], a[1]);
const satuan = (a: P): P => { const l = panjang(a) || 1; return [a[0] / l, a[1] / l]; };

function rapikan(t: P[]): P[] {
  return t.filter((p, i) => i === 0 || panjang(kurang(p, t[i - 1])) > 1e-6);
}
function kumulatif(t: P[]) {
  const s = [0];
  for (let i = 1; i < t.length; i++) s.push(s[i - 1] + panjang(kurang(t[i], t[i - 1])));
  return s;
}
function titikDi(t: P[], s: number[], jarak: number): { p: P; arah: P } {
  for (let i = 1; i < t.length; i++) {
    if (jarak <= s[i] + 1e-9 || i === t.length - 1) {
      const seg = kurang(t[i], t[i - 1]);
      const k = s[i] === s[i - 1] ? 0 : (jarak - s[i - 1]) / (s[i] - s[i - 1]);
      return { p: tambah(t[i - 1], kali(seg, Math.max(0, Math.min(1, k)))), arah: satuan(seg) };
    }
  }
  return { p: t[0], arah: [1, 0] };
}
function proyeksiJarak(t: P[], s: number[], p: P) {
  let terbaik = 0, dMin = Infinity;
  for (let i = 1; i < t.length; i++) {
    const seg = kurang(t[i], t[i - 1]);
    const L2 = seg[0] ** 2 + seg[1] ** 2 || 1;
    const k = Math.max(0, Math.min(1, ((p[0] - t[i - 1][0]) * seg[0] + (p[1] - t[i - 1][1]) * seg[1]) / L2));
    const q = tambah(t[i - 1], kali(seg, k));
    const d = panjang(kurang(p, q));
    if (d < dMin) { dMin = d; terbaik = s[i - 1] + k * Math.sqrt(L2); }
  }
  return terbaik;
}
function geserGaris(t: P[], d: number): P[] {
  return t.map((p, i) => {
    const n1 = i > 0 ? satuan(kurang(p, t[i - 1])) : null;
    const n2 = i < t.length - 1 ? satuan(kurang(t[i + 1], p)) : null;
    const norm = (v: P): P => [v[1], -v[0]]; // kiri arah jalan (y ke bawah)
    if (!n1) return tambah(p, kali(norm(n2!), d));
    if (!n2) return tambah(p, kali(norm(n1), d));
    const a = norm(n1), b = norm(n2);
    const m = satuan(tambah(a, b));
    const cos = m[0] * a[0] + m[1] * a[1] || 1;
    return tambah(p, kali(m, d / cos));
  });
}

type HasilSpek = { id: string; jalur: string; garis: P[]; stasiun: { nama: string; p: P; arah: P }[] };

function hitungBiasa(sp: SpekBiasa): HasilSpek {
  const jangkar = sp.isi.map((e) => ("b" in e ? e.b : e.p ?? null));
  const garis = rapikan(jangkar.filter((x): x is P => !!x));
  const s = kumulatif(garis);
  const jarakJangkar = jangkar.map((p) => (p ? proyeksiJarak(garis, s, p) : null));
  const stasiun: HasilSpek["stasiun"] = [];
  let i = 0;
  while (i < sp.isi.length) {
    const e = sp.isi[i];
    if ("b" in e) { i++; continue; }
    if (e.p) { const t = titikDi(garis, s, jarakJangkar[i]!); stasiun.push({ nama: e.n, p: e.p, arah: t.arah }); i++; continue; }
    // rentetan stasiun tanpa koordinat: bagi rata antara jangkar stasiun sebelum & sesudahnya
    let a = i - 1; while (a >= 0 && !(("n" in sp.isi[a]) && (sp.isi[a] as { p?: P }).p)) a--;
    let b = i; while (b < sp.isi.length && !(("n" in sp.isi[b]) && (sp.isi[b] as { p?: P }).p)) b++;
    const tanpa = sp.isi.slice(i, b).filter((x) => "n" in x) as { n: string }[];
    const sa = jarakJangkar[a]!, sb = jarakJangkar[b]!;
    tanpa.forEach((x, k) => { const t = titikDi(garis, s, sa + ((sb - sa) * (k + 1)) / (tanpa.length + 1)); stasiun.push({ nama: x.n, p: t.p, arah: t.arah }); });
    i = b;
  }
  return { id: sp.id, jalur: sp.jalur, garis, stasiun };
}

function hitungSalin(sp: SpekSalin, sudah: Map<string, HasilSpek>): HasilSpek {
  let dasar: P[] = [];
  const titikStasiun: { nama: string; p: P }[] = [];
  for (const [sid, dari, ke] of sp.ikut) {
    const h = sudah.get(sid)!;
    const s = kumulatif(h.garis);
    const pa = h.stasiun.find((x) => x.nama === dari)!.p, pb = h.stasiun.find((x) => x.nama === ke)!.p;
    const da = proyeksiJarak(h.garis, s, pa), db = proyeksiJarak(h.garis, s, pb);
    const [lo, hi] = da < db ? [da, db] : [db, da];
    let bagian: P[] = [titikDi(h.garis, s, lo).p, ...h.garis.filter((_, k) => s[k] > lo + 1e-6 && s[k] < hi - 1e-6), titikDi(h.garis, s, hi).p];
    if (da > db) bagian = bagian.reverse();
    dasar = rapikan([...dasar, ...bagian]);
    for (const st of h.stasiun) {
      const d = proyeksiJarak(h.garis, s, st.p);
      if (d >= lo - 1e-6 && d <= hi + 1e-6 && !titikStasiun.some((x) => x.nama === st.nama)) titikStasiun.push({ nama: st.nama, p: st.p });
    }
  }
  if (sp.ekor?.length) {
    const ekor = hitungBiasa({ id: "", jalur: sp.jalur, isi: [{ n: titikStasiun.at(-1)!.nama, p: dasar.at(-1)! }, ...sp.ekor] });
    dasar = rapikan([...dasar, ...ekor.garis.slice(1)]);
    for (const st of ekor.stasiun.slice(1)) titikStasiun.push({ nama: st.nama, p: st.p });
  }
  const s = kumulatif(dasar);
  const garis = geserGaris(dasar, sp.geser);
  const sG = kumulatif(garis);
  const stasiun = titikStasiun
    .filter((x) => !sp.berhenti || sp.berhenti.includes(x.nama))
    .map((x) => {
      const d = proyeksiJarak(dasar, s, x.p);
      const t = titikDi(dasar, s, d);
      const norm: P = [t.arah[1], -t.arah[0]];
      return { nama: x.nama, p: tambah(t.p, kali(norm, sp.geser)), arah: titikDi(garis, sG, d).arah };
    });
  return { id: sp.id, jalur: sp.jalur, garis, stasiun };
}

// Nama di peta tanpa nama sponsor (biar ringkas, seperti peta cetak)
const SPONSOR = [" Bank Syariah Indonesia", " Bank Jakarta", " Mastercard", " Mandiri", " Astra", " BCA", " VISA", " TUKU", " Indomaret", " Summarecon Mall", " BNI"];
export function namaPendek(nama: string) {
  let n = nama;
  for (const s of SPONSOR) n = n.replace(s, "");
  return n.replace("Universitas ", "Univ. ").replace("Bandara Soekarno Hatta", "Bandara Soekarno-Hatta").replace(" Headquarters", "");
}

export type LabelSkema = { x: number; y: number; rot: number; anchor: "start" | "end" | "middle"; teks: string };
export type StasiunSkema = { id: string; nama: string; posisi: P[]; transit: boolean; ujung: boolean; label: LabelSkema };
export type GarisSkema = { id: string; jalur: string; warna: string; titik: P[] };
export type Skema = { batas: [number, number, number, number]; garis: GarisSkema[]; stasiun: StasiunSkema[]; jalan: [P, P][] };

const FONT = 0.42;
const LEBAR_HURUF = 0.245;

export function hitungSkema(): Skema {
  const hasil = new Map<string, HasilSpek>();
  for (const sp of SPEK) hasil.set(sp.id, "geser" in sp ? hitungSalin(sp, hasil) : hitungBiasa(sp));

  // kelompokkan per stasiun (id dari data jaringan)
  const idDari = (jalur: string, nama: string) => {
    const s = stasiunRel.find((x) => x.jaringan === JAR[jalur] && x.nama === nama);
    if (!s) throw new Error(`stasiun skema tidak dikenal: ${jalur} / ${nama}`);
    return s.id;
  };
  const kumpulan = new Map<string, { nama: string; posisi: P[]; arah: P; jalur: Set<string> }>();
  const ujungSet = new Set<string>();
  for (const h of hasil.values()) {
    h.stasiun.forEach((st, i) => {
      const id = idDari(h.jalur, st.nama);
      const k = kumpulan.get(id) ?? { nama: st.nama, posisi: [], arah: st.arah, jalur: new Set() };
      if (!k.posisi.some((p) => panjang(kurang(p, st.p)) < 0.05)) k.posisi.push(st.p);
      k.jalur.add(h.jalur);
      kumpulan.set(id, k);
      if ((i === 0 || i === h.stasiun.length - 1) && h.id !== "cik-b" && h.id !== "cik-a") ujungSet.add(id);
    });
  }
  for (const s of stasiunRel) if (!kumpulan.has(s.id)) throw new Error(`stasiun belum ada di skema: ${s.nama} (${s.jaringan})`);
  ujungSet.add(idDari("krl-cikarang", "Cikarang"));

  const punyaTransit = new Set(transitRel.flatMap((t) => [t.a, t.b]));
  const garis: GarisSkema[] = [...hasil.values()].map((h) => ({ id: h.id, jalur: h.jalur, warna: jalurById(h.jalur)!.warna, titik: h.garis }));

  // garis jalan kaki antar-stasiun transit (titik terdekat)
  const jalan: [P, P][] = [];
  for (const t of transitRel) {
    const a = kumpulan.get(t.a)!, b = kumpulan.get(t.b)!;
    if ([...a.jalur].some((j) => b.jalur.has(j))) continue; // satu jalur (mis. Sudirman–BNI City): tak perlu garis jalan
    let best: [P, P] = [a.posisi[0], b.posisi[0]], dMin = Infinity;
    for (const pa of a.posisi) for (const pb of b.posisi) { const d = panjang(kurang(pa, pb)); if (d < dMin) { dMin = d; best = [pa, pb]; } }
    jalan.push(best);
  }

  // ---------- penempatan label ----------
  const segmen: [P, P][] = garis.flatMap((g) => g.titik.slice(1).map((p, i) => [g.titik[i], p] as [P, P]));
  for (const j of jalan) segmen.push(j);
  const titikStasiun = [...kumpulan.entries()].flatMap(([id, k]) => k.posisi.map((p) => ({ id, p })));
  const sampelTerpasang: P[] = [];
  const jarakSeg = (p: P, [a, b]: [P, P]) => {
    const seg = kurang(b, a); const L2 = seg[0] ** 2 + seg[1] ** 2 || 1;
    const k = Math.max(0, Math.min(1, ((p[0] - a[0]) * seg[0] + (p[1] - a[1]) * seg[1]) / L2));
    return panjang(kurang(p, tambah(a, kali(seg, k))));
  };
  const CALON: { dx: number; dy: number; rot: number; anchor: LabelSkema["anchor"] }[] = [
    { dx: 0.5, dy: 0, rot: 0, anchor: "start" }, { dx: -0.5, dy: 0, rot: 0, anchor: "end" },
    { dx: 0.36, dy: -0.36, rot: -45, anchor: "start" }, { dx: -0.36, dy: 0.36, rot: -45, anchor: "end" },
    { dx: -0.36, dy: -0.36, rot: 45, anchor: "end" }, { dx: 0.36, dy: 0.36, rot: 45, anchor: "start" },
    { dx: 0, dy: -0.62, rot: 0, anchor: "middle" }, { dx: 0, dy: 0.62, rot: 0, anchor: "middle" },
  ];
  const urutan = [...kumpulan.entries()].sort(([ia, a], [ib, b]) => Number(ujungSet.has(ib) || b.jalur.size > 1) - Number(ujungSet.has(ia) || a.jalur.size > 1));
  const stasiun: StasiunSkema[] = [];
  for (const [id, k] of urutan) {
    const teks = namaPendek(k.nama);
    const lebar = teks.length * LEBAR_HURUF;
    // titik label dari posisi paling luar (kalau stasiun punya beberapa titik/garis sejajar)
    const pusat: P = [k.posisi.reduce((a, p) => a + p[0], 0) / k.posisi.length, k.posisi.reduce((a, p) => a + p[1], 0) / k.posisi.length];
    const lebarTanda = k.posisi.length > 1 ? Math.max(...k.posisi.map((p) => panjang(kurang(p, pusat)))) : 0;
    let terbaik: { c: (typeof CALON)[number]; biaya: number; sampel: P[] } | null = null;
    CALON.forEach((c, ci) => {
      const rad = (c.rot * Math.PI) / 180;
      const u: P = [Math.cos(rad), Math.sin(rad)];
      const tambahan = satuan([c.dx, c.dy]);
      const awal: P = tambah(tambah(pusat, [c.dx, c.dy]), kali(tambahan, lebarTanda));
      const mulai = c.anchor === "start" ? awal : c.anchor === "end" ? tambah(awal, kali(u, -lebar)) : tambah(awal, kali(u, -lebar / 2));
      const sampel: P[] = [];
      for (let t = 0; t <= lebar; t += 0.18) sampel.push(tambah(mulai, kali(u, t)));
      let biaya = ci * 0.08;
      for (const s of sampel) {
        for (const sg of segmen) if (jarakSeg(s, sg) < 0.36) biaya += 1;
        for (const ts of titikStasiun) if (ts.id !== id && panjang(kurang(s, ts.p)) < 0.42) biaya += 2;
        for (const q of sampelTerpasang) if (panjang(kurang(s, q)) < 0.4) { biaya += 3; break; }
      }
      if (!terbaik || biaya < terbaik.biaya) terbaik = { c, biaya, sampel };
    });
    const t = terbaik!;
    sampelTerpasang.push(...t.sampel);
    const tambahan = satuan([t.c.dx, t.c.dy]);
    const awal: P = tambah(tambah(pusat, [t.c.dx, t.c.dy]), kali(tambahan, lebarTanda));
    stasiun.push({
      id, nama: k.nama, posisi: k.posisi,
      transit: k.jalur.size > 1 || punyaTransit.has(id) || k.posisi.length > 1,
      ujung: ujungSet.has(id),
      label: { x: +awal[0].toFixed(3), y: +awal[1].toFixed(3), rot: t.c.rot, anchor: t.c.anchor, teks },
    });
  }

  const semua = [...garis.flatMap((g) => g.titik), ...stasiun.flatMap((s) => s.posisi)];
  const batas: Skema["batas"] = [
    Math.min(...semua.map((p) => p[0])) - 5, Math.min(...semua.map((p) => p[1])) - 3,
    Math.max(...semua.map((p) => p[0])) + 6, Math.max(...semua.map((p) => p[1])) + 3,
  ];
  const bulat = (p: P): P => [+p[0].toFixed(3), +p[1].toFixed(3)];
  return {
    batas,
    garis: garis.map((g) => ({ ...g, titik: g.titik.map(bulat) })),
    stasiun: stasiun.map((s) => ({ ...s, posisi: s.posisi.map(bulat) })),
    jalan: jalan.map(([a, b]) => [bulat(a), bulat(b)]),
  };
}
export { FONT as UKURAN_HURUF_SKEMA };
