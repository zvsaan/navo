// Pencari rute: Dijkstra pada graf (stasiun × jalur). Hasilnya dihitung program, bukan ditebak AI,
// jadi stasiun & urutannya selalu sesuai data.
import { jaringan, jalurById, stasiunById, jarak, menitJalan, sebutan, halte, jenisBus, type Koordinat, type Jalur } from "./jaringan";
import { kelompok, LABEL_KELOMPOK, type Kelompok } from "./jadwal";
import { hitungTarif } from "./tarif";

export type Titik =
  | { jenis: "stasiun"; id: string }
  | { jenis: "tempat"; nama: string; lon: number; lat: number };

export type Langkah =
  | { jenis: "naik"; jalur: string; dari: string; ke: string; stasiun: string[]; arah: string; menit: number; tunggu: number; meter: number; garis: Koordinat[] }
  | { jenis: "jalan"; dari: string; ke: string; menit: number; meter?: number; catatan: string; garis: Koordinat[]; ojek?: boolean; motor?: boolean };

export type Rute = { langkah: Langkah[]; menit: number; transit: number; stasiun: number; jalur: string[] };
export type PilihanRute = Rute & { label: string; /** moda yang dihindari terpaksa dipakai: tanpa itu tidak ada rute */ abaikanHindari?: boolean; /** tarif paling murah di antara opsi kereta/bus */ termurah?: boolean };
/** Cara ke/dari stasiun: otomatis (jalan kalau dekat, ojek kalau jauh), jalan kaki saja, atau motor sendiri (berangkat saja). */
export type Akses = "otomatis" | "jalan" | "motor";
/** Preferensi pengguna di halaman rute. */
export type PrefRute = { akses: Akses; hindari: Kelompok[] };
export const PREF_AWAL: PrefRute = { akses: "otomatis", hindari: [] };
export type ModeRute = "cepat" | "sedikit" | "murah";

export type PengingatTurun = {
  /** "sebentar" = 1 stasiun/halte sebelum turun; "tiba" = sudah di stasiun/halte turun. */
  tahap: "sebentar" | "tiba";
  /** true kalau ini tujuan transit, false kalau tujuan akhir. */
  transit: boolean;
  stasiunId: string;
  nama: string;
  pesan: string;
};

/** Cek apakah stasiun terdekat saat ini adalah 1 pemberhentian sebelum turun atau tepat di titik turun/transit. */
export function pengingatTurun(r: Rute | null, stasiunDekat: string | null): PengingatTurun | null {
  if (!r || !stasiunDekat) return null;
  const naik = r.langkah.filter((l): l is Extract<Langkah, { jenis: "naik" }> => l.jenis === "naik");
  for (let i = 0; i < naik.length; i++) {
    const l = naik[i];
    const turunId = l.stasiun.at(-1);
    if (!turunId) continue;
    const transit = i < naik.length - 1;
    const stTurun = stasiunById(turunId);
    const nama = stTurun?.nama ?? l.ke;
    const satuan = stTurun && halte(stTurun) ? "halte" : "stasiun";
    if (stasiunDekat === turunId) {
      return {
        tahap: "tiba",
        transit,
        stasiunId: turunId,
        nama,
        pesan: transit ? `Saatnya turun di ${nama} untuk transit!` : `Sudah sampai di ${nama}, bersiap turun!`,
      };
    }
    const sebelumId = l.stasiun.length >= 2 ? l.stasiun[l.stasiun.length - 2] : null;
    if (sebelumId && stasiunDekat === sebelumId) {
      return {
        tahap: "sebentar",
        transit,
        stasiunId: turunId,
        nama,
        pesan: transit ? `1 ${satuan} lagi turun di ${nama} untuk transit!` : `1 ${satuan} lagi turun di ${nama}!`,
      };
    }
  }
  return null;
}

type Sisi = {
  ke: string; biaya: number;
  naik?: { jalur: string; layanan: number; ruas: number; maju: boolean; menit: number };
  pindah?: { menit: number; catatan: string; tunggu: number };
};

