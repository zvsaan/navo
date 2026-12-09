"use client";
// Halaman "Jadwal": status sekarang, daftar jalur 1 baris per jalur,
// perubahan GAPEKA 2026 yang bisa dibuka-tutup, dan tautan ke jadwal resmi per menit.
import { useState } from "react";
import { jaringan, jalurById } from "@/lib/jaringan";
import { JAM, tampilJam, waktuWib } from "@/lib/operasional";
import { FREKUENSI, GAPEKA, PERJALANAN_KRL, PERUBAHAN, ringkasan, statusJalur } from "@/lib/jadwal";
import { useKini } from "@/lib/kini";
import { SUMBER, type IdSumber } from "@/lib/sumber";
import Ikon from "../Ikon";
import BarisJalur from "../BarisJalur";
import FilterJenis, { cocokFilter, type Filter } from "../FilterJenis";

const RESMI: { id: IdSumber; nama: string }[] = [
  { id: "resmiKci", nama: "KRL" },
  { id: "resmiMrt", nama: "MRT" },
  { id: "resmiKai", nama: "LRT Jabodebek" },
  { id: "resmiLrtj", nama: "LRT Jakarta" },
];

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
  const [filter, setFilter] = useState<Filter>("semua");
  const daftar = jaringan.jalur.filter((j) => cocokFilter(filter, j.id));
  const r = kini ? ringkasan(kini) : null;
  const w = kini ? waktuWib(kini) : null;
  const k = PERJALANAN_KRL.kerja;

  return (
    <div className="isi jadwal">
      <header className="kepala-halaman">
        <h1>Jadwal</h1>
        {w && <span className="jadwal-jam">{String(w.jam).padStart(2, "0")}.{String(w.menit).padStart(2, "0")} WIB</span>}
      </header>

      <div className="jd-ringkas">
        <span className={`jd-ringkas-titik ${r && r.buka === 0 ? "jd-ringkas-titik--mati" : ""}`} />
        <span>
          <b>{r?.judul ?? "Memuat…"}</b>
          <small>{r?.keterangan ?? " "}</small>
        </span>
      </div>

      <section className="jadwal-blok">
        <FilterJenis nilai={filter} onUbah={setFilter} />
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
