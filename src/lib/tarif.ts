// Perkiraan tarif per rute berdasarkan Pergub DKI Jakarta No. 31/2026 (berlaku 2 Jan 2027)
// dan aturan tarif yang diumumkan operator (KAI Commuter, MRTJ, LRTJ, LRT Jabodebek, TransJakarta, Bodetabek).
// Angka aturannya ada di src/data/layanan.json (bagian "tarif").
import { jalurById, jenisBus } from "./jaringan";
import { jamSibuk } from "./jadwal";
import { LAYANAN } from "./layanan";
import type { Langkah, Rute } from "./rute";

export type Moda =
  | "KRL"
  | "MRT"
  | "LRT Jakarta"
  | "LRT Jabodebek"
  | "KA Bandara"
  | "TransJakarta"
  | "Transjabodetabek"
  | "Mikrotrans"
  | "Royaltrans"
  | "Bus Kota";

export type BarisTarif = { moda: Moda; jalur: string; rp: number; dari: string; ke: string; catatan?: string };

export type InfoJakLingko = {
  /** Total perjalanan jika moda terintegrasi DKI (TJ/Mikrotrans/Transjabodetabek + MRT + LRT Jakarta) dibayar terintegrasi. */
  total: number;
  /** Penghematan dibanding bayar terpisah per moda. */
  hemat: number;
  /** Tarif integrasi bagian antarmoda DKI (Rp2.500 + Rp250/km, maks Rp10.000 / 3 jam). */
  batas: number;
  /** Batas maksimal tarif integrasi antarmoda (Rp10.000). */
  maks: number;
  /** Perkiraan jarak gabungan moda terintegrasi (km). */
  km: number;
  /** Daftar moda terintegrasi dalam perjalanan ini. */
  moda: Moda[];
};

export type InfoLangganan = {
  nama: string;
  harga: number;
  hemat: number;
};

export type Tarif = { total: number; rincian: BarisTarif[]; jaklingko?: InfoJakLingko };

type Naik = Extract<Langkah, { jenis: "naik" }>;

const BANDARA = "krl-bandara-soekarno-hatta";
const T = LAYANAN.tarif;

/** Rute Transjabodetabek lintas Bodetabek (tarif Rp10.000 / 3 jam sesuai Pergub DKI 31/2026). */
export function transjabodetabek(jalurId: string): boolean {
  const j = jalurById(jalurId);
  if (!j || j.jaringan !== "TJ" || j.premium) return false;
  return Boolean(j.transjabodetabek) || /^tj-[sdb]\d+/i.test(jalurId);
}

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

/**
 * TransJakarta Intramoda (Pergub DKI 31/2026, berlaku 2 Jan 2027):
 * Flat Rp5.000 untuk durasi 3 jam (tarif pagi Rp2.000 pukul 05.00–07.00 telah dihapus).
 */
export function tarifTransjakarta() {
  return { rp: T.transjakarta.flat, catatan: `Intramoda ${T.transjakarta.jamIntegrasi} jam` };
}

/**
 * Rumus Tarif Integrasi Antarmoda (Pergub DKI 31/2026):
 * Rp2.500 (biaya awal) + Rp250/km, maksimal Rp10.000 untuk 3 jam.
 */
export function tarifIntegrasiAntarmoda(meter: number, pakaiTransjabodetabek = false): { rp: number; km: number } {
  const km = Math.max(1, Math.round(meter / 1000));
  if (pakaiTransjabodetabek) return { rp: T.jaklingko.maks, km };
  const rp = Math.min(T.jaklingko.maks, T.jaklingko.dasar + km * T.jaklingko.perKm);
  return { rp, km };
}

function modaJalur(id: string): Moda {
  if (id === "ka-bandara") return "KA Bandara";
  const j = jalurById(id)!;
  if (j.jaringan === "TJ") {
    const jb = jenisBus(j);
    if (jb === "mikrotrans") return "Mikrotrans";
    if (jb === "bodetabek") return "Bus Kota";
    if (jb === "royaltrans") return "Royaltrans";
    return transjabodetabek(id) ? "Transjabodetabek" : "TransJakarta";
  }
  return j.jaringan === "MRT" ? "MRT" : j.jaringan === "LRTJ" ? "LRT Jakarta" : j.jaringan === "LRTJBD" ? "LRT Jabodebek" : "KRL";
}

function tarifBodetabek(idJalur: string): { rp: number; catatan: string } {
  if (idJalur.startsWith("tayo-")) return { rp: T.bodetabek.tayo, catatan: "Bus Tayo Tangerang (flat)" };
  if (idJalur.startsWith("depok-")) return { rp: T.bodetabek.depok, catatan: "BisKita Trans Depok (perkiraan)" };
  if (idJalur.startsWith("bekasi-")) return { rp: T.bodetabek.bekasi, catatan: "Trans Wibawa Mukti (perkiraan)" };
  return { rp: T.bodetabek.bogor, catatan: "BisKita Trans Pakuan Bogor (perkiraan)" };
}

