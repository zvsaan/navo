// Status jalur untuk halaman "Jadwal": buka/tutup, jam sibuk, kereta tiap berapa menit.
// Angkanya ada di src/data/layanan.json (frekuensi, jamSibuk, perubahan, perjalananKrl).
// Angka tanpa sumber berita ditandai `perkiraan`.
import { jaringan, jalurById, jalurRel } from "./jaringan";
import { LAYANAN, keMenit, type IdSumber } from "./layanan";
import { JAM, tampilJam, waktuWib } from "./operasional";

export const GAPEKA = LAYANAN.gapeka;
/** Jumlah perjalanan KRL Jabodetabek per hari (sebelum → sesudah GAPEKA). */
export const PERJALANAN_KRL = LAYANAN.perjalananKrl;
/** Perubahan penting GAPEKA (urut dari yang paling terasa). */
export const PERUBAHAN = LAYANAN.perubahan;

type Rentang = [number, number]; // menit sejak 00.00

export type Frekuensi = {
  /** Arah layanan, untuk subjudul. */
  relasi: string;
  /** Jarak antar-kereta (menit) saat jam sibuk & di luar jam sibuk. */
  sibuk: number;
  biasa: number;
  /** true = belum ada angka resmi/berita, ini perkiraan aplikasi. */
  perkiraan: boolean;
  /** Jam sibuk hari kerja (Senin–Jumat). */
  jamSibuk: Rentang[];
  catatan?: string;
  sumber: IdSumber[];
};

export const FREKUENSI: Record<string, Frekuensi> = Object.fromEntries(Object.entries(LAYANAN.jalur).map(([id, { relasi, frekuensi: f }]) => [id, {
  relasi, sibuk: f.sibuk, biasa: f.biasa, perkiraan: f.perkiraan, catatan: f.catatan, sumber: f.sumber,
  jamSibuk: LAYANAN.jamSibuk[f.jamSibuk].map(([a, b]): Rentang => [keMenit(a), keMenit(b)]),
}]));

export type Kelompok = "krl" | "mrt" | "lrt" | "tj" | "mikrotrans" | "bodetabek" | "bandara";
export function kelompok(id: string): Kelompok {
  if (id === "ka-bandara") return "bandara";
  const j = jalurById(id)!;
  if (j.jenisBus === "mikrotrans" || id.startsWith("jak-")) return "mikrotrans";
  if (j.jenisBus === "bodetabek" || /^(tayo|depok|bekasi|bogor)-/.test(id)) return "bodetabek";
  const jar = j.jaringan;
  return jar === "KRL" ? "krl" : jar === "MRT" ? "mrt" : jar === "TJ" ? "tj" : "lrt";
}
export const LABEL_KELOMPOK: Record<Kelompok, string> = { krl: "KRL", mrt: "MRT", lrt: "LRT", tj: "TJ", mikrotrans: "Mikrotrans", bodetabek: "Bus Kota", bandara: "KA Bandara" };
/** Kelompok yang punya jalur, urut seperti LABEL_KELOMPOK: moda baru cukup ditambah di sana dan di data. */
export const DAFTAR_KELOMPOK = (Object.keys(LABEL_KELOMPOK) as Kelompok[]).filter((k) => jaringan.jalur.some((j) => kelompok(j.id) === k));

