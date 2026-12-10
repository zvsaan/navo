// Jam kereta berikutnya dari jadwal resmi KAI Commuter (GAPEKA 2026), per perjalanan.
// Data: src/data/jadwal-krl.json, dibuat scripts/bangun-jadwal.mjs dari PDF resmi. Hanya KRL & KA Bandara;
// MRT, LRT, dan TJ belum punya jadwal per menit di Navo.
//
// Pencarian memakai Connection Scan (semua potongan perjalanan diurut jam berangkat), jadi kalau kereta
// pertama cuma sampai stasiun antara, ganti kereta di jalur yang sama ikut dihitung.
import data from "@/data/jadwal-krl.json";
import { jalurById, stasiunById } from "./jaringan";
import { waktuWib } from "./operasional";
import type { Langkah, Rute } from "./rute";

type Perjalanan = { ka: string; jalur: string; batalLibur: boolean; henti: { s: string; m: number }[] };
const PERJALANAN: Perjalanan[] = data.perjalanan.map(([ka, jalur, libur, ...h]) => {
  const henti: Perjalanan["henti"] = [];
  for (let i = 0; i < h.length; i += 2) henti.push({ s: data.stasiun[h[i] as number], m: h[i + 1] as number });
  return { ka: String(ka), jalur: String(jalur), batalLibur: libur === 1, henti };
});

export const SUMBER_JADWAL = data.sumber;
export const PEMBARUAN_JADWAL = data.pembaruan;
const BERJADWAL = new Set(PERJALANAN.map((p) => p.jalur));
export const punyaJadwal = (jalur: string) => BERJADWAL.has(jalur);

/** Menit minimal pindah kereta di jalur yang sama (peron sama/sebelah). */
export const GANTI_KERETA = 2;
/** Menit minimal pindah antar-jalur di stasiun yang sama kalau rute tidak menyebut waktu jalannya. */
export const GANTI_JALUR = 4;

type Potongan = { p: number; dari: string; ke: string; b: number; a: number };
const potonganJalur = new Map<string, Potongan[]>();
function potongan(jalur: string): Potongan[] {
  let l = potonganJalur.get(jalur);
  if (!l) {
    l = [];
    PERJALANAN.forEach((p, i) => {
      if (p.jalur !== jalur) return;
      for (let k = 1; k < p.henti.length; k++) l!.push({ p: i, dari: p.henti[k - 1].s, ke: p.henti[k].s, b: p.henti[k - 1].m, a: p.henti[k].m });
    });
    l.sort((x, y) => x.b - y.b || x.a - y.a);
    potonganJalur.set(jalur, l);
  }
  return l;
}

export type Naik = { ka: string; jalur: string; dari: string; ke: string; berangkat: number; tiba: number };
export type Opsi = { berangkat: number; tiba: number; naik: Naik[] };

/**
 * Tiba paling cepat dari `dari` ke `ke` di satu jalur, berangkat >= `mulai` (menit sejak 00.00).
 * `paksa` = indeks perjalanan yang wajib dinaiki pertama di `dari` (untuk daftar pilihan jam).
 */
function tercepat(jalur: string, dari: string, ke: string, mulai: number, libur: boolean, paksa?: number): Opsi | null {
  const tiba = new Map<string, number>();
  const jejak = new Map<string, Naik[]>([[dari, []]]);
  const dinaiki = new Map<number, { di: string; jam: number; sebelum: Naik[] }>();
  if (paksa === undefined) tiba.set(dari, mulai - GANTI_KERETA);
  for (const c of potongan(jalur)) {
    if (c.b < mulai) continue;
    if (c.b > (tiba.get(ke) ?? Infinity)) break;
    const p = PERJALANAN[c.p];
    if (libur && p.batalLibur) continue;
    let naik = dinaiki.get(c.p);
    if (!naik) {
      if (c.p === paksa) {
        if (c.dari === dari) naik = { di: dari, jam: c.b, sebelum: [] };
      } else {
        const t = tiba.get(c.dari);
        if (t !== undefined && t + GANTI_KERETA <= c.b) naik = { di: c.dari, jam: c.b, sebelum: jejak.get(c.dari)! };
      }
      if (naik) dinaiki.set(c.p, naik);
    }
    if (naik && c.a < (tiba.get(c.ke) ?? Infinity)) {
      tiba.set(c.ke, c.a);
      jejak.set(c.ke, [...naik.sebelum, { ka: p.ka, jalur, dari: naik.di, ke: c.ke, berangkat: naik.jam, tiba: c.a }]);
    }
  }
  const j = jejak.get(ke);
  if (!j || !j.length) return null;
  return { berangkat: j[0].berangkat, tiba: j.at(-1)!.tiba, naik: j };
}

