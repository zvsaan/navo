// Contoh pertanyaan di halaman Tanya: sebagian dari riwayat pengguna, sisanya diacak dari tempat populer
// yang cocok dengan waktunya (pagi hari kerja → kantor, sore/akhir pekan → jalan-jalan).
import type { RuteTersimpan } from "./simpanan";
import { waktuWib } from "./operasional";

export type Saran = { teks: string; pribadi: boolean };

const ASAL = ["Bekasi", "Depok", "Bogor", "Tangerang", "Lebak Bulus", "Cikarang", "Serpong", "Jatinegara", "Cibubur", "Tanah Abang", "Manggarai", "Pondok Cina", "Citayam", "Rangkasbitung", "Duri"];
const KANTOR = ["Sudirman", "SCBD", "Kuningan", "Thamrin", "Gatot Subroto", "Bundaran HI", "Kemayoran", "Mega Kuningan"];
const JALAN = ["Kota Tua", "Monas", "Ancol", "GBK Senayan", "Blok M", "Grand Indonesia", "Ragunan", "TMII", "Kebun Raya Bogor", "PIK", "Summarecon Mall Kelapa Gading", "Bandara Soekarno-Hatta", "Stasiun Gambir", "Universitas Indonesia", "Pasar Senen"];
const JALUR = ["LRT Jabodebek", "MRT Jakarta", "KRL Bogor", "KRL Rangkasbitung", "KA Bandara", "TransJakarta Koridor 1"];
const POLA = [(a: string, b: string) => `Dari ${a} ke ${b} naik apa?`, (a: string, b: string) => `${a} ke ${b}`, (a: string, b: string) => `Gimana ke ${b} dari ${a}?`];

const pilih = <T,>(l: readonly T[], acak: () => number) => l[Math.floor(acak() * l.length)];
const label = (s: string) => s.replace(/ (KRL|MRT|LRT|TJ)$/, "");

/**
 * 4 contoh pertanyaan. `riwayat` = rute terakhir (terbaru di depan), `tanyaLalu` = pertanyaan yang pernah dikirim.
 * `acak` bisa diganti untuk tes.
 */
export function saranTanya(riwayat: RuteTersimpan[], tanyaLalu: string[], waktu: Date, acak: () => number = Math.random, jumlah = 4): Saran[] {
  const w = waktuWib(waktu);
  const libur = w.hari === 0 || w.hari === 6;
  const hasil: Saran[] = [];
  const ada = (t: string) => hasil.some((s) => s.teks.toLowerCase() === t.toLowerCase());
  const tambah = (teks: string, pribadi: boolean) => { if (!ada(teks) && hasil.length < jumlah) hasil.push({ teks, pribadi }); };

  // pribadi, paling banyak 2: rute terakhir (dibalik untuk pulang mulai sore) + pertanyaan terakhir
  const r = riwayat[0];
  if (r) tambah(w.jam >= 15 ? `Pulang dari ${label(r.tujuan.label)} ke ${label(r.asal.label)}` : `Dari ${label(r.asal.label)} ke ${label(r.tujuan.label)}`, true);
  const q = tanyaLalu.find((t) => !ada(t));
  if (q) tambah(q, true);
  if (hasil.length < 2 && riwayat[1]) tambah(`Dari ${label(riwayat[1].asal.label)} ke ${label(riwayat[1].tujuan.label)}`, true);

  // umum: tujuan menurut waktu, sesekali pertanyaan jalur
  const tujuan = !libur && w.jam >= 5 && w.jam < 10 ? KANTOR : libur ? JALAN : [...KANTOR, ...JALAN];
  let tanyaJalur = false, tanyaCuaca = false;
  const bagianHari = w.jam < 11 ? "pagi ini" : w.jam < 15 ? "siang ini" : w.jam < 18 ? "sore ini" : "malam ini";
  for (let coba = 0; hasil.length < jumlah && coba < 50; coba++) {
    if (!tanyaJalur && acak() < 0.25) { tanyaJalur = true; { const j = pilih(JALUR, acak); tambah(`${j} lewat ${j.startsWith("TransJakarta") ? "halte" : "stasiun"} mana saja?`, false); } continue; }
    if (!tanyaCuaca && acak() < 0.2) { tanyaCuaca = true; tambah(`Hujan nggak di ${pilih(ASAL, acak)} ${bagianHari}?`, false); continue; }
    const a = pilih(ASAL, acak), b = pilih(tujuan, acak);
    if (a !== b) tambah(pilih(POLA, acak)(a, b), false);
  }
  return hasil;
}