const PINDAH_PERON = 2; // menit pindah peron di stasiun yang sama
const PENALTI_BANDARA = 10; // KA Bandara jarang: utamakan KRL untuk ruas yang sama
const STASIUN_BANDARA = "krl-bandara-soekarno-hatta";
const simpul = (stasiun: string, jalur: string) => `${stasiun}@${jalur}`;
const pisah = (s: string) => s.split("@") as [string, string];

let grafCache: Map<string, Sisi[]> | null = null;

function graf() {
  if (grafCache) return grafCache;
  const g = new Map<string, Sisi[]>();
  const tambah = (dari: string, sisi: Sisi) => { const l = g.get(dari); if (l) l.push(sisi); else g.set(dari, [sisi]); };

  for (const j of jaringan.jalur) {
    j.layanan.forEach((l, li) => {
      for (let i = 0; i < l.stasiun.length - 1; i++) {
        const menit = (l.meter[i] / 1000 / j.kmj) * 60 + j.henti;
        const a = simpul(l.stasiun[i], j.id), b = simpul(l.stasiun[i + 1], j.id);
        tambah(a, { ke: b, biaya: menit, naik: { jalur: j.id, layanan: li, ruas: i, maju: true, menit } });
        if (!j.searah) tambah(b, { ke: a, biaya: menit, naik: { jalur: j.id, layanan: li, ruas: i, maju: false, menit } });
      }
    });
  }
  // pindah jalur di stasiun yang sama
  for (const s of jaringan.stasiun) {
    for (const ja of s.jalur) for (const jb of s.jalur) {
      if (ja === jb) continue;
      const tunggu = tungguNaik(jalurById(jb)!);
      tambah(simpul(s.id, ja), { ke: simpul(s.id, jb), biaya: PINDAH_PERON + tunggu, pindah: { menit: PINDAH_PERON, catatan: "Pindah peron", tunggu } });
    }
  }
  // jalan kaki antar-stasiun
  for (const t of jaringan.transit) {
    for (const [x, y] of [[t.a, t.b], [t.b, t.a]] as const) {
      const sx = stasiunById(x)!, sy = stasiunById(y)!;
      for (const ja of sx.jalur) for (const jb of sy.jalur) {
        const tunggu = tungguNaik(jalurById(jb)!);
        tambah(simpul(x, ja), { ke: simpul(y, jb), biaya: t.menit + tunggu, pindah: { menit: t.menit, catatan: t.catatan, tunggu } });
      }
    }
  }
  grafCache = g;
  return g;
}

const tungguNaik = (j: Jalur) => j.tunggu + (j.id === "ka-bandara" ? PENALTI_BANDARA : 0);
const tungguAsli = (j: Jalur) => j.tunggu;

/** Antrian prioritas kecil (binary heap). */
class Antrian {
  private d: [number, string][] = [];
  get size() { return this.d.length; }
  push(p: number, v: string) {
    const d = this.d; d.push([p, v]);
    let i = d.length - 1;
    while (i > 0) { const k = (i - 1) >> 1; if (d[k][0] <= d[i][0]) break; [d[k], d[i]] = [d[i], d[k]]; i = k; }
  }
  pop() {
    const d = this.d; const top = d[0]; const last = d.pop()!;
    if (d.length) {
      d[0] = last; let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1; let m = i;
        if (l < d.length && d[l][0] < d[m][0]) m = l;
        if (r < d.length && d[r][0] < d[m][0]) m = r;
        if (m === i) break; [d[m], d[i]] = [d[i], d[m]]; i = m;
      }
    }
    return top;
  }
}

/** Sampai jarak ini (garis lurus) dihitung jalan kaki; lebih jauh dihitung ojek/angkot. */
export const BATAS_JALAN = 1500;
const RADIUS_STASIUN = 10_000; // stasiun sejauh ini masih dibandingkan
const MAKS_KANDIDAT = 10; // per jenis: stasiun kereta & halte dihitung terpisah supaya halte yang rapat tidak menyingkirkan stasiun
const MAKS_LANGSUNG = 15_000; // di atas ini tidak menyarankan ojek langsung

