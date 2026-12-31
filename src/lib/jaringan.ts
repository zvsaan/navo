// Tipe & akses data jaringan rel (dibuat oleh scripts/bangun-data.mjs dari OpenStreetMap).
import data from "@/data/jaringan.json";

export type Koordinat = [number, number]; // [lon, lat]
export type NamaJaringan = "KRL" | "MRT" | "LRTJ" | "LRTJBD" | "TJ";
export type JenisBus = "brt" | "nonbrt" | "royaltrans" | "mikrotrans" | "bodetabek";

export type Stasiun = { id: string; nama: string; jaringan: NamaJaringan; lon: number; lat: number; jalur: string[]; kode?: string };
export type Layanan = { id: string; nama: string; stasiun: string[]; segmen: Koordinat[][]; meter: number[] };
export type Jalur = {
  id: string; nama: string; singkat: string; jaringan: NamaJaringan; warna: string;
  kmj: number; henti: number; tunggu: number; relasi: number[]; urutan: string[]; layanan: Layanan[];
  /** bus: tiap arah punya relasi sendiri, jadi hanya bisa dinaiki searah urutan layanan */
  searah?: boolean;
  /** Royaltrans: bus premium, tarif sendiri */
  premium?: boolean;
  /** Jenis layanan bus TransJakarta: BRT (koridor), Non-BRT (Metrotrans/Transjabodetabek), Royaltrans, atau Mikrotrans. */
  jenisBus?: JenisBus;
  /** Rute Transjabodetabek lintas Bodetabek (tarif Rp10.000/3 jam sesuai Pergub DKI 31/2026). */
  transjabodetabek?: boolean;
  /** ID rute dari GTFS Statis Resmi PT Transportasi Jakarta (CC BY 4.0). */
  sumberGtfs?: string;
};
export type Transit = { a: string; b: string; menit: number; catatan: string };
export type Jaringan = { dibuat: string; sumber: string; stasiun: Stasiun[]; jalur: Jalur[]; transit: Transit[] };

export const jaringan = data as unknown as Jaringan;

export const LABEL_JARINGAN: Record<NamaJaringan, string> = {
  KRL: "KRL",
  MRT: "MRT Jakarta",
  LRTJ: "LRT Jakarta",
  LRTJBD: "LRT Jabodebek",
  TJ: "TransJakarta",
};

/** Penjelasan singkat tiap jenis bus TransJakarta supaya pengguna tidak tertukar BRT / Non-BRT / Mikrotrans. */
export const INFO_JENIS_BUS: Record<JenisBus, { singkat: string; label: string; caraTap: string }> = {
  brt: { singkat: "BRT", label: "BRT · Jalur khusus", caraTap: "Tap di gate halte · Rp5.000/3 jam bebas pindah TJ & Mikrotrans" },
  nonbrt: { singkat: "Non-BRT", label: "Non-BRT · Jalan biasa", caraTap: "Naik dari trotoar · tap di bus · bebas pindah TJ 3 jam" },
  royaltrans: { singkat: "Premium", label: "Royaltrans · Premium", caraTap: "Bus premium duduk semua · Rp20.000 (di luar integrasi)" },
  mikrotrans: { singkat: "Mikrotrans", label: "Mikrotrans · Rp2.000", caraTap: "Angkot AC · Rp2.000/3 jam · lanjut TJ tambah Rp3.000 (maks Rp5.000)" },
  bodetabek: { singkat: "Bus Kota", label: "Bus Kota Penyangga", caraTap: "Naik dari halte/plang kota · bayar kartu uang elektronik / QRIS" },
};

/** Ambil jenis bus untuk jalur TJ/Bus (fallback aman kalau data lama belum punya field jenisBus). */
export function jenisBus(j: Pick<Jalur, "id" | "jaringan" | "premium" | "jenisBus">): JenisBus | null {
  if (j.jaringan !== "TJ") return null;
  if (j.jenisBus) return j.jenisBus;
  if (j.id.startsWith("jak-")) return "mikrotrans";
  if (/^(tayo|depok|bekasi|bogor)-/.test(j.id)) return "bodetabek";
  if (j.premium) return "royaltrans";
  return /^tj-\d+$/.test(j.id) ? "brt" : "nonbrt";
}

