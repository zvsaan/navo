// Data cuaca di klien: satu penyimpanan bersama untuk Beranda, halaman Cuaca, dan Rute.
// Diambil saat pertama dipakai, lalu tiap 10 menit / saat aplikasi dibuka lagi (paling sering 5 menit sekali).
import { useSyncExternalStore } from "react";
import type { DataCuaca } from "./cuaca";

export type KeadaanCuaca = { data: DataCuaca | null; galat: boolean };

const AWAL: KeadaanCuaca = { data: null, galat: false };
let keadaan = AWAL;
let terakhir = 0;
let jalan = false;
const pendengar = new Set<() => void>();

function ubah(k: KeadaanCuaca) { keadaan = k; pendengar.forEach((f) => f()); }

async function muat() {
  if (jalan || Date.now() - terakhir < 5 * 60_000) return;
  jalan = true;
  terakhir = Date.now();
  try {
    const r = await fetch("/api/cuaca");
    const j = (await r.json()) as DataCuaca;
    if (r.ok) ubah({ data: j, galat: false });
    else ubah({ data: keadaan.data, galat: !keadaan.data });
  } catch {
    terakhir = Date.now() - 4 * 60_000; // jaringan putus: coba lagi semenit lagi
    if (!keadaan.data) ubah({ data: null, galat: true });
  } finally {
    jalan = false;
  }
}

function langganan(f: () => void) {
  pendengar.add(f);
  void muat();
  const t = setInterval(muat, 10 * 60_000);
  const lihat = () => { if (document.visibilityState === "visible") void muat(); };
  document.addEventListener("visibilitychange", lihat);
  return () => { pendengar.delete(f); clearInterval(t); document.removeEventListener("visibilitychange", lihat); };
}

export function useCuaca(): KeadaanCuaca {
  return useSyncExternalStore(langganan, () => keadaan, () => AWAL);
}
