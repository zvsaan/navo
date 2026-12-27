// Perkiraan tarif per rute, dari aturan tarif yang diumumkan operator.
// Angka aturannya ada di src/data/layanan.json (bagian "tarif").
// Bukan angka resmi per perjalanan: tetap cek aplikasi resmi (Access by KAI / MyMRTJ / LRT Jakarta).
import { jalurById, jenisBus } from "./jaringan";
import { jamSibuk } from "./jadwal";
import { waktuWib } from "./operasional";
import { keMenit } from "./layanan";
import { LAYANAN } from "./layanan";
import type { Langkah, Rute } from "./rute";

export type Moda = "KRL" | "MRT" | "LRT Jakarta" | "LRT Jabodebek" | "KA Bandara" | "TransJakarta" | "Mikrotrans" | "Royaltrans" | "Bus Kota";
export type BarisTarif = { moda: Moda; jalur: string; rp: number; dari: string; ke: string; catatan?: string };
export type InfoJakLingko = {
  /** Total perjalanan jika moda JakLingko (TJ/Mikrotrans + MRT + LRT Jakarta) dibayar dengan kartu/aplikasi JakLingko. */
  total: number;
  /** Penghematan dibanding bayar terpisah per moda. */
  hemat: number;
  /** Batas maksimal gabungan moda terintegrasi (Rp10.000). */
  batas: number;
  /** Daftar moda terintegrasi dalam perjalanan ini. */
  moda: Moda[];
};
export type Tarif = { total: number; rincian: BarisTarif[]; jaklingko?: InfoJakLingko };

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
  if (j.jaringan === "TJ") {
    const jb = jenisBus(j);
    if (jb === "mikrotrans") return "Mikrotrans";
    if (jb === "bodetabek") return "Bus Kota";
    return jb === "royaltrans" ? "Royaltrans" : "TransJakarta";
  }
  return j.jaringan === "MRT" ? "MRT" : j.jaringan === "LRTJ" ? "LRT Jakarta" : j.jaringan === "LRTJBD" ? "LRT Jabodebek" : "KRL";
}

function tarifBodetabek(idJalur: string): { rp: number; catatan: string } {
  if (idJalur.startsWith("tayo-")) return { rp: T.bodetabek.tayo, catatan: "Bus Tayo Tangerang (flat)" };
  if (idJalur.startsWith("depok-")) return { rp: T.bodetabek.depok, catatan: "BisKita Trans Depok (perkiraan)" };
  if (idJalur.startsWith("bekasi-")) return { rp: T.bodetabek.bekasi, catatan: "Trans Wibawa Mukti (perkiraan)" };
  return { rp: T.bodetabek.bogor, catatan: "BisKita Trans Pakuan Bogor (perkiraan)" };
}

/** Operator yang termasuk dalam skema Tarif Integrasi JakLingko (maks Rp10.000 jika ≥2 operator dalam 3 jam). */
function operatorJakLingko(m: Moda): "tj" | "mrt" | "lrtj" | null {
  if (m === "TransJakarta" || m === "Mikrotrans") return "tj";
  if (m === "MRT") return "mrt";
  if (m === "LRT Jakarta") return "lrtj";
  return null;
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
    const jb = jenisBus(jalurById(l.jalur)!);
    const akhirJb = akhir ? jenisBus(jalurById(akhir.langkah.at(-1)!.jalur)!) : null;
    // pindah koridor BRT TJ di halte yang sama tidak tap ulang; Non-BRT, Mikrotrans, Bus Kota, KA Bandara & Royaltrans per perjalanan
    const gabungTj = moda === "TransJakarta" && jb === "brt" && akhirJb === "brt";
    if (akhir && akhir.moda === moda && !sebelumnyaJalan && moda !== "KA Bandara" && moda !== "Royaltrans" && moda !== "Mikrotrans" && moda !== "Bus Kota" && (moda !== "TransJakarta" || gabungTj)) {
      akhir.langkah.push(l);
    } else {
      grup.push({ moda, langkah: [l] });
    }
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
      case "TransJakarta": {
        const jb = jenisBus(jalurById(pertama.jalur)!);
        const tj = tarifTransjakarta(waktu);
        return { ...dasar, rp: tj.rp, catatan: `${tj.catatan} · ${jb === "brt" ? "BRT (tap di halte)" : "Non-BRT (tap di bus)"}` };
      }
      case "Mikrotrans": return { ...dasar, rp: T.transjakarta.mikrotrans, catatan: "Gratis · wajib tap kartu" };
      case "Royaltrans": return { ...dasar, rp: T.transjakarta.royaltrans, catatan: "Bus premium" };
      case "Bus Kota": return { ...dasar, ...tarifBodetabek(pertama.jalur) };
    }
  });

  const total = rincian.reduce((t, x) => t + x.rp, 0);

  // Hitung potensi hemat Tarif Integrasi JakLingko (gabungan ≥2 operator di antara TJ/Mikrotrans, MRT, LRT Jakarta → maks Rp10.000)
  const ops = new Set<string>();
  const modaTerintegrasi: Moda[] = [];
  let totalTerintegrasi = 0;
  for (const x of rincian) {
    const op = operatorJakLingko(x.moda);
    if (!op) continue;
    ops.add(op);
    if (!modaTerintegrasi.includes(x.moda)) modaTerintegrasi.push(x.moda);
    totalTerintegrasi += x.rp;
  }
  const jaklingko: InfoJakLingko | undefined =
    ops.size >= 2 && totalTerintegrasi > T.jaklingko.maks
      ? {
          total: total - (totalTerintegrasi - T.jaklingko.maks),
          hemat: totalTerintegrasi - T.jaklingko.maks,
          batas: T.jaklingko.maks,
          moda: modaTerintegrasi,
        }
      : undefined;

  return jaklingko ? { total, rincian, jaklingko } : { total, rincian };
}

export const rupiah = (n: number) => `Rp${n.toLocaleString("id-ID")}`;

export type OngkosKomuter = {
  hariKerja: number;
  pp: number;
  bulanan: number;
  jaklingkoPp?: number;
  jaklingkoBulanan?: number;
  hematBulanan?: number;
};

/** Hitung perkiraan biaya pulang-pergi (2×) dan bulanan (default 22 hari kerja = 44×), plus hemat JakLingko. */
export function ongkosKomuter(t: Tarif, hariKerja = 22): OngkosKomuter {
  const pp = t.total * 2;
  const bulanan = pp * hariKerja;
  if (!t.jaklingko) return { hariKerja, pp, bulanan };
  const jaklingkoPp = t.jaklingko.total * 2;
  const jaklingkoBulanan = jaklingkoPp * hariKerja;
  return { hariKerja, pp, bulanan, jaklingkoPp, jaklingkoBulanan, hematBulanan: bulanan - jaklingkoBulanan };
}

/** Ringkasan aturan tarif untuk ditampilkan (src/data/layanan.json → tarif.ringkasan). */
export const ATURAN_TARIF = T.ringkasan;