const petaStasiun = new Map(jaringan.stasiun.map((s) => [s.id, s]));
const petaJalur = new Map(jaringan.jalur.map((j) => [j.id, j]));
export const stasiunById = (id: string) => petaStasiun.get(id);
/** Halte TransJakarta (bukan stasiun kereta). */
export const halte = (s: Pick<Stasiun, "jaringan">) => s.jaringan === "TJ";
export const jalurBus = (j: Pick<Jalur, "jaringan">) => j.jaringan === "TJ";
/** "Stasiun Manggarai" / "Halte Bundaran HI". */
export const sebutan = (s: Pick<Stasiun, "jaringan" | "nama">) => `${halte(s) ? "Halte" : "Stasiun"} ${s.nama}`;
/** Penanda singkat jaringan untuk membedakan nama kembar ("Cawang KRL" vs "Cawang LRT"). */
const PENANDA: Record<NamaJaringan, string> = { KRL: "KRL", MRT: "MRT", LRTJ: "LRT", LRTJBD: "LRT", TJ: "TJ" };
const kunciNama = (n: string) => n.toLowerCase().trim();
const jumlahNama = new Map<string, Set<NamaJaringan>>();
for (const s of jaringan.stasiun) jumlahNama.set(kunciNama(s.nama), (jumlahNama.get(kunciNama(s.nama)) ?? new Set()).add(s.jaringan));
/**
 * Nama yang tidak ambigu untuk label pilihan: stasiun yang namanya kembar dengan stasiun moda lain diberi penanda
 * ("Cawang KRL" / "Cawang LRT"); halte yang namanya sama dengan stasiun ditulis "Halte Juanda".
 */
export function namaUnik(s: Pick<Stasiun, "nama" | "jaringan">) {
  const lain = jumlahNama.get(kunciNama(s.nama));
  if (!lain || lain.size < 2) return s.nama;
  if (halte(s)) return `Halte ${s.nama}`;
  const relKembar = [...lain].filter((j) => j !== "TJ").length > 1;
  return relKembar ? `${s.nama} ${PENANDA[s.jaringan]}` : s.nama;
}

/** Hanya kereta (untuk peta skema, ringkasan jam operasi kereta, dll.). */
export const jalurRel = jaringan.jalur.filter((j) => !jalurBus(j));
export const stasiunRel = jaringan.stasiun.filter((s) => !halte(s));
export const jalurById = (id: string) => petaJalur.get(id);