/**
 * Perkiraan menit ojek/angkot: 5 mnt pesan/tunggu + jarak jalan raya (garis lurus × 1,35)
 * pada ±22 km/jam rata-rata lalu lintas kota. Perkiraan kasar, selalu ditampilkan dengan "±".
 */
export const menitOjek = (meter: number) => Math.round(5 + ((meter * 1.35) / 1000 / 22) * 60);
/** Motor sendiri: 3 mnt parkir, kecepatan jalan raya sama dengan ojek tapi tanpa menunggu. */
export const menitMotor = (meter: number) => Math.round(3 + ((meter * 1.35) / 1000 / 22) * 60);
const BATAS_MOTOR = 500; // lebih dekat dari ini tetap jalan kaki walau bawa motor

type Cara = "jalan" | "ojek" | "motor";
/** Cara & menit menempuh satu ujung perjalanan. Motor hanya untuk berangkat (motornya diparkir di stasiun). */
function caraAkses(meter: number, akses: Akses, ujung: "awal" | "akhir"): { cara: Cara; menit: number } {
  if (akses === "jalan" || meter <= (akses === "motor" && ujung === "awal" ? BATAS_MOTOR : BATAS_JALAN)) return { cara: "jalan", menit: menitJalan(meter) };
  if (akses === "motor" && ujung === "awal") return { cara: "motor", menit: menitMotor(meter) };
  return { cara: "ojek", menit: menitOjek(meter) };
}

type Awal = { stasiun: string; menitJalan: number; meter: number; cara: Cara };

function kandidat(t: Titik, akses: Akses = "otomatis", ujung: "awal" | "akhir" = "awal"): Awal[] {
  if (t.jenis === "stasiun") return [{ stasiun: t.id, menitJalan: 0, meter: 0, cara: "jalan" }];
  const semua = jaringan.stasiun.map((s) => ({ s, meter: jarak(t, s) })).sort((a, b) => a.meter - b.meter);
  const dalam = semua.filter((x) => x.meter <= RADIUS_STASIUN);
  const dekat = [...dalam.filter((x) => !halte(x.s)).slice(0, MAKS_KANDIDAT), ...dalam.filter((x) => halte(x.s)).slice(0, MAKS_KANDIDAT)];
  return (dekat.length ? dekat : semua.slice(0, 3)).map(({ s, meter }) => {
    const { cara, menit } = caraAkses(meter, akses, ujung);
    return { stasiun: s.id, menitJalan: menit, meter: Math.round(meter), cara };
  });
}

function namaTitik(t: Titik) {
  return t.jenis === "stasiun" ? stasiunById(t.id)!.nama : t.nama;
}
function koordinatTitik(t: Titik): Koordinat {
  if (t.jenis === "stasiun") { const s = stasiunById(t.id)!; return [s.lon, s.lat]; }
  return [t.lon, t.lat];
}

/** Bobot tarif untuk mode "murah": mendorong Mikrotrans (Rp0), TJ/KRL/Bus Kota murah, menahan MRT/LRTJBD/Royaltrans. */
function biayaNaikMurah(jalurId: string): number {
  const j = jalurById(jalurId)!;
  if (j.id === "ka-bandara") return 90;
  if (j.jaringan === "KRL") return 8;
  if (j.jaringan === "MRT") return 22;
  if (j.jaringan === "LRTJ") return 11;
  if (j.jaringan === "LRTJBD") return 32;
  const jb = jenisBus(j);
  if (jb === "mikrotrans") return 4; // Rp2.000 / 3 jam (Pergub 31/2026)
  if (jb === "royaltrans") return 55;
  if (jb === "bodetabek") return j.id.startsWith("tayo-") ? 4 : 9;
  if (j.transjabodetabek || /^tj-[sdb]\d+/i.test(j.id)) return 16; // Transjabodetabek Rp10.000 / 3 jam
  return 9; // TransJakarta BRT & Non-BRT Rp5.000 / 3 jam
}

