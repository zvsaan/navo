"use client";
// Halaman "Jadwal" (versi ringkas): status sekarang, daftar jalur 1 baris per jalur,
// perubahan GAPEKA 2026 yang bisa dibuka-tutup, dan tautan ke jadwal resmi per menit.
import { useMemo, useState, useSyncExternalStore } from "react";
import { jaringan, jalurById } from "@/lib/jaringan";
import { JAM, tampilJam, waktuWib } from "@/lib/operasional";
import { FREKUENSI, GAPEKA, PERJALANAN_KRL, PERUBAHAN, kelompok, statusJalur, jamSibuk, type Kelompok } from "@/lib/jadwal";
import { SUMBER, type IdSumber } from "@/lib/sumber";
import Ikon from "../Ikon";
import BarisJalur from "../BarisJalur";

const FILTER: { id: "semua" | Kelompok; label: string }[] = [
  { id: "semua", label: "Semua" },
  { id: "krl", label: "KRL" },
  { id: "mrt", label: "MRT" },
  { id: "lrt", label: "LRT" },
  { id: "bandara", label: "Bandara" },
];

const RESMI: { id: IdSumber; nama: string }[] = [
  { id: "resmiKci", nama: "KRL" },
  { id: "resmiMrt", nama: "MRT" },
  { id: "resmiKai", nama: "LRT Jabodebek" },
  { id: "resmiLrtj", nama: "LRT Jakarta" },
];

/** Waktu sekarang dibulatkan ke menit (null saat render server supaya tidak beda dengan klien). */
const langganJam = (ubah: () => void) => { const t = setInterval(ubah, 15_000); return () => clearInterval(t); };
const menitKini = () => Math.floor(Date.now() / 60_000);
function useKini() {
  const menit = useSyncExternalStore(langganJam, menitKini, () => null);
  return useMemo(() => (menit === null ? null : new Date(menit * 60_000)), [menit]);
}

function suasana(kini: Date) {
  const w = waktuWib(kini);
  if (w.hari === 0 || w.hari === 6) return "Akhir pekan";
  if (!jamSibuk("krl-bogor", kini)) return "Di luar jam sibuk";
  return w.jam < 12 ? "Jam sibuk pagi" : "Jam sibuk sore";
}

function BarisStatus({ id, kini, onBuka }: { id: string; kini: Date | null; onBuka: () => void }) {
  const f = FREKUENSI[id];
  const s = kini ? statusJalur(id, kini) : null;
  const tutup = !!s && !s.buka;
  return (
    <li>
      <BarisJalur id={id} onBuka={onBuka} redup={tutup}
        keterangan={tutup ? s.keterangan : <>Tiap {f.perkiraan ? "±" : ""}{s?.tiap ?? f.biasa} mnt · sampai {tampilJam(JAM[id].selesai)}</>}
        kanan={s && <span className={`jd-status ${tutup ? "jd-status--tutup" : ""}`}>{tutup ? "Tutup" : "Buka"}</span>} />
    </li>
  );
}

export default function Jadwal({ onJalur, onSumber }: { onJalur: (id: string) => void; onSumber: () => void }) {
  const kini = useKini();
  const [filter, setFilter] = useState<(typeof FILTER)[number]["id"]>("semua");
  const daftar = jaringan.jalur.filter((j) => filter === "semua" || kelompok(j.id) === filter);
  const buka = kini ? jaringan.jalur.filter((j) => statusJalur(j.id, kini).buka).length : null;
  const w = kini ? waktuWib(kini) : null;
  const k = PERJALANAN_KRL.kerja;

  return (
    <div className="isi jadwal">
      <header className="kepala-halaman">
        <h1>Jadwal</h1>
        {w && <span className="jadwal-jam">{String(w.jam).padStart(2, "0")}.{String(w.menit).padStart(2, "0")} WIB</span>}
      </header>

      <div className="jd-ringkas">
        <span className="jd-ringkas-titik" />
        <span>
          <b>{buka === null ? "Memuat…" : `${buka} dari ${jaringan.jalur.length} jalur beroperasi`}</b>
          <small>{kini ? suasana(kini) : " "}</small>
        </span>
      </div>

      <section className="jadwal-blok">
        <div className="tab-pil tab-pil--5" role="tablist" aria-label="Jenis kereta">
          {FILTER.map((x) => (
            <button key={x.id} type="button" role="tab" aria-selected={filter === x.id} className={filter === x.id ? "aktif" : ""} onClick={() => setFilter(x.id)}>{x.label}</button>
          ))}
        </div>
        <ul className="jd-daftar" key={filter}>
          {daftar.map((j) => <BarisStatus key={j.id} id={j.id} kini={kini} onBuka={() => onJalur(j.id)} />)}
        </ul>
        <p className="jadwal-catatan">Angka dengan ± adalah perkiraan, belum ada angka resminya.</p>
      </section>

      <details className="jd-baru">
        <summary>
          <span className="jd-baru-ikon"><Ikon nama="bintang" ukuran={18} /></span>
          <span><b>Yang baru di {GAPEKA.nama}</b><small>Berlaku {GAPEKA.berlaku} · {PERUBAHAN.length + 1} perubahan</small></span>
          <Ikon nama="bawah" ukuran={18} className="jd-baru-panah" />
        </summary>
        <ul>
          <li><b>{k.baru.toLocaleString("id-ID")}</b><span>perjalanan KRL per hari kerja (sebelumnya {k.lama.toLocaleString("id-ID")})</span></li>
          {PERUBAHAN.map((p) => (
            <li key={p.judul}>
              <b style={{ color: jalurById(p.jalur)!.warna }}>{p.angka}</b>
              <span><em>{p.judul}.</em> {p.teks}</span>
            </li>
          ))}
        </ul>
        <button type="button" className="tautan-sumber" onClick={onSumber}><Ikon nama="buku" ukuran={15} /> Lihat sumbernya</button>
      </details>

      <div className="jd-resmi">
        <small>Jadwal per menit ada di situs resmi:</small>
        <div>
          {RESMI.map((r) => (
            <a key={r.id} href={SUMBER[r.id].url} target="_blank" rel="noopener noreferrer">{r.nama} <Ikon nama="luar" ukuran={12} /></a>
          ))}
        </div>
      </div>
    </div>
  );
}