const R = 6371000;
const rad = (d: number) => (d * Math.PI) / 180;
/** Jarak garis lurus (meter). */
export function jarak(a: { lon: number; lat: number }, b: { lon: number; lat: number }) {
  const x = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

/** Menit jalan kaki: jarak lurus × 1,3 (belokan jalan), 75 m/menit (±4,5 km/jam). */
export const menitJalan = (meter: number) => Math.max(1, Math.round((meter * 1.3) / 75));

export const normal = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();

const ALIAS: Record<string, string[]> = {
  "mrt-dukuh-atas-bni": ["dukuh atas"],
  "lrtjbd-dukuh-atas-bank-syariah-indonesia": ["dukuh atas", "dukuh atas bsi"],
  "krl-bni-city": ["dukuh atas", "bni city", "sudirman baru"],
  "krl-jakarta-kota": ["kota", "beos"],
  "krl-bandara-soekarno-hatta": ["bandara", "soetta", "cengkareng", "airport", "soekarno hatta"],
  "lrtjbd-jatimulya": ["bekasi timur lrt"],
  "krl-tanjung-priuk": ["priok", "tanjung priok"],
  "mrt-bundaran-hi-bank-jakarta": ["bundaran hi", "bhi", "thamrin"],
  "mrt-lebak-bulus-bank-syariah-indonesia": ["lebak bulus", "lebakbulus"],
  "lrtj-boulevard-utara-summarecon-mall": ["mall kelapa gading", "mkg", "summarecon kelapa gading"],
  "lrtj-velodrome": ["rawamangun lrt"],
};

/** Cari stasiun dari teks bebas. */
export function cariStasiun(teks: string, batas = 8): Stasiun[] {
  return nilaiStasiun(teks, batas).map((h) => h.s);
}

/**
 * Stasiun yang yakin dimaksud (cocok persis/awalan/semua kata), atau null kalau ragu.
 * Ragu juga kalau ada stasiun kereta lain bernama sama dengan skor setara (mis. "Cawang": KRL atau LRT?),
 * kecuali keduanya satu simpul transit (mis. "Manggarai").
 */
export function stasiunYakin(teks: string): Stasiun | null {
  const [h, h2] = nilaiStasiun(teks, 2);
  if (!h || h.skor < 50) return null;
  // nama sama tapi satu simpul transit (Manggarai KRL ↔ LRT Jakarta): tidak ambigu, ambil yang teratas
  const sesimpul = (x: string, y: string) => jaringan.transit.some((tr) => (tr.a === x && tr.b === y) || (tr.a === y && tr.b === x));
  if (h2 && !halte(h2.s) && kunciNama(h2.s.nama) === kunciNama(h.s.nama) && h.skor - h2.skor <= 2 && !sesimpul(h.s.id, h2.s.id)) return null;
  return h.s;
}

/** Skor: cocok persis 100 > awalan 80 > bagian 60 > semua kata 50 > sebagian kata (≤40). */
export function nilaiStasiun(teks: string, batas = 8): { s: Stasiun; skor: number }[] {
  // penanda jenis boleh di depan/belakang & bertumpuk: "Stasiun KRL Jurang Mangu", "Jurangmangu KRL"
  const t = normal(teks);
  const depan = t.match(/^((stasiun|st|halte|mrt|krl|lrt|tj)\s+)+/)?.[0] ?? "";
  const q = t.slice(depan.length).replace(/(\s+(stasiun|halte|mrt|krl|lrt|tj))+$/, "") || t;
  const rapat = q.replace(/ /g, ""); // "jurang mangu" = "jurangmangu"
  // nama sama di halte & stasiun: stasiun didahulukan, kecuali yang dicari memang halte
  const mauHalte = /\b(halte|tj)\b/.test(depan);
  if (!q) return [];
  const kataQ = q.split(" ");
  const hasil: { s: Stasiun; skor: number }[] = [];
  for (const s of jaringan.stasiun) {
    const nama = normal(s.nama);
    const semua = [nama, ...(ALIAS[s.id] ?? [])];
    let skor = 0;
    for (const n of semua) {
      const nRapat = n.replace(/ /g, "");
      if (n === q) skor = Math.max(skor, 100);
      else if (nRapat === rapat) skor = Math.max(skor, 98);
      else if (rapat.length >= 4 && nRapat.startsWith(rapat)) skor = Math.max(skor, 78);
      else if (n.startsWith(q)) skor = Math.max(skor, 80);
      else if (n.includes(q)) skor = Math.max(skor, 60);
      else {
        const kataN = n.split(" ");
        const cocok = kataQ.filter((k) => kataN.some((w) => w.startsWith(k)));
        if (cocok.length === kataQ.length) skor = Math.max(skor, 50);
        else if (cocok.length / kataQ.length >= 0.5) {
          // bobot = panjang huruf yang cocok, supaya kata khas ("summarecon") menang atas kata umum
          const huruf = cocok.join("").length / kataQ.join("").length;
          skor = Math.max(skor, 40 * huruf);
        }
      }
    }
    // jenis yang tidak diminta turun 25 poin: "Blok M" → MRT Blok M BCA dulu, "halte Blok M" → halte
    if (skor > 0) hasil.push({ s, skor: skor + (s.jalur.length > 1 ? 1 : 0) - (halte(s) !== mauHalte ? 25 : 0) });
  }
  return hasil.sort((a, b) => b.skor - a.skor || a.s.nama.length - b.s.nama.length).slice(0, batas);
}

/** Stasiun kereta terdekat dari sebuah titik, urut dari yang paling dekat. */
export function stasiunTerdekat(titik: { lon: number; lat: number }, batas = 4, maksMeter = 3000) {
  const semua = stasiunRel.map((s) => ({ s, meter: jarak(titik, s) })).sort((a, b) => a.meter - b.meter);
  const dekat = semua.filter((x) => x.meter <= maksMeter).slice(0, batas);
  return dekat.length ? dekat : semua.slice(0, 2);
}