function faktorRuasMurah(jalurId: string): number {
  const j = jalurById(jalurId)!;
  if (j.jaringan === "MRT") return 1.8;
  if (j.jaringan === "LRTJBD") return 2.2;
  const jb = jenisBus(j);
  if (jb === "royaltrans") return 2.6;
  if (jb === "mikrotrans") return 0.65;
  if (jb === "bodetabek") return 0.85;
  return 0.8;
}

/**
 * Cari satu rute terbaik. mode "sedikit" memberi penalti besar untuk tiap ganti kereta;
 * mode "murah" menekan tarif (memprioritaskan Mikrotrans/TJ/KRL/Bus Kota dibanding MRT/LRT Jabodebek/Royaltrans).
 * `utamakan` membuat kereta kelompok itu terasa lebih singkat, supaya muncul rute "lewat MRT" dsb.
 * (Diskon, bukan penalti untuk yang lain, supaya pilihan stasiun & ojek di ujung tidak ikut bergeser.)
 */
export function cariRute(asal: Titik, tujuan: Titik, mode: ModeRute = "cepat", hindari: Set<string> = new Set(), utamakan?: Kelompok, akses: Akses = "otomatis"): Rute | null {
  const g = graf();
  const penaltiPindah = mode === "sedikit" ? 25 : 0;
  const bobot = (jalur: string) => (mode === "murah" ? faktorRuasMurah(jalur) : utamakan && kelompok(jalur) === utamakan ? 0.4 : 1);
  const awal = kandidat(asal, akses, "awal"), akhir = kandidat(tujuan, akses, "akhir");
  // KA Bandara (tarif khusus, jarang) hanya kalau perjalanan memang ke/dari bandara
  if (![...awal, ...akhir].some((x) => x.stasiun === STASIUN_BANDARA)) hindari = new Set([...hindari, "ka-bandara"]);
  const akhirMap = new Map(akhir.map((a) => [a.stasiun, a]));

  const dist = new Map<string, number>();
  const asalnya = new Map<string, { sebelum?: string; sisi?: Sisi; awal?: Awal }>();
  const q = new Antrian();
  // Ojek berbayar (dan motor) diberi bobot lebih tinggi di skor Dijkstra agar router tidak meloncati
  // halte/stasiun terdekat dengan ojek jauh hanya demi menghemat beberapa menit di jalur bus yang sama.
  const aksesBiaya = (x: Awal) =>
    x.cara === "ojek"
      ? (mode === "murah" ? x.menitJalan * 2.8 + 6 : x.menitJalan * 2.0 + 4)
      : x.cara === "motor"
        ? x.menitJalan * 1.35
        : x.menitJalan;
  for (const a of awal) {
    const s = stasiunById(a.stasiun)!;
    for (const jid of s.jalur) {
      if (hindari.has(jid)) continue;
      const n = simpul(s.id, jid);
      const biaya = aksesBiaya(a) + tungguNaik(jalurById(jid)!) + (mode === "murah" ? biayaNaikMurah(jid) : 0);
      if (biaya < (dist.get(n) ?? Infinity)) { dist.set(n, biaya); asalnya.set(n, { awal: a }); q.push(biaya, n); }
    }
  }

  let terbaik: { simpul: string; biaya: number; akhir: Awal } | null = null;
  while (q.size) {
    const [d, n] = q.pop();
    if (d > (dist.get(n) ?? Infinity)) continue;
    if (terbaik && d >= terbaik.biaya) break;
    const [sid, jDari] = pisah(n);
    const ak = akhirMap.get(sid);
    if (ak && (!terbaik || d + aksesBiaya(ak) < terbaik.biaya)) terbaik = { simpul: n, biaya: d + aksesBiaya(ak), akhir: ak };
    for (const sisi of g.get(n) ?? []) {
      const jKe = pisah(sisi.ke)[1];
      if (hindari.has(jKe)) continue;
      // pindah antar-jalur beda jaringan di mode murah: tambahkan bobot biaya naik moda baru
      const bedaBayar = mode === "murah" && sisi.pindah && !(jalurById(jDari)!.jaringan === "TJ" && jalurById(jKe)!.jaringan === "TJ" && jenisBus(jalurById(jDari)!) === jenisBus(jalurById(jKe)!));
      const tambahMurah = bedaBayar ? biayaNaikMurah(jKe) : 0;
      const nd = d + (sisi.naik ? sisi.biaya * bobot(sisi.naik.jalur) : sisi.biaya) + (sisi.pindah ? penaltiPindah + tambahMurah : 0);
      if (nd < (dist.get(sisi.ke) ?? Infinity)) { dist.set(sisi.ke, nd); asalnya.set(sisi.ke, { sebelum: n, sisi }); q.push(nd, sisi.ke); }
    }
  }
  if (!terbaik) return null;

  // susun balik jalur
  const urut: { n: string; sisi?: Sisi }[] = [];
  let cur: string | undefined = terbaik.simpul;
  let awalDipakai: Awal | undefined;
  while (cur) {
    const info: { sebelum?: string; sisi?: Sisi; awal?: Awal } = asalnya.get(cur)!;
    urut.unshift({ n: cur, sisi: info.sisi });
    if (info.awal) awalDipakai = info.awal;
    cur = info.sebelum;
  }
  return susun(asal, tujuan, urut, awalDipakai!, terbaik.akhir);
}