/** Arah perjalanan dari `dari` menuju `ke` menurut urutan stasiun jalur (+1 / -1). */
function arah(jalur: string, dari: string, ke: string) {
  const u = jalurById(jalur)?.urutan ?? [];
  return Math.sign(u.indexOf(ke) - u.indexOf(dari));
}

/**
 * Semua pilihan berangkat dari `dari` ke `ke` di satu jalur mulai jam `mulai`, urut jam berangkat.
 * Pilihan yang kalah (berangkat lebih awal tapi tiba sama/lebih lambat dari pilihan setelahnya) dibuang.
 */
export function pilihanJalur(jalur: string, dari: string, ke: string, mulai: number, libur: boolean): Opsi[] {
  const u = jalurById(jalur)?.urutan ?? [];
  const maju = arah(jalur, dari, ke);
  const calon: { p: number; m: number }[] = [];
  PERJALANAN.forEach((p, i) => {
    if (p.jalur !== jalur || (libur && p.batalLibur)) return;
    const k = p.henti.findIndex((h) => h.s === dari);
    if (k < 0 || k === p.henti.length - 1 || p.henti[k].m < mulai) return;
    // hanya kereta yang menuju arah tujuan
    if (maju && Math.sign(u.indexOf(p.henti[k + 1].s) - u.indexOf(dari)) !== maju) return;
    calon.push({ p: i, m: p.henti[k].m });
  });
  calon.sort((a, b) => a.m - b.m);
  const opsi = calon.map((c) => tercepat(jalur, dari, ke, c.m, libur, c.p)).filter((o): o is Opsi => !!o);
  const hasil: Opsi[] = [];
  let terbaik = Infinity;
  for (let i = opsi.length - 1; i >= 0; i--) {
    if (opsi[i].tiba < terbaik) { hasil.push(opsi[i]); terbaik = opsi[i].tiba; }
  }
  return hasil.reverse();
}

type Ruas = { jalur: string; dari: string; ke: string; jeda: number };

export type JadwalRute = {
  /** Nama stasiun naik pertama & stasiun terakhir yang jamnya diketahui. */
  dari: string;
  sampai: string;
  /** true kalau sesudah `sampai` masih ada langkah naik tanpa jadwal (MRT/LRT/TJ). */
  sebagian: boolean;
  /** Hari ini Sabtu/Minggu: kereta yang batal di akhir pekan sudah disaring. */
  libur: boolean;
  /** Pilihan berangkat dari sekarang sampai kereta terakhir hari ini. */
  opsi: Opsi[];
  /** Kalau hari ini sudah habis: kereta pertama besok. */
  besok: Opsi | null;
};

/** Langkah naik pertama yang berjadwal + ruas berjadwal berikutnya yang menyambung, dan menit sebelum naik. */
function ruasBerjadwal(langkah: Langkah[]) {
  const awal = langkah.findIndex((l) => l.jenis === "naik" && punyaJadwal(l.jalur));
  if (awal < 0) return null;
  let sebelum = 0;
  for (const l of langkah.slice(0, awal)) sebelum += l.menit + (l.jenis === "naik" ? l.tunggu : 0);
  const ruas: Ruas[] = [];
  let jeda = 0, sebagian = false;
  for (const l of langkah.slice(awal)) {
    if (l.jenis === "jalan") { jeda += l.menit; continue; }
    if (!punyaJadwal(l.jalur)) { sebagian = true; break; }
    ruas.push({ jalur: l.jalur, dari: l.stasiun[0], ke: l.stasiun.at(-1)!, jeda: ruas.length ? Math.max(jeda, GANTI_JALUR) : 0 });
    jeda = 0;
  }
  return { ruas, sebelum, sebagian };
}

/** Sambung pilihan ruas pertama ke ruas-ruas berikutnya (tiba paling cepat di tiap sambungan). */
function sambung(o: Opsi, ruas: Ruas[], libur: boolean): Opsi | null {
  let hasil = o;
  for (const r of ruas.slice(1)) {
    const lanjut = tercepat(r.jalur, r.dari, r.ke, hasil.tiba + r.jeda, libur);
    if (!lanjut) return null;
    hasil = { berangkat: hasil.berangkat, tiba: lanjut.tiba, naik: [...hasil.naik, ...lanjut.naik] };
  }
  return hasil;
}