/** Operator yang termasuk dalam skema Tarif Integrasi Antarmoda DKI (TJ/Mikrotrans/Transjabodetabek, MRT, LRT Jakarta). */
function operatorJakLingko(m: Moda): "tj" | "mrt" | "lrtj" | null {
  if (m === "TransJakarta" || m === "Mikrotrans" || m === "Transjabodetabek") return "tj";
  if (m === "MRT") return "mrt";
  if (m === "LRT Jakarta") return "lrtj";
  return null;
}

/**
 * Kelompokkan langkah naik yang berurutan dalam satu sistem, lalu hitung tarif sesuai Pergub DKI 31/2026:
 * - Intramoda TJ (BRT, Non-BRT, Mikrotrans) bebas pindah dalam 3 jam: Mikrotrans maks Rp2.000, BRT/Non-BRT maks Rp5.000.
 * - Transjabodetabek maks Rp10.000 / 3 jam (sudah termasuk pindah ke TJ/Mikrotrans/MRT/LRT Jakarta).
 * - Gabungan antarmoda (≥2 operator antara TJ, MRT Jakarta, LRT Jakarta): Rp2.500 + Rp250/km, maks Rp10.000 / 3 jam.
 */
export function hitungTarif(r: Rute, waktu: Date = new Date()): Tarif {
  const grup: { moda: Moda; langkah: Naik[]; meter: number }[] = [];
  let sebelumnyaJalan = true;
  for (const l of r.langkah) {
    if (l.jenis === "jalan") { sebelumnyaJalan = true; continue; }
    const moda = modaJalur(l.jalur);
    const akhir = grup.at(-1);
    const jb = jenisBus(jalurById(l.jalur)!);
    const akhirJb = akhir ? jenisBus(jalurById(akhir.langkah.at(-1)!.jalur)!) : null;
    // Pindah koridor BRT TJ di halte sama digabung 1 baris; KRL/MRT/LRT tanpa keluar stasiun digabung 1 baris
    const gabungTj = moda === "TransJakarta" && jb === "brt" && akhirJb === "brt";
    if (
      akhir &&
      akhir.moda === moda &&
      !sebelumnyaJalan &&
      moda !== "KA Bandara" &&
      moda !== "Royaltrans" &&
      moda !== "Mikrotrans" &&
      moda !== "Transjabodetabek" &&
      moda !== "Bus Kota" &&
      (moda !== "TransJakarta" || gabungTj)
    ) {
      akhir.langkah.push(l);
      akhir.meter += l.meter;
    } else {
      grup.push({ moda, langkah: [l], meter: l.meter });
    }
    sebelumnyaJalan = false;
  }

  // Pelacak total pembayaran intramoda TransJakarta (BRT + Non-BRT + Mikrotrans + Transjabodetabek) dalam 3 jam
  let bayarIntramodaTj = 0;
  let sudahTransjabodetabek = false;

  const rincian = grup.map(({ moda, langkah, meter }): BarisTarif => {
    const pertama = langkah[0], terakhir = langkah.at(-1)!;
    const dasar = { moda, jalur: pertama.jalur, dari: pertama.dari, ke: terakhir.ke };
    switch (moda) {
      case "KRL": return { ...dasar, rp: tarifKrl(meter) };
      case "MRT": return { ...dasar, rp: tarifMrt(langkah.reduce((t, l) => t + l.stasiun.length - 1, 0)) };
      case "LRT Jakarta": return { ...dasar, rp: T.lrtJakarta.flat, catatan: "Tarif flat" };
      case "LRT Jabodebek": return { ...dasar, ...tarifLrtJabodebek(meter, waktu) };
      case "KA Bandara": return { ...dasar, ...tarifBandara(pertama.stasiun[0], terakhir.stasiun.at(-1)!) };
      case "TransJakarta": {
        const jb = jenisBus(jalurById(pertama.jalur)!);
        const target = T.transjakarta.flat;
        const tambah = Math.max(0, target - bayarIntramodaTj);
        const pernahBayar = bayarIntramodaTj > 0;
        bayarIntramodaTj += tambah;
        const catatan =
          tambah === 0
            ? sudahTransjabodetabek
              ? "Termasuk tarif Transjabodetabek 3 jam"
              : "Bebas pindah intramoda 3 jam"
            : pernahBayar
              ? `Selisih intramoda 3 jam (total ${rupiah(target)})`
              : `Intramoda 3 jam · ${jb === "brt" ? "BRT (tap di halte)" : "Non-BRT (tap di bus)"}`;
        return { ...dasar, rp: tambah, catatan };
      }
      case "Transjabodetabek": {
        sudahTransjabodetabek = true;
        const target = T.transjakarta.transjabodetabek;
        const tambah = Math.max(0, target - bayarIntramodaTj);
        const pernahBayar = bayarIntramodaTj > 0;
        bayarIntramodaTj += tambah;
        const catatan =
          tambah === 0
            ? "Termasuk tarif Transjabodetabek 3 jam"
            : pernahBayar
              ? `Selisih Transjabodetabek 3 jam (total ${rupiah(target)})`
              : "Tarif 3 jam · termasuk lanjut TJ, MRT & LRT Jakarta";
        return { ...dasar, rp: tambah, catatan };
      }
      case "Mikrotrans": {
        const target = T.transjakarta.mikrotrans;
        const tambah = Math.max(0, target - bayarIntramodaTj);
        bayarIntramodaTj += tambah;
        const catatan =
          tambah === 0
            ? "Termasuk tarif intramoda 3 jam (wajib tap)"
            : "Tarif 3 jam · lanjut bus TJ cukup tambah Rp3.000";
        return { ...dasar, rp: tambah, catatan };
      }
      case "Royaltrans": return { ...dasar, rp: T.transjakarta.royaltrans, catatan: "Bus premium (di luar integrasi)" };
      case "Bus Kota": return { ...dasar, ...tarifBodetabek(pertama.jalur) };
    }
  });

  const total = rincian.reduce((t, x) => t + x.rp, 0);

  // Hitung potensi hemat Tarif Integrasi Antarmoda DKI (≥2 operator antara TJ/Mikrotrans/Transjabodetabek, MRT, LRT Jakarta)
  const ops = new Set<string>();
  const modaTerintegrasi: Moda[] = [];
  let totalTerintegrasi = 0;
  let meterTerintegrasi = 0;
  let adaTransjabodetabek = false;
  rincian.forEach((x, idx) => {
    const op = operatorJakLingko(x.moda);
    if (!op) return;
    ops.add(op);
    if (!modaTerintegrasi.includes(x.moda)) modaTerintegrasi.push(x.moda);
    if (x.moda === "Transjabodetabek") adaTransjabodetabek = true;
    totalTerintegrasi += x.rp;
    meterTerintegrasi += grup[idx].meter;
  });

  let jaklingko: InfoJakLingko | undefined;
  if (ops.size >= 2) {
    const integrasi = tarifIntegrasiAntarmoda(meterTerintegrasi, adaTransjabodetabek);
    if (integrasi.rp < totalTerintegrasi) {
      const hemat = totalTerintegrasi - integrasi.rp;
      jaklingko = {
        total: total - hemat,
        hemat,
        batas: integrasi.rp,
        maks: T.jaklingko.maks,
        km: integrasi.km,
        moda: modaTerintegrasi,
      };
    }
  }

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
  /** Rekomendasi paket langganan bulanan Pergub DKI 31/2026 bila lebih hemat dari bayar harian. */
  langganan?: InfoLangganan;
};

