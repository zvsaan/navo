// Alamat (URL) tiap halaman Navo, dan sebaliknya: alamat → tumpukan halaman.
// Aplikasi tetap satu halaman (peta tidak dimuat ulang); alamat cuma ditulis lewat history API
// supaya refresh, tautan, dan tombol kembali bekerja seperti aplikasi biasa.
import { stasiunById, jalurById, namaUnik } from "./jaringan";
import type { TitikLabel } from "./simpanan";
import { DAFTAR_KELOMPOK, LABEL_KELOMPOK, kelompok, type Kelompok } from "./jadwal";

export type Layar =
  | { j: "beranda" } | { j: "semua"; moda?: Kelompok } | { j: "jalur"; id: string } | { j: "stasiun"; id: string }
  | { j: "rute"; fokusKe?: boolean } | { j: "peta"; fokus: "rute" | "jaringan" } | { j: "tanya" } | { j: "simpan" }
  | { j: "sumber"; tab?: string } | { j: "jadwal"; id?: string } | { j: "cuaca" };

/** Keadaan di luar tumpukan yang ikut tertulis di alamat. */
export type Konteks = { asal: TitikLabel | null; tujuan: TitikLabel | null; jalurPeta: string | null };

export const BERANDA: Layar = { j: "beranda" };
const TAB_SUMBER = new Set(["tarif", "jam", "peta", "resmi", "legal"]);

// ----- titik rute di alamat: id stasiun, atau "@lat,lon,nama" untuk tempat -----
function kode(s: string) {
  return encodeURIComponent(s).replace(/%40/g, "@").replace(/%2C/g, ",").replace(/%20/g, "+");
}
export function tulisTitik(t: TitikLabel): string {
  if (t.jenis === "stasiun") return t.id;
  return `@${t.lat.toFixed(5)},${t.lon.toFixed(5)},${t.nama || t.label}`;
}
export function bacaTitik(s: string | null): TitikLabel | null {
  if (!s) return null;
  if (s.startsWith("@")) {
    const [lat, lon, ...nama] = s.slice(1).split(",");
    const la = Number(lat), lo = Number(lon);
    if (!Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180) return null;
    const n = nama.join(",").trim() || "Titik di peta";
    return { jenis: "tempat", nama: n, lat: la, lon: lo, label: n };
  }
  const st = stasiunById(s);
  return st ? { jenis: "stasiun", id: st.id, label: namaUnik(st) } : null;
}

function kueri(pasangan: [string, string | null][]) {
  const isi = pasangan.filter(([, v]) => v).map(([k, v]) => `${k}=${kode(v!)}`);
  return isi.length ? `?${isi.join("&")}` : "";
}
const kueriRute = (k: Konteks) => kueri([["dari", k.asal && tulisTitik(k.asal)], ["ke", k.tujuan && tulisTitik(k.tujuan)]]);

/** Alamat untuk halaman paling atas. */
export function keAlamat(l: Layar, k: Konteks): string {
  switch (l.j) {
    case "beranda": return "/";
    case "semua": return l.moda ? `/jalur?moda=${l.moda}` : "/jalur";
    case "jalur": return `/jalur/${l.id}`;
    case "stasiun": return `/stasiun/${l.id}`;
    case "rute": return `/rute${kueriRute(k)}`;
    case "peta": return l.fokus === "rute" ? `/peta${kueriRute(k)}` : `/peta${kueri([["jalur", k.jalurPeta]])}`;
    case "tanya": return "/tanya";
    case "simpan": return "/tersimpan";
    case "sumber": return l.tab ? `/sumber/${l.tab}` : "/sumber";
    case "jadwal": return l.id ? `/jadwal/${l.id}` : "/jadwal";
    case "cuaca": return "/cuaca";
  }
}

export type HasilAlamat = {
  /** Tumpukan lengkap dari Beranda, termasuk halaman induk, supaya tombol kembali tidak keluar aplikasi. */
  tumpuk: Layar[];
  asal: TitikLabel | null;
  tujuan: TitikLabel | null;
  jalurPeta: string | null;
  /** false bila alamat tidak dikenali / id tidak ada (tampil Beranda atau halaman induk). */
  kenal: boolean;
};

