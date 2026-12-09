// Jam operasional per jalur + peringatan rute di luar jam operasi.
// Angkanya ada di src/data/layanan.json (bagian "jalur.*.jam" & "bandaraTerbatas"), sumbernya di sumber.json.
import { jalurById, jalurBus } from "./jaringan";
import { LAYANAN, keMenit, type IdSumber } from "./layanan";
import type { Rute } from "./rute";

export type JamJalur = { mulai: string; selesai: string; catatan: string; sumber: IdSumber[] };

export const JAM: Record<string, JamJalur> = Object.fromEntries(Object.entries(LAYANAN.jalur).map(([id, j]) => [id, j.jam]));

/** KA Bandara yang naik dari stasiun tertentu (Bogor / Depok Baru) hanya beberapa perjalanan sehari. */
const BANDARA_TERBATAS = LAYANAN.bandaraTerbatas;

/** Hari & jam di WIB (UTC+7), apa pun zona waktu perangkat/server. */
export function waktuWib(d: Date) {
  const w = new Date(d.getTime() + 7 * 3600_000);
  return { hari: w.getUTCDay(), jam: w.getUTCHours(), menit: w.getUTCMinutes() };
}

export const tampilJam = (hhmm: string) => (hhmm === "24:00" ? "24.00" : hhmm.replace(":", "."));
export const rentangJam = (id: string) => { const j = JAM[id]; return j ? `${tampilJam(j.mulai)}–${tampilJam(j.selesai)}` : null; };

export type Peringatan = { jalur: string; jenis: "belum" | "lewat"; pesan: string };

/**
 * Perkirakan jam naik tiap kereta di rute (berangkat sekarang + waktu tempuh langkah sebelumnya),
 * lalu bandingkan dengan jam operasi jalurnya.
 */
export function cekJamOperasi(r: Rute, waktu: Date = new Date()): Peringatan[] {
  const w = waktuWib(waktu);
  let t = w.jam * 60 + w.menit;
  const hasil: Peringatan[] = [];
  for (const l of r.langkah) {
    if (l.jenis === "jalan") { t += l.menit; continue; }
    const naik = t + l.tunggu;
    const jam = JAM[l.jalur];
    if (jam) {
      let [mulai, selesai] = [keMenit(jam.mulai), keMenit(jam.selesai)];
      let catatanKhusus = "";
      const khusus = l.jalur === "ka-bandara" ? BANDARA_TERBATAS[l.stasiun[0]] : undefined;
      if (khusus) { [mulai, selesai] = khusus.map(keMenit); catatanKhusus = ` dari ${l.dari}`; }
      const nama = jalurById(l.jalur)!.nama;
      const [Moda, moda] = jalurBus(jalurById(l.jalur)!) ? ["Bus", "bus"] : ["Kereta", "kereta"];
      if (naik < mulai) {
        hasil.push({ jalur: l.jalur, jenis: "belum", pesan: `${nama} belum beroperasi saat kamu sampai di ${l.dari} (±${tampilJam(menitKeJam(naik))}). ${Moda} pertama${catatanKhusus} ±${tampilJam(menitKeJam(mulai))}.` });
      } else if (naik > selesai) {
        hasil.push({ jalur: l.jalur, jenis: "lewat", pesan: `${Moda} terakhir ${nama}${catatanKhusus} ±${tampilJam(menitKeJam(selesai))}. Kamu baru sampai di ${l.dari} ±${tampilJam(menitKeJam(naik))}, kemungkinan sudah tidak ada ${moda}.` });
      }
    }
    t = naik + l.menit;
  }
  return hasil;
}

function menitKeJam(m: number) {
  const x = ((Math.round(m) % 1440) + 1440) % 1440;
  if (m >= 1440 && x === 0) return "24:00";
  return `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
}