function arahLayanan(stasiun: string[], ruas: number, maju: boolean) {
  const melingkar = stasiun[0] === stasiun.at(-1);
  const tengah = Math.floor((stasiun.length - 1) / 2);
  const nama = (i: number) => stasiunById(stasiun[i])!.nama;
  if (melingkar) {
    // lin lingkar: putar balik di tengah (mis. Kampung Bandan)
    if (maju) return ruas < tengah ? nama(tengah) : nama(stasiun.length - 1);
    return ruas >= tengah ? nama(tengah) : nama(0);
  }
  return maju ? nama(stasiun.length - 1) : nama(0);
}

/** Langkah pertama/terakhir: jalan kaki, ojek/angkot, atau motor sendiri. */
function akses(dari: string, ke: string, x: Awal, tujuanTeks: string, garis: Koordinat[]): Langkah {
  const catatan = x.cara === "ojek" ? `Naik ojek/angkot ke ${tujuanTeks}` : x.cara === "motor" ? `Naik motor ke ${tujuanTeks}` : `Jalan kaki ke ${tujuanTeks}`;
  return { jenis: "jalan", dari, ke, menit: x.menitJalan, meter: x.meter, ojek: x.cara === "ojek", ...(x.cara === "motor" ? { motor: true } : {}), catatan, garis };
}

