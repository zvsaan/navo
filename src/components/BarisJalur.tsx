// Baris jalur sederhana (garis warna tipis + nama + keterangan) dipakai di Beranda, Semua Jalur, Tersimpan, Jadwal.
// Aturan warna aplikasi: warna jalur hanya sebagai penanda kecil (garis/titik), bukan latar.
import { jalurById, stasiunById } from "@/lib/jaringan";
import { namaPendek } from "@/lib/skema-tata";
import Ikon from "./Ikon";

/** Nama pendek: "KRL Bogor", "LRT Cibubur", "TJ Koridor 1", "Transjabodetabek S21", dst. */
export function namaTampil(id: string) {
  const j = jalurById(id)!;
  if (id === "ka-bandara") return "KA Bandara";
  if (j.jaringan === "KRL") return `KRL ${j.singkat}`;
  if (j.jaringan === "MRT") return "MRT Jakarta";
  if (j.jaringan === "LRTJ") return "LRT Jakarta";
  if (j.jaringan === "TJ") {
    if (j.jenisBus === "bodetabek") return j.nama.split(" ").slice(0, 3).join(" ");
    return /^tj-\d+$/.test(id) ? `TJ ${j.nama.split(" ").slice(0, 2).join(" ")}` : j.nama.split(" ").slice(0, 2).join(" ");
  }
  return `LRT ${j.singkat}`;
}

/** "Jakarta Kota – Bogor" (untuk lin melingkar: stasiun awal – stasiun tengah). */
export function ujungJalur(id: string) {
  const s = jalurById(id)!.layanan[0].stasiun;
  const akhir = s[0] === s.at(-1) ? s[Math.floor((s.length - 1) / 2)] : s.at(-1)!;
  return `${namaPendek(stasiunById(s[0])!.nama)} – ${namaPendek(stasiunById(akhir)!.nama)}`;
}

export default function BarisJalur({ id, keterangan, kanan, redup, onBuka }: {
  id: string; keterangan?: React.ReactNode; kanan?: React.ReactNode; redup?: boolean; onBuka: () => void;
}) {
  return (
    <button type="button" className={`jd-baris ${redup ? "jd-baris--tutup" : ""}`} onClick={onBuka}>
      <span className="jd-garis" style={{ background: jalurById(id)!.warna }} />
      <span className="jd-teks">
        <b>{namaTampil(id)}</b>
        <small>{keterangan ?? ujungJalur(id)}</small>
      </span>
      {kanan}
      <Ikon nama="maju" ukuran={16} className="jd-panah" />
    </button>
  );
}