const durasi = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} j ${m % 60} m` : `${m} m`);

export type Status = {
  buka: boolean;
  /** "Beroperasi" | "Belum buka" | "Sudah tutup" */
  label: string;
  /** Kalimat pendek: kapan buka/tutup. */
  keterangan: string;
  sibuk: boolean;
  /** Jarak antar-kereta yang berlaku sekarang (menit). */
  tiap: number;
  /** Posisi sekarang di rentang jam operasi, 0..1 (null kalau di luar). */
  progres: number | null;
};

/** Hari kerja & jam sibuk untuk jalur tertentu (WIB). */
export function jamSibuk(id: string, waktu: Date = new Date()) {
  const w = waktuWib(waktu);
  const t = w.jam * 60 + w.menit;
  const kerja = w.hari >= 1 && w.hari <= 5;
  return kerja && FREKUENSI[id].jamSibuk.some(([a, b]) => t >= a && t < b);
}

export function statusJalur(id: string, waktu: Date = new Date()): Status {
  const w = waktuWib(waktu);
  const t = w.jam * 60 + w.menit;
  const jam = JAM[id], f = FREKUENSI[id];
  const a = keMenit(jam.mulai), b = keMenit(jam.selesai);
  const sibuk = jamSibuk(id, waktu);
  const tiap = sibuk ? f.sibuk : f.biasa;
  if (t < a) return { buka: false, label: "Belum buka", keterangan: `Buka ${tampilJam(jam.mulai)} · ${durasi(a - t)} lagi`, sibuk, tiap, progres: null };
  if (t > b) return { buka: false, label: "Sudah tutup", keterangan: `Buka lagi besok ${tampilJam(jam.mulai)}`, sibuk, tiap, progres: null };
  return { buka: true, label: "Beroperasi", keterangan: `Terakhir ±${tampilJam(jam.selesai)} · ${durasi(b - t)} lagi`, sibuk, tiap, progres: (t - a) / (b - a) };
}

const jamTitik = (m: number) => tampilJam(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);

type Teks = { panjang: string; singkat: string };

function bacaSuasana(waktu: Date): Teks {
  const w = waktuWib(waktu);
  if (w.hari === 0 || w.hari === 6) return { panjang: "Akhir pekan, tanpa jam sibuk", singkat: "Akhir pekan, tanpa jam sibuk" };
  const t = w.jam * 60 + w.menit;
  const rentang = FREKUENSI["krl-bogor"].jamSibuk;
  const kini = rentang.find(([a, b]) => t >= a && t < b);
  if (kini) return { panjang: `Jam sibuk ${w.jam < 12 ? "pagi" : "sore"} · sampai ${jamTitik(kini[1])}`, singkat: `Jam sibuk sampai ${jamTitik(kini[1])}` };
  const berikut = rentang.find(([a]) => a > t);
  if (berikut) return { panjang: `Di luar jam sibuk · sibuk lagi ${jamTitik(berikut[0])}`, singkat: `Jam sibuk mulai ${jamTitik(berikut[0])}` };
  return { panjang: "Di luar jam sibuk", singkat: "Di luar jam sibuk" };
}

/** Kalimat suasana sekarang, mis. "Jam sibuk sore · sampai 20.00" atau "Di luar jam sibuk · sibuk lagi 16.00". */
export const suasana = (waktu: Date) => bacaSuasana(waktu).panjang;

/** judul/keterangan untuk tempat lebar (Jadwal); `singkat` untuk tempat sempit (banner Beranda), muat satu baris. */
export type Ringkasan = { buka: number; total: number; judul: string; keterangan: string; singkat: { judul: string; keterangan: string } };

/** Ringkasan untuk kartu status di Beranda & Jadwal. */
export function ringkasan(waktu: Date): Ringkasan {
  // banner = kereta saja (TJ punya layanan malam, jadi selalu "buka")
  const total = jalurRel.length;
  const buka = jalurRel.filter((j) => statusJalur(j.id, waktu).buka).length;
  if (buka > 0) {
    const s = bacaSuasana(waktu);
    return buka === total
      ? { buka, total, judul: "Semua jalur beroperasi", keterangan: s.panjang, singkat: { judul: "Semua jalur buka", keterangan: s.singkat } }
      : { buka, total, judul: `${buka} dari ${total} jalur beroperasi`, keterangan: s.panjang, singkat: { judul: `${buka}/${total} jalur buka`, keterangan: s.singkat } };
  }
  const pertama = `Kereta pertama ±${jamTitik(Math.min(...jalurRel.map((j) => keMenit(JAM[j.id].mulai))))}`;
  return { buka, total, judul: "Belum ada kereta beroperasi", keterangan: pertama, singkat: { judul: "Belum ada kereta", keterangan: pertama } };
}