function susun(asal: Titik, tujuan: Titik, urut: { n: string; sisi?: Sisi }[], a: Awal, z: Awal): Rute {
  const langkah: Langkah[] = [];
  const sAwal = stasiunById(a.stasiun)!, sAkhir = stasiunById(z.stasiun)!;
  if (asal.jenis === "tempat") {
    langkah.push(akses(asal.nama, sAwal.nama, a, sebutan(sAwal), [koordinatTitik(asal), [sAwal.lon, sAwal.lat]]));
  }
  let tungguBerikut = tungguAsli(jalurById(pisah(urut[0].n)[1])!);
  for (let i = 1; i < urut.length; i++) {
    const { sisi } = urut[i];
    if (!sisi) continue;
    const [dariId] = pisah(urut[i - 1].n), [keId] = pisah(urut[i].n);
    if (sisi.naik) {
      const j = jalurById(sisi.naik.jalur)!;
      const l = j.layanan[sisi.naik.layanan];
      let ruas = l.segmen[sisi.naik.ruas];
      if (!sisi.naik.maju) ruas = [...ruas].reverse();
      const terakhir = langkah.at(-1);
      const arah = arahLayanan(l.stasiun, sisi.naik.ruas, sisi.naik.maju);
      if (terakhir?.jenis === "naik" && terakhir.jalur === j.id) {
        terakhir.ke = stasiunById(keId)!.nama;
        terakhir.stasiun.push(keId);
        terakhir.menit += sisi.naik.menit;
        terakhir.meter += l.meter[sisi.naik.ruas];
        terakhir.arah = arah;
        terakhir.garis.push(...ruas.slice(1));
      } else {
        langkah.push({ jenis: "naik", jalur: j.id, dari: stasiunById(dariId)!.nama, ke: stasiunById(keId)!.nama, stasiun: [dariId, keId], arah, menit: sisi.naik.menit, tunggu: tungguBerikut, meter: l.meter[sisi.naik.ruas], garis: [...ruas] });
      }
    } else if (sisi.pindah) {
      const sd = stasiunById(dariId)!, sk = stasiunById(keId)!;
      tungguBerikut = tungguAsli(jalurById(pisah(urut[i].n)[1])!);
      if (dariId === keId) continue; // pindah peron: cukup tampil sebagai pergantian kereta
      const sebelum = langkah[langkah.length - 1];
      if (sebelum?.jenis === "jalan") { // pindah berantai (lewat stasiun yang tidak dinaiki): satu langkah jalan saja
        sebelum.ke = sk.nama; sebelum.menit += sisi.pindah.menit; sebelum.meter = (sebelum.meter ?? 0) + Math.round(jarak(sd, sk));
        sebelum.catatan = `Lewat ${sd.nama}`; sebelum.garis.push([sk.lon, sk.lat]);
        continue;
      }
      langkah.push({ jenis: "jalan", dari: sd.nama, ke: sk.nama, menit: sisi.pindah.menit, meter: Math.round(jarak(sd, sk)), catatan: sisi.pindah.catatan, garis: [[sd.lon, sd.lat], [sk.lon, sk.lat]] });
    }
  }
  if (tujuan.jenis === "tempat") {
    langkah.push(akses(sAkhir.nama, tujuan.nama, z, tujuan.nama, [[sAkhir.lon, sAkhir.lat], koordinatTitik(tujuan)]));
  }
  for (const l of langkah) if (l.jenis === "naik") l.menit = Math.round(l.menit);
  const naik = langkah.filter((l): l is Extract<Langkah, { jenis: "naik" }> => l.jenis === "naik");
  const menit = langkah.reduce((t, l) => t + l.menit + (l.jenis === "naik" ? l.tunggu : 0), 0);
  return {
    langkah,
    menit: Math.round(menit),
    transit: Math.max(0, naik.length - 1),
    stasiun: naik.reduce((t, l) => t + l.stasiun.length - 1, 0),
    jalur: [...new Set(naik.map((l) => l.jalur))],
  };
}

const kunciRute = (r: Rute) => r.langkah.map((l) => (l.jenis === "naik" ? `${l.jalur}:${l.dari}>${l.ke}` : `j:${l.dari}>${l.ke}`)).join("|");

/** Moda kereta yang dipakai, urut sesuai urutan naik (mis. ["mrt","krl"]). */
export function modaRute(r: Rute): Kelompok[] {
  return [...new Set(r.langkah.flatMap((l) => (l.jenis === "naik" ? [kelompok(l.jalur)] : [])))];
}
const labelModa = (m: Kelompok[]) => (m.length === 1 ? `Lewat ${LABEL_KELOMPOK[m[0]]}` : m.map((k) => LABEL_KELOMPOK[k]).join(" + "));
const MAKS_PILIHAN = 3;

const MODA_PILIHAN: Kelompok[] = ["krl", "mrt", "lrt", "tj", "mikrotrans", "bodetabek"];

