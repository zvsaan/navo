// Status jalur untuk halaman "Jadwal": buka/tutup, jam sibuk, kereta tiap berapa menit.
// Angkanya ada di src/data/layanan.json (frekuensi, jamSibuk, perubahan, perjalananKrl).
// Angka tanpa sumber berita ditandai `perkiraan`.
import { jalurById } from "./jaringan";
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

export type Kelompok = "krl" | "mrt" | "lrt" | "bandara";
export function kelompok(id: string): Kelompok {
  if (id === "ka-bandara") return "bandara";
  const jar = jalurById(id)!.jaringan;
  return jar === "KRL" ? "krl" : jar === "MRT" ? "mrt" : "lrt";
}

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