/** Jadwal untuk rute: kereta berikutnya dari stasiun naik pertama, sampai stasiun berjadwal terakhir. */
export function jadwalRute(r: Rute, waktu: Date = new Date()): JadwalRute | null {
  const b = ruasBerjadwal(r.langkah);
  if (!b || !b.ruas.length) return null;
  const w = waktuWib(waktu);
  const libur = w.hari === 0 || w.hari === 6;
  const sekarang = w.jam * 60 + w.menit;
  const [r0] = b.ruas;

  const susun = (mulai: number, lib: boolean) => {
    const semua = pilihanJalur(r0.jalur, r0.dari, r0.ke, mulai, lib).map((o) => sambung(o, b.ruas, lib)).filter((o): o is Opsi => !!o);
    // setelah disambung, buang lagi yang kalah
    const hasil: Opsi[] = [];
    let terbaik = Infinity;
    for (let i = semua.length - 1; i >= 0; i--) if (semua[i].tiba < terbaik) { hasil.push(semua[i]); terbaik = semua[i].tiba; }
    return hasil.reverse();
  };

  // kereta lewat tengah malam tercatat >= 24.00; sebelum jam 03.00 masih ikut perjalanan "kemarin"
  const mulai = sekarang + b.sebelum;
  let opsi = susun(mulai, libur);
  if (sekarang < 180) {
    const kemarin = (w.hari + 6) % 7;
    const malam = susun(mulai + 1440, kemarin === 0 || kemarin === 6).map((o) => geser(o, -1440));
    opsi = [...malam, ...opsi.filter((o) => !malam.some((m) => m.berangkat === o.berangkat))];
  }
  const besokHari = (w.hari + 1) % 7;
  const besok = opsi.length ? null : susun(0, besokHari === 0 || besokHari === 6)[0] ?? null;
  return {
    dari: stasiunById(r0.dari)!.nama,
    sampai: stasiunById(b.ruas.at(-1)!.ke)!.nama,
    sebagian: b.sebagian,
    libur,
    opsi,
    besok,
  };
}

const geser = (o: Opsi, d: number): Opsi => ({ berangkat: o.berangkat + d, tiba: o.tiba + d, naik: o.naik.map((n) => ({ ...n, berangkat: n.berangkat + d, tiba: n.tiba + d })) });

/** "04.05"; jam >= 24 ditampilkan sebagai jam dini hari. */
export const jamMenit = (m: number) => {
  const h = Math.floor(m / 60) % 24, mm = ((m % 60) + 60) % 60;
  return `${String(h).padStart(2, "0")}.${String(mm).padStart(2, "0")}`;
};

/** Stasiun tempat ganti kereta di dalam satu jalur (bukan pindah jalur), untuk keterangan "ganti di …". */
export function gantiDi(o: Opsi): string[] {
  const out: string[] = [];
  for (let i = 1; i < o.naik.length; i++) if (o.naik[i].jalur === o.naik[i - 1].jalur) out.push(stasiunById(o.naik[i].dari)!.nama);
  return out;
}

// ----- papan keberangkatan satu stasiun -----

export type ArahPapan = {
  /** `${jalur}:${+1|-1}` menurut urutan stasiun jalur. */
  kunci: string;
  jalur: string;
  /** Tujuan akhir yang paling sering di arah ini (untuk label "ke Bogor"). */
  ke: string;
};
export type Berangkat = { ka: string; jalur: string; arah: string; jam: number; tujuan: string };
export type Papan = {
  arah: ArahPapan[];
  /** Kereta yang masih akan berangkat hari ini, urut jam (jam >= 24.00 = lewat tengah malam). */
  daftar: Berangkat[];
  /** Kalau hari ini sudah habis di suatu arah: kereta pertama besok per arah. */
  besok: Berangkat[];
  libur: boolean;
};

const akhirPekan = (hari: number) => hari === 0 || hari === 6;

/** Semua kereta yang berangkat dari stasiun (bukan yang berakhir di situ), per hari biasa / libur. */
function berangkatDari(stasiun: string, libur: boolean): Berangkat[] {
  const out: Berangkat[] = [];
  for (const p of PERJALANAN) {
    if (libur && p.batalLibur) continue;
    const k = p.henti.findIndex((h) => h.s === stasiun);
    if (k < 0 || k === p.henti.length - 1) continue;
    const u = jalurById(p.jalur)?.urutan ?? [];
    const arah = Math.sign(u.indexOf(p.henti[k + 1].s) - u.indexOf(stasiun)) || 1;
    out.push({ ka: p.ka, jalur: p.jalur, arah: `${p.jalur}:${arah}`, jam: p.henti[k].m, tujuan: p.henti.at(-1)!.s });
  }
  return out.sort((a, b) => a.jam - b.jam);
}