/** Rute yang sengaja lewat moda tertentu (orang minta "naik TJ" / "full TJ"), atau null kalau tidak ada. */
export function ruteLewat(asal: Titik, tujuan: Titik, k: Kelompok, eksklusif = false): PilihanRute | null {
  if ([asal, tujuan].some((t) => t.jenis === "stasiun" && !stasiunById(t.id))) return null;
  if (!eksklusif) {
    const r = cariRute(asal, tujuan, "cepat", new Set(), k);
    if (r && modaRute(r).includes(k)) return { ...r, label: labelModa(modaRute(r)) };
  }
  // khusus 1 moda (atau kalah cepat dari moda lain): cari yang hanya memakai moda itu (+ jalan/ojek di ujung)
  const lain = MODA_PILIHAN.filter((x) => x !== k);
  return pilihanRute(asal, tujuan, { akses: "otomatis", hindari: [...lain] }).find((p) => {
    if (p.abaikanHindari) return false;
    const m = modaRute(p);
    return eksklusif ? m.length > 0 && m.every((x) => x === k) : m.includes(k);
  }) ?? null;
}

/** Tarif efektif perjalanan (memakai batas integrasi JakLingko bila lebih hemat). */
const tarifEfektif = (r: Rute, waktu: Date) => {
  const t = hitungTarif(r, waktu);
  return t.jaklingko?.total ?? t.total;
};

/** Rute tanpa kereta: jalan kaki, ojek/angkot, atau motor sendiri langsung dari asal ke tujuan. */
export function ruteLangsung(asal: Titik, tujuan: Titik, cara: Akses = "otomatis"): Rute {
  const [lonA, latA] = koordinatTitik(asal), [lonB, latB] = koordinatTitik(tujuan);
  const meter = Math.round(jarak({ lon: lonA, lat: latA }, { lon: lonB, lat: latB }));
  const ke = namaTitik(tujuan);
  const { cara: c, menit } = caraAkses(meter, cara, "awal");
  const l = akses(namaTitik(asal), ke, { stasiun: "", menitJalan: menit, meter, cara: c }, tujuan.jenis === "stasiun" ? sebutan(stasiunById(tujuan.id)!) : ke, [[lonA, latA], [lonB, latB]]);
  return { langkah: [l], menit: l.menit, transit: 0, stasiun: 0, jalur: [] };
}

const naikKereta = (r: Rute) => r.langkah.some((l) => l.jenis === "naik");

/**
 * Pilihan rute yang benar-benar berbeda: satu per kombinasi moda ("Lewat KRL", "MRT + KRL", ...), urut dari yang tercepat.
 * Kalau ada jalur yang jelas lebih murah, ikut ditawarkan sebagai "Paling murah".
 * Kalau langsung jalan kaki / ojek tidak lebih lama dari kereta tercepat, itu ditaruh paling atas.
 */
