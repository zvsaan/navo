"use client";
// Filter jenis kereta. Pilihannya diambil dari data, jadi moda baru (mis. TransJakarta)
// cukup ditambah di data tanpa membuat chip berdesakan.
import { jaringan } from "@/lib/jaringan";
import { DAFTAR_KELOMPOK, LABEL_KELOMPOK, kelompok, type Kelompok } from "@/lib/jadwal";
import ChipPilihan, { type Pilihan } from "./ChipPilihan";

export type Filter = "semua" | Kelompok;

export const cocokFilter = (filter: Filter, jalurId: string) => filter === "semua" || kelompok(jalurId) === filter;

const PILIHAN: Pilihan<Filter>[] = [
  { id: "semua", label: "Semua", jumlah: jaringan.jalur.length },
  ...DAFTAR_KELOMPOK.map((k) => ({ id: k, label: LABEL_KELOMPOK[k], jumlah: jaringan.jalur.filter((j) => kelompok(j.id) === k).length })),
];

export default function FilterJenis({ nilai, onUbah }: { nilai: Filter; onUbah: (f: Filter) => void }) {
  return <ChipPilihan pilihan={PILIHAN} nilai={nilai} onUbah={onUbah} label="Jenis kereta" />;
}