/** Alamat → tumpukan halaman. Id yang tidak ada jatuh ke halaman induknya. */
export function dariAlamat(path: string, search = ""): HasilAlamat {
  const q = new URLSearchParams(search);
  const asal = bacaTitik(q.get("dari")), tujuan = bacaTitik(q.get("ke"));
  const jp = q.get("jalur");
  const jalurPeta = jp && jalurById(jp) ? jp : null;
  const m = q.get("moda") as Kelompok | null;
  const moda = m && DAFTAR_KELOMPOK.includes(m) ? m : undefined;
  const [a, b, ...lebih] = path.split("/").filter(Boolean).map((s) => { try { return decodeURIComponent(s); } catch { return s; } });
  const hasil = (tumpuk: Layar[], kenal = true): HasilAlamat => ({ tumpuk: [BERANDA, ...tumpuk], asal, tujuan, jalurPeta, kenal: kenal && lebih.length === 0 });

  switch (a) {
    case undefined: return hasil([]);
    case "jalur":
      if (!b) return hasil([{ j: "semua", moda }], !m || !!moda);
      return jalurById(b) ? hasil([{ j: "semua", moda: kelompok(b) }, { j: "jalur", id: b }]) : hasil([{ j: "semua" }], false);
    case "stasiun":
      return b && stasiunById(b) ? hasil([{ j: "stasiun", id: b }]) : hasil([], false);
    case "rute":
      return hasil([{ j: "rute", fokusKe: !tujuan }], !b);
    case "peta":
      if (asal && tujuan) return hasil([{ j: "rute" }, { j: "peta", fokus: "rute" }], !b);
      return hasil([{ j: "peta", fokus: "jaringan" }], !b && (!jp || !!jalurPeta));
    case "tanya": return hasil([{ j: "tanya" }], !b);
    case "tersimpan": return hasil([{ j: "simpan" }], !b);
    case "sumber":
      if (!b) return hasil([{ j: "sumber" }]);
      return TAB_SUMBER.has(b) ? hasil([{ j: "sumber", tab: b }]) : hasil([{ j: "sumber" }], false);
    case "jadwal":
      if (!b) return hasil([{ j: "jadwal" }]);
      return stasiunById(b) ? hasil([{ j: "jadwal" }, { j: "jadwal", id: b }]) : hasil([{ j: "jadwal" }], false);
    case "cuaca": return hasil([{ j: "cuaca" }], !b);
    default: return hasil([], false);
  }
}

/** Segmen pertama alamat yang dikenal (dipakai server untuk menolak alamat ngawur dengan 404). */
export const AWALAN = new Set(["jalur", "stasiun", "rute", "peta", "tanya", "tersimpan", "sumber", "jadwal", "cuaca"]);

/** Judul tab browser / riwayat. */
export function judulLayar(l: Layar, k: Konteks): string {
  const navo = (s: string) => `${s} · Navo`;
  switch (l.j) {
    case "beranda": return "Navo: Rute KRL, MRT, LRT & TransJakarta";
    case "semua": return navo(l.moda ? `Jalur ${LABEL_KELOMPOK[l.moda]}` : "Semua jalur");
    case "jalur": return navo(jalurById(l.id)?.nama ?? "Jalur");
    case "stasiun": { const s = stasiunById(l.id); return navo(s ? namaUnik(s) : "Stasiun"); }
    case "rute":
    case "peta":
      if (l.j === "peta" && l.fokus === "jaringan") return navo("Peta");
      return navo(k.asal && k.tujuan ? `${k.asal.label} → ${k.tujuan.label}` : "Cari rute");
    case "tanya": return navo("Tanya rute");
    case "simpan": return navo("Tersimpan");
    case "sumber": return navo("Sumber data");
    case "jadwal": { const s = l.id ? stasiunById(l.id) : null; return navo(s ? `Jadwal ${namaUnik(s)}` : "Jadwal"); }
    case "cuaca": return navo("Cuaca & banjir");
  }
}