/** Papan keberangkatan stasiun mulai `waktu`; null kalau stasiun ini tidak punya jadwal per menit. */
export function papanStasiun(stasiun: string, waktu: Date = new Date()): Papan | null {
  const w = waktuWib(waktu);
  const libur = akhirPekan(w.hari);
  const sekarang = w.jam * 60 + w.menit;
  const hariIni = berangkatDari(stasiun, libur);
  if (!hariIni.length && !berangkatDari(stasiun, !libur).length) return null;

  // label arah: tujuan akhir terbanyak, dihitung dari semua perjalanan hari biasa
  const hitung = new Map<string, Map<string, number>>();
  for (const b of berangkatDari(stasiun, false)) {
    const m = hitung.get(b.arah) ?? new Map<string, number>();
    m.set(b.tujuan, (m.get(b.tujuan) ?? 0) + 1);
    hitung.set(b.arah, m);
  }
  // urut dari arah yang keretanya paling banyak
  const total = (m: Map<string, number>) => [...m.values()].reduce((x, y) => x + y, 0);
  const arah: ArahPapan[] = [...hitung].sort((a, b) => total(b[1]) - total(a[1])).map(([kunci, m]) => ({
    kunci, jalur: kunci.split(":")[0], ke: [...m].sort((a, b) => b[1] - a[1])[0][0],
  }));

  let daftar = hariIni.filter((b) => b.jam >= sekarang);
  // sebelum 03.00: kereta "kemarin" yang lewat tengah malam masih jalan
  if (sekarang < 180) {
    const malam = berangkatDari(stasiun, akhirPekan((w.hari + 6) % 7))
      .filter((b) => b.jam >= 1440 && b.jam - 1440 >= sekarang).map((b) => ({ ...b, jam: b.jam - 1440 }));
    daftar = [...malam, ...daftar].sort((a, b) => a.jam - b.jam);
  }
  const besokSemua = berangkatDari(stasiun, akhirPekan((w.hari + 1) % 7));
  const besok = arah.filter((a) => !daftar.some((b) => b.arah === a.kunci))
    .map((a) => besokSemua.find((b) => b.arah === a.kunci)).filter((b): b is Berangkat => !!b);
  return { arah, daftar, besok, libur };
}

// ----- ringkasan jadwal satu jalur (halaman jalur) -----

export type RingkasArah = {
  /** Tujuan akhir yang paling sering di arah ini. */
  ke: string;
  /** Kereta pertama & terakhir: jam berangkat dari stasiun awalnya. */
  pertama: { jam: number; dari: string };
  terakhir: { jam: number; dari: string };
  /** Jarak antar-kereta (menit, median) di stasiun tersibuk arah ini, hari kerja. */
  sibuk: number | null;
  siang: number | null;
};
export type RingkasJalur = { arah: RingkasArah[]; kerja: number; libur: number };

const SIBUK: [number, number] = [6 * 60, 9 * 60];
const SIANG: [number, number] = [10 * 60, 15 * 60];
function median(x: number[]) {
  if (!x.length) return null;
  const s = [...x].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

/** Jam pertama/terakhir per arah & jarak antar-kereta, dihitung dari jadwal resmi. null kalau jalur tidak berjadwal. */
export function ringkasJalur(jalur: string): RingkasJalur | null {
  const semua = PERJALANAN.filter((p) => p.jalur === jalur);
  if (!semua.length) return null;
  const u = jalurById(jalur)?.urutan ?? [];
  const grup = new Map<number, Perjalanan[]>();
  for (const p of semua) {
    const a = Math.sign(u.indexOf(p.henti.at(-1)!.s) - u.indexOf(p.henti[0].s)) || 1;
    grup.set(a, [...(grup.get(a) ?? []), p]);
  }
  const arah = [...grup.values()].sort((a, b) => b.length - a.length).map((ps): RingkasArah => {
    const tujuan = new Map<string, number>();
    for (const p of ps) tujuan.set(p.henti.at(-1)!.s, (tujuan.get(p.henti.at(-1)!.s) ?? 0) + 1);
    const awal = [...ps].sort((a, b) => a.henti[0].m - b.henti[0].m);
    // stasiun yang paling banyak dilewati kereta arah ini (bukan sebagai stasiun akhir)
    const lewat = new Map<string, number[]>();
    for (const p of ps) for (const h of p.henti.slice(0, -1)) lewat.set(h.s, [...(lewat.get(h.s) ?? []), h.m]);
    const jam = [...lewat.values()].sort((a, b) => b.length - a.length)[0].sort((a, b) => a - b);
    const jarak = ([a, b]: [number, number]) => median(jam.slice(1).map((m, i) => (jam[i] >= a && m <= b ? m - jam[i] : -1)).filter((d) => d >= 0));
    return {
      ke: [...tujuan].sort((a, b) => b[1] - a[1])[0][0],
      pertama: { jam: awal[0].henti[0].m, dari: awal[0].henti[0].s },
      terakhir: { jam: awal.at(-1)!.henti[0].m, dari: awal.at(-1)!.henti[0].s },
      sibuk: jarak(SIBUK),
      siang: jarak(SIANG),
    };
  });
  return { arah, kerja: semua.length, libur: semua.filter((p) => !p.batalLibur).length };
}