export function pilihanRute(asalAwal: Titik, tujuanAwal: Titik, pref: PrefRute = PREF_AWAL, waktu: Date = new Date()): PilihanRute[] {
  // id stasiun lama (riwayat dari data versi sebelumnya) tidak bikin crash
  if ([asalAwal, tujuanAwal].some((t) => t.jenis === "stasiun" && !stasiunById(t.id))) return [];
  const calon: Rute[] = [];
  const tambah = (r: Rute | null) => { if (r && naikKereta(r)) calon.push(r); };
  const hindari = new Set(jaringan.jalur.filter((j) => pref.hindari.includes(kelompok(j.id))).map((j) => j.id));
  // stasiun yang semua jalurnya dimatikan dianggap titik lokasi: turun di stasiun lain terdekat, lalu jalan/ojek
  const lepas = (t: Titik): Titik => {
    if (t.jenis !== "stasiun" || !hindari.size) return t;
    const s = stasiunById(t.id)!;
    return s.jalur.every((j) => hindari.has(j)) ? { jenis: "tempat", nama: s.nama, lon: s.lon, lat: s.lat } : t;
  };
  const asal = lepas(asalAwal), tujuan = lepas(tujuanAwal);
  tambah(cariRute(asal, tujuan, "cepat", hindari, undefined, pref.akses));
  for (const k of MODA_PILIHAN) if (!pref.hindari.includes(k)) tambah(cariRute(asal, tujuan, "cepat", hindari, k, pref.akses));

  // satu rute per kombinasi moda: yang tercepat
  const perModa = new Map<string, Rute>();
  for (const r of calon) {
    const m = modaRute(r).join("+"), ada = perModa.get(m);
    if (!ada || r.menit < ada.menit || (r.menit === ada.menit && r.transit < ada.transit)) perModa.set(m, r);
  }
  const tercepat = calon.length ? Math.min(...calon.map((r) => r.menit)) : Infinity;
  const lihat = new Set<string>();
  const hasil: PilihanRute[] = [];
  for (const r of [...perModa.values()].sort((a, b) => a.menit - b.menit || a.transit - b.transit)) {
    if (r.menit > tercepat * 1.5 + 10 || hasil.length >= MAKS_PILIHAN) continue; // jauh lebih lama: bukan pilihan yang berguna
    const k = kunciRute(r);
    if (lihat.has(k)) continue;
    lihat.add(k);
    hasil.push({ ...r, label: labelModa(modaRute(r)) });
  }

  // cari rute paling murah; tambahkan bila lebih hemat dari semua opsi tercepat dan waktunya masih masuk akal
  if (hasil.length > 0) {
    const murah = cariRute(asal, tujuan, "murah", hindari, undefined, pref.akses);
    if (murah && naikKereta(murah) && !lihat.has(kunciRute(murah)) && murah.menit <= tercepat * 2.2 + 25) {
      const rpMurah = tarifEfektif(murah, waktu);
      const minAda = Math.min(...hasil.map((x) => tarifEfektif(x, waktu)));
      if (rpMurah < minAda) {
        lihat.add(kunciRute(murah));
        hasil.push({ ...murah, label: "Paling murah" });
        hasil.sort((a, b) => a.menit - b.menit || a.transit - b.transit);
      }
    }
  }

  // cuma satu moda: tawarkan versi paling sedikit transit kalau memang berbeda
  if (hasil.length === 1) {
    const sedikit = cariRute(asal, tujuan, "sedikit", hindari, undefined, pref.akses);
    if (sedikit && naikKereta(sedikit) && sedikit.transit < hasil[0].transit && !lihat.has(kunciRute(sedikit))) hasil.push({ ...sedikit, label: "Sedikit transit" });
  }

  // tandai opsi dengan tarif terendah bila harga antar-opsi memang berbeda
  if (hasil.length > 1) {
    const harga = hasil.map((x) => tarifEfektif(x, waktu));
    const min = Math.min(...harga), maks = Math.max(...harga);
    if (min < maks) {
      const idx = harga.indexOf(min);
      if (idx >= 0) hasil[idx].termurah = true;
    }
  }

  // tanpa kereta, kalau tidak kalah cepat (atau memang tidak ada rute kereta)
  const samaStasiun = asal.jenis === "stasiun" && tujuan.jenis === "stasiun" && asal.id === tujuan.id;
  if (!samaStasiun) {
    const langsung = ruteLangsung(asal, tujuan, pref.akses);
    const l = langsung.langkah[0] as Extract<Langkah, { jenis: "jalan" }>;
    const jalanDekat = !l.ojek && !l.motor && (l.meter ?? 0) <= 800 && langsung.menit <= tercepat + 3;
    if (((l.meter ?? 0) <= MAKS_LANGSUNG && langsung.menit <= tercepat) || jalanDekat) {
      // kereta/bus yang jauh lebih lama dari ojek langsung tidak berguna (tapi yang agak lama tetap: jauh lebih murah)
      const masuk = hasil.filter((r) => r.menit <= langsung.menit * 2 + 15);
      hasil.splice(0, hasil.length, { ...langsung, label: l.ojek ? "Langsung ojek" : l.motor ? "Langsung motor" : "Jalan kaki" }, ...masuk);
    }
  }
  // moda yang dimatikan ternyata satu-satunya jalan: pakai semua moda, beri tahu
  if (!hasil.length && pref.hindari.length) return pilihanRute(asalAwal, tujuanAwal, { ...pref, hindari: [] }, waktu).map((r) => ({ ...r, abaikanHindari: true }));
  return hasil;
}

export { namaTitik, koordinatTitik };
