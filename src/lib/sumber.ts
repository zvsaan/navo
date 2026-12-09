// Daftar sumber data (src/data/sumber.json) yang ditampilkan di halaman "Sumber data".
// Kalau angka di src/data/layanan.json diubah, tambahkan juga sumbernya di sumber.json.
import { z } from "zod";
import data from "@/data/sumber.json";
import { jaringan } from "./jaringan";
import { LAYANAN, type IdSumber } from "./layanan";

export type { IdSumber };
export type Sumber = { judul: string; penerbit: string; url: string; tanggal?: string };

export const SUMBER: Record<IdSumber, Sumber> = data.sumber;
export const DIPERIKSA = LAYANAN.diperiksa;

const idSumber = z.enum(Object.keys(SUMBER) as [IdSumber, ...IdSumber[]]);
export const GRUP_SUMBER = z.array(z.object({ id: z.string(), judul: z.string(), keterangan: z.string(), sumber: z.array(idSumber) })).parse(data.grup);

/** Relasi OpenStreetMap tiap jalur (bentuk rel + urutan stasiun). */
export const relasiOsm = () =>
  jaringan.jalur.flatMap((j) => j.relasi.map((r, i) => ({
    judul: j.relasi.length > 1 ? `${j.nama} (bagian ${i + 1})` : j.nama,
    penerbit: `OpenStreetMap relation ${r}`,
    url: `https://www.openstreetmap.org/relation/${r}`,
  })));
