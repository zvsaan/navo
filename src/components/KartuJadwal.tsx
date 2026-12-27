"use client";
// Jam kereta untuk rute terpilih, dari jadwal resmi KAI Commuter (KRL & KA Bandara).
// Tampil sebagai deretan jam yang bisa digeser; jam yang dipilih mengisi timeline (lihat TimelineRute).
// Data jadwal (±170 KB) dimuat terpisah saat dibutuhkan, jadi halaman lain tidak ikut berat.
import { useEffect, useMemo, useRef, useState } from "react";
import type { Rute } from "@/lib/rute";
import type { JadwalRute, Opsi } from "@/lib/keberangkatan";
import { berjadwal } from "@/lib/berjadwal";
import { waktuWib } from "@/lib/operasional";

type Lib = typeof import("@/lib/keberangkatan");

export const jamMenit = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}.${String(((m % 60) + 60) % 60).padStart(2, "0")}`;
const lagi = (d: number) => (d <= 0 ? "Berangkat sekarang" : d < 60 ? `${d} mnt lagi` : `${Math.floor(d / 60)} j ${d % 60} m lagi`);

/** Jadwal rute (null kalau rute tidak memakai KRL/KA Bandara atau data belum dimuat).
 *  Kalau `waktuRencana` diisi, jadwal dihitung dari jam tersebut; kalau kosong, mengikuti waktu sekarang (diperbarui tiap 30 dtk). */
export function useJadwal(r: Rute | undefined, waktuRencana?: Date | null) {
  const ada = !!r?.langkah.some((l) => l.jenis === "naik" && berjadwal(l.jalur));
  const [lib, aturLib] = useState<Lib | null>(null);
  const [kini, aturKini] = useState(() => Date.now());
  useEffect(() => {
    if (ada && !lib) import("@/lib/keberangkatan").then(aturLib);
  }, [ada, lib]);
  useEffect(() => {
    if (waktuRencana) return;
    const t = setInterval(() => aturKini(Date.now()), 30_000);
    return () => clearInterval(t);
  }, [waktuRencana]);
  const acuanMs = waktuRencana ? waktuRencana.getTime() : kini;
  const j = useMemo(() => (lib && r && ada ? lib.jadwalRute(r, new Date(acuanMs)) : null), [lib, r, ada, acuanMs]);
  const w = waktuWib(new Date(acuanMs));
  return { ada, j, sekarang: w.jam * 60 + w.menit, terjadwal: !!waktuRencana };
}

/** Deretan jam berangkat. `pilih` = jam berangkat (menit) yang dipilih. */
export function PilihJam({ j, sekarang, pilih, onPilih, onSumber, terjadwal }: { j: JadwalRute; sekarang: number; pilih: Opsi | null; onPilih: (o: Opsi) => void; onSumber: () => void; terjadwal?: boolean }) {
  const deret = useRef<HTMLDivElement>(null);
  // jam yang dipilih tetap terlihat saat daftar bergeser (kereta yang sudah lewat hilang dari depan)
  useEffect(() => {
    deret.current?.querySelector<HTMLElement>("[aria-pressed='true']")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [pilih?.berangkat]);

  if (!j.opsi.length) {
    return (
      <section className="pilih-jam" aria-label="Jadwal kereta">
        <p className="pilih-jam-judul">Kereta dari {j.dari}</p>
        <p className="pilih-jam-info">
          {terjadwal ? "Tidak ada kereta di jam yang dipilih." : "Kereta terakhir hari ini sudah lewat."}{j.besok && <> Paling pagi besok <b>{jamMenit(j.besok.berangkat)}</b>.</>}
        </p>
      </section>
    );
  }
  return (
    <section className="pilih-jam" aria-label="Jadwal kereta">
      <div className="pilih-jam-kepala">
        <p className="pilih-jam-judul">Berangkat dari {j.dari}</p>
        <button type="button" className="pilih-jam-sumber" onClick={onSumber}>Jadwal resmi</button>
      </div>
      <div className="pilih-jam-deret" ref={deret} role="group" aria-label="Pilih jam berangkat">
        {j.opsi.map((o) => (
          <button key={`${o.berangkat}-${o.naik[0].ka}`} type="button" aria-pressed={o.berangkat === pilih?.berangkat} onClick={() => onPilih(o)}>
            {jamMenit(o.berangkat)}
          </button>
        ))}
      </div>
      {pilih && (
        <p className="pilih-jam-info">
          <b>{terjadwal ? `Berangkat ${jamMenit(pilih.berangkat)}` : lagi(pilih.berangkat - sekarang)}</b> · tiba {jamMenit(pilih.tiba)}{j.sebagian ? ` di ${j.sampai}` : ""}
        </p>
      )}
    </section>
  );
}