/** Hitung perkiraan biaya pulang-pergi (2×) dan bulanan (default 22 hari kerja = 44×), plus hemat integrasi & langganan bulanan. */
export function ongkosKomuter(t: Tarif, hariKerja = 22): OngkosKomuter {
  const pp = t.total * 2;
  const bulanan = pp * hariKerja;
  const jaklingkoPp = t.jaklingko ? t.jaklingko.total * 2 : undefined;
  const jaklingkoBulanan = jaklingkoPp !== undefined ? jaklingkoPp * hariKerja : undefined;
  const hematBulanan = jaklingkoBulanan !== undefined ? bulanan - jaklingkoBulanan : undefined;
  const bulananEfektif = jaklingkoBulanan ?? bulanan;

  // Cek kelayakan Paket Langganan Bulanan Pergub DKI 31/2026 (Intramoda Rp200rb / Antarmoda Rp400rb)
  let langganan: InfoLangganan | undefined;
  if (t.rincian.length > 0) {
    const hanyaIntramodaTj = t.rincian.every((x) => x.moda === "TransJakarta" || x.moda === "Mikrotrans");
    const hanyaAntarmodaDki = t.rincian.every(
      (x) => x.moda === "TransJakarta" || x.moda === "Mikrotrans" || x.moda === "MRT" || x.moda === "LRT Jakarta",
    );
    if (hanyaIntramodaTj && bulananEfektif > T.jaklingko.langgananIntramoda) {
      langganan = {
        nama: "Langganan Intramoda TJ",
        harga: T.jaklingko.langgananIntramoda,
        hemat: bulananEfektif - T.jaklingko.langgananIntramoda,
      };
    } else if (hanyaAntarmodaDki && bulananEfektif > T.jaklingko.langgananAntarmoda) {
      langganan = {
        nama: "Langganan Antarmoda DKI",
        harga: T.jaklingko.langgananAntarmoda,
        hemat: bulananEfektif - T.jaklingko.langgananAntarmoda,
      };
    }
  }

  return {
    hariKerja,
    pp,
    bulanan,
    ...(jaklingkoPp !== undefined ? { jaklingkoPp, jaklingkoBulanan, hematBulanan } : {}),
    ...(langganan ? { langganan } : {}),
  };
}

/** Ringkasan aturan tarif untuk ditampilkan (src/data/layanan.json → tarif.ringkasan). */
export const ATURAN_TARIF = T.ringkasan;
