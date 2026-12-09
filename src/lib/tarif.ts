// Perkiraan tarif per rute, dari aturan tarif yang diumumkan operator.
// Angka aturannya ada di src/data/layanan.json (bagian "tarif").
// Bukan angka resmi per perjalanan: tetap cek aplikasi resmi (Access by KAI / MyMRTJ / LRT Jakarta).
import { jalurById } from "./jaringan";
import { jamSibuk } from "./jadwal";
import { waktuWib } from "./operasional";
import { keMenit } from "./layanan";
import { LAYANAN } from "./layanan";
import type { Langkah, Rute } from "./rute";

export type Moda = "KRL" | "MRT" | "LRT Jakarta" | "LRT Jabodebek" | "KA Bandara" | "TransJakarta" | "Royaltrans";
export type BarisTarif = { moda: Moda; jalur: string; rp: number; dari: string; ke: string; catatan?: string };
export type Tarif = { total: number; rincian: BarisTarif[] };

type Naik = Extract<Langkah, { jenis: "naik" }>;

const BANDARA = "krl-bandara-soekarno-hatta";
const T = LAYANAN.tarif;

/** KRL: tarif dasar untuk sekian km pertama, lalu tambahan tiap kelipatan km (dihitung dari jarak rel). */
export function tarifKrl(meter: number) {
  const lebih = Math.max(0, meter / 1000 - T.krl.kmDasar);
  return T.krl.dasar + T.krl.tambah * Math.ceil(lebih / T.krl.tiapKm);
}

/** MRT Jakarta: tarif dasar + per stasiun, dengan batas maksimum. */
export function tarifMrt(jumlahStasiun: number) {
  return Math.min(T.mrt.maks, T.mrt.dasar + T.mrt.perStasiun * jumlahStasiun);
}

/** LRT Jabodebek: tarif dasar km pertama + per km; batas maksimum lebih tinggi saat jam sibuk hari kerja. */
export function tarifLrtJabodebek(meter: number, waktu: Date) {
  const sibuk = jamSibuk("lrt-cibubur", waktu);
  const batas = sibuk ? T.lrtJabodebek.maksSibuk : T.lrtJabodebek.maksBiasa;
  const rp = Math.min(batas, T.lrtJabodebek.dasar + T.lrtJabodebek.perKm * Math.ceil(Math.max(0, meter / 1000 - 1)));
  return { rp, catatan: `${sibuk ? "Jam sibuk" : "Di luar jam sibuk"}, maks ${rupiah(batas)}` };
}

/** KA Bandara: tarif tergantung stasiun naik/turun selain bandara. */
function tarifBandara(dari: string, ke: string): { rp: number; catatan?: string } {
  const ujung = dari === BANDARA ? ke : dari;
  const khusus = T.kaBandara.khusus.find((k) => k.stasiun.includes(ujung));
  return khusus ? { rp: khusus.rp, catatan: khusus.catatan } : { rp: T.kaBandara.normal };
}

/** TransJakarta: flat, lebih murah kalau naik di jam pagi (dihitung dari jam berangkat). */
export function tarifTransjakarta(waktu: Date) {
  const w = waktuWib(waktu), t = w.jam * 60 + w.menit;
  const [a, b] = T.transjakarta.jamPagi.map(keMenit);
  return t >= a && t < b ? { rp: T.transjakarta.pagi, catatan: "Tarif pagi" } : { rp: T.transjakarta.flat, catatan: "Tarif flat" };
}

function modaJalur(id: string): Moda {
  if (id === "ka-bandara") return "KA Bandara";
  const j = jalurById(id)!;
  if (j.jaringan === "TJ") return j.premium ? "Royaltrans" : "TransJakarta";
  return j.jaringan === "MRT" ? "MRT" : j.jaringan === "LRTJ" ? "LRT Jakarta" : j.jaringan === "LRTJBD" ? "LRT Jabodebek" : "KRL";
}

/**
 * Kelompokkan langkah naik yang berurutan dalam satu sistem tanpa keluar stasiun
 * (mis. KRL Bogor → pindah peron → KRL Cikarang = satu kali tap), lalu hitung tarif per kelompok.
 */
export function hitungTarif(r: Rute, waktu: Date = new Date()): Tarif {
  const grup: { moda: Moda; langkah: Naik[] }[] = [];
  let sebelumnyaJalan = true;
  for (const l of r.langkah) {
    if (l.jenis === "jalan") { sebelumnyaJalan = true; continue; }
    const moda = modaJalur(l.jalur);
    const akhir = grup.at(-1);
    // pindah koridor TJ di halte yang sama juga tidak tap ulang; KA Bandara & Royaltrans bayar per perjalanan
    if (akhir && akhir.moda === moda && !sebelumnyaJalan && moda !== "KA Bandara" && moda !== "Royaltrans") akhir.langkah.push(l);
    else grup.push({ moda, langkah: [l] });
    sebelumnyaJalan = false;
  }

  const rincian = grup.map(({ moda, langkah }): BarisTarif => {
    const pertama = langkah[0], terakhir = langkah.at(-1)!;
    const dasar = { moda, jalur: pertama.jalur, dari: pertama.dari, ke: terakhir.ke };
    const meter = langkah.reduce((t, l) => t + l.meter, 0);
    switch (moda) {
      case "KRL": return { ...dasar, rp: tarifKrl(meter) };
      case "MRT": return { ...dasar, rp: tarifMrt(langkah.reduce((t, l) => t + l.stasiun.length - 1, 0)) };
      case "LRT Jakarta": return { ...dasar, rp: T.lrtJakarta.flat, catatan: "Tarif flat" };
      case "LRT Jabodebek": return { ...dasar, ...tarifLrtJabodebek(meter, waktu) };
      case "KA Bandara": return { ...dasar, ...tarifBandara(pertama.stasiun[0], terakhir.stasiun.at(-1)!) };
      case "TransJakarta": return { ...dasar, ...tarifTransjakarta(waktu) };
      case "Royaltrans": return { ...dasar, rp: T.transjakarta.royaltrans, catatan: "Bus premium" };
    }
  });
  return { total: rincian.reduce((t, x) => t + x.rp, 0), rincian };
}

export const rupiah = (n: number) => `Rp${n.toLocaleString("id-ID")}`;

/** Ringkasan aturan tarif untuk ditampilkan (src/data/layanan.json → tarif.ringkasan). */
export const ATURAN_TARIF = T.ringkasan;
