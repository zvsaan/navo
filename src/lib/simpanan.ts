"use client";
// Simpanan kecil di localStorage (favorit, riwayat) yang tersinkron antar-komponen & tab.
import { useCallback, useSyncExternalStore } from "react";
import { PREF_AWAL, type PrefRute, type Titik } from "./rute";

export type TitikLabel = Titik & { label: string; sub?: string };
export type RuteTersimpan = { asal: TitikLabel; tujuan: TitikLabel; kapan: number };

const PERISTIWA = "rute:simpanan";
const cacheBaca = new Map<string, { mentah: string | null; nilai: unknown }>();

function baca<T>(kunci: string, awal: T): T {
  const mentah = typeof localStorage === "undefined" ? null : localStorage.getItem(kunci);
  const ada = cacheBaca.get(kunci);
  if (ada && ada.mentah === mentah) return ada.nilai as T;
  let nilai: T = awal;
  try { if (mentah) nilai = JSON.parse(mentah) as T; } catch { /* rusak: pakai awal */ }
  cacheBaca.set(kunci, { mentah, nilai });
  return nilai;
}

function langganan(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(PERISTIWA, cb);
  return () => { window.removeEventListener("storage", cb); window.removeEventListener(PERISTIWA, cb); };
}

export function useSimpanan<T>(kunci: string, awal: T): [T, (ubah: (lama: T) => T) => void] {
  const nilai = useSyncExternalStore(langganan, () => baca(kunci, awal), () => awal);
  const atur = useCallback((ubah: (lama: T) => T) => {
    const baru = ubah(baca(kunci, awal));
    localStorage.setItem(kunci, JSON.stringify(baru));
    window.dispatchEvent(new Event(PERISTIWA));
  }, [kunci, awal]);
  return [nilai, atur];
}

const KOSONG_ID: string[] = [];
const KOSONG_RUTE: RuteTersimpan[] = [];
export const useFavorit = () => useSimpanan<string[]>("rute:favorit", KOSONG_ID);
export const useJalurFavorit = () => useSimpanan<string[]>("rute:jalur-favorit", KOSONG_ID);
export const useRuteFavorit = () => useSimpanan<RuteTersimpan[]>("rute:rute-favorit", KOSONG_RUTE);
export const useRiwayat = () => useSimpanan<RuteTersimpan[]>("rute:riwayat", KOSONG_RUTE);
/** Preferensi halaman rute (cara ke stasiun & moda). Rapikan dulu dengan rapikanPref sebelum dipakai. */
export const usePrefRute = () => useSimpanan<PrefRute>("rute:preferensi", PREF_AWAL);

export const samaTitik = (a: Titik, b: Titik) =>
  a.jenis === "stasiun" && b.jenis === "stasiun" ? a.id === b.id
  : a.jenis === "tempat" && b.jenis === "tempat" ? Math.abs(a.lon - b.lon) < 1e-4 && Math.abs(a.lat - b.lat) < 1e-4
  : false;
