"use client";
// Preferensi di halaman rute: cara ke stasiun (otomatis / jalan kaki / motor sendiri) dan moda yang mau dinaiki.
// Disimpan di HP (localStorage) supaya tidak perlu diatur ulang tiap cari rute.
import type { Akses, PrefRute } from "@/lib/rute";
import { DAFTAR_KELOMPOK, LABEL_KELOMPOK, type Kelompok } from "@/lib/jadwal";
import Ikon from "./Ikon";

const AKSES: { id: Akses; label: string; ikon: "sekitar" | "jalan" | "motor" }[] = [
  { id: "otomatis", label: "Otomatis", ikon: "sekitar" },
  { id: "jalan", label: "Jalan kaki", ikon: "jalan" },
  { id: "motor", label: "Motor", ikon: "motor" },
];
// KA Bandara diatur otomatis (hanya dipakai kalau memang ke/dari bandara)
const MODA = DAFTAR_KELOMPOK.filter((k): k is Exclude<Kelompok, "bandara"> => k !== "bandara");

export default function PreferensiRute({ nilai, onUbah }: { nilai: PrefRute; onUbah: (p: PrefRute) => void }) {
  const aktif = MODA.filter((k) => !nilai.hindari.includes(k));
  const ganti = (k: Kelompok) => {
    const mati = nilai.hindari.includes(k);
    if (!mati && aktif.length === 1) return; // minimal satu moda tetap dinaiki
    onUbah({ ...nilai, hindari: mati ? nilai.hindari.filter((x) => x !== k) : [...nilai.hindari, k] });
  };
  return (
    <div className="pref-rute">
      <div className="pref-baris" role="radiogroup" aria-label="Cara ke stasiun">
        <span className="pref-judul">Ke stasiun</span>
        {AKSES.map((a) => (
          <button key={a.id} type="button" role="radio" aria-checked={nilai.akses === a.id} aria-label={a.id === "motor" ? "Motor sendiri" : undefined} onClick={() => onUbah({ ...nilai, akses: a.id })}>
            <Ikon nama={a.ikon} ukuran={14} />{a.label}
          </button>
        ))}
      </div>
      <div className="pref-baris" role="group" aria-label="Moda yang dinaiki">
        <span className="pref-judul">Naik</span>
        {MODA.map((k) => {
          const nyala = !nilai.hindari.includes(k);
          return (
            <button key={k} type="button" aria-pressed={nyala} disabled={nyala && aktif.length === 1} onClick={() => ganti(k)}>
              {LABEL_KELOMPOK[k]}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Nilai tersimpan bisa rusak/kedaluwarsa: rapikan supaya mesin rute selalu dapat bentuk yang benar. */
export function rapikanPref(p: unknown): PrefRute {
  const x = (p ?? {}) as Partial<PrefRute>;
  const akses = AKSES.some((a) => a.id === x.akses) ? x.akses! : "otomatis";
  const hindari = Array.isArray(x.hindari) ? x.hindari.filter((k): k is Kelompok => (MODA as Kelompok[]).includes(k)) : [];
  return { akses, hindari: hindari.length >= MODA.length ? [] : hindari };
}
