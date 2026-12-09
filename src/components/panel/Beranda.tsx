"use client";
// Beranda: sapaan, cari rute, rute terakhir, daftar jalur (dengan filter), stasiun transit, pintasan.
import { useState } from "react";
import { jaringan, jalurById, stasiunById } from "@/lib/jaringan";
import { kelompok, type Kelompok } from "@/lib/jadwal";
import { useRiwayat, type TitikLabel } from "@/lib/simpanan";
import { namaPendek } from "@/lib/skema-tata";
import BarisJalur from "../BarisJalur";
import Ikon from "../Ikon";

const FILTER: { id: "semua" | Kelompok; label: string }[] = [
  { id: "semua", label: "Semua" },
  { id: "krl", label: "KRL" },
  { id: "mrt", label: "MRT" },
  { id: "lrt", label: "LRT" },
  { id: "bandara", label: "Bandara" },
];

const TRANSIT_UTAMA = ["krl-manggarai", "mrt-dukuh-atas-bni", "krl-tanah-abang", "krl-jatinegara", "krl-duri", "krl-jakarta-kota", "lrtjbd-cawang", "krl-kampung-bandan"];

/** Semua jalur di simpul transit: jalur stasiun itu + jalur stasiun lain yang tersambung jalan kaki (mis. Dukuh Atas MRT ↔ BNI City ↔ LRT). */
export function jalurSimpul(id: string) {
  const tetangga = jaringan.transit.flatMap((t) => (t.a === id ? [t.b] : t.b === id ? [t.a] : []));
  return [...new Set([id, ...tetangga].flatMap((x) => stasiunById(x)?.jalur ?? []))];
}

function sapaan() {
  const jam = new Date().getHours();
  return jam < 11 ? "Selamat pagi" : jam < 15 ? "Selamat siang" : jam < 18 ? "Selamat sore" : "Selamat malam";
}

export default function Beranda(props: {
  onCari: () => void;
  onRute: (asal: TitikLabel | null, tujuan: TitikLabel) => void;
  onJalur: (id: string) => void;
  onStasiun: (id: string) => void;
  onTanya: () => void;
  onPetaRute: () => void;
  onTerdekat: () => void;
  onSumber: () => void;
}) {
  const [filter, setFilter] = useState<(typeof FILTER)[number]["id"]>("semua");
  const [riwayat] = useRiwayat();
  const daftar = jaringan.jalur.filter((j) => filter === "semua" || kelompok(j.id) === filter);

  return (
    <div className="isi isi--beranda">
      <header className="b-kepala">
        <div className="b-sapa">
          <small suppressHydrationWarning>{sapaan()}</small>
          <b>Mau ke mana hari ini?</b>
        </div>
        <button type="button" className="tombol-ikon tombol-ikon--titik" onClick={props.onTanya} aria-label="Tanya AI"><Ikon nama="tanya" ukuran={21} /></button>
      </header>

      <button type="button" className="b-cari" onClick={props.onCari}>
        <Ikon nama="cari" ukuran={19} />
        <span>Cari stasiun atau tempat tujuan</span>
        <span className="b-cari-aksi"><Ikon nama="rute" ukuran={18} /></span>
      </button>

      {riwayat.length > 0 && (
        <section className="seksi">
          <h2 className="judul-seksi">Rute terakhir</h2>
          <ul className="jd-daftar">
            {riwayat.slice(0, 3).map((r) => (
              <li key={r.kapan}>
                <button type="button" className="jd-baris" onClick={() => props.onRute(r.asal, r.tujuan)}>
                  <Ikon nama="jam" ukuran={18} className="jd-ikon" />
                  <span className="jd-teks"><b>{r.tujuan.label}</b><small>dari {r.asal.label}</small></span>
                  <Ikon nama="maju" ukuran={16} className="jd-panah" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="seksi">
        <h2 className="judul-seksi">Jalur kereta</h2>
        <div className="tab-pil tab-pil--5" role="tablist" aria-label="Jenis kereta">
          {FILTER.map((x) => (
            <button key={x.id} type="button" role="tab" aria-selected={filter === x.id} className={filter === x.id ? "aktif" : ""} onClick={() => setFilter(x.id)}>{x.label}</button>
          ))}
        </div>
        <ul className="jd-daftar" key={filter}>
          {daftar.map((j) => <li key={j.id}><BarisJalur id={j.id} onBuka={() => props.onJalur(j.id)} /></li>)}
        </ul>
      </section>

      <section className="seksi">
        <div className="seksi-kepala">
          <h2 className="judul-seksi">Stasiun transit</h2>
          <button type="button" className="tautan" onClick={props.onTerdekat}>Terdekat</button>
        </div>
        <div className="chip-stasiun">
          {TRANSIT_UTAMA.map((id) => {
            const s = stasiunById(id);
            if (!s) return null;
            return (
              <button key={id} type="button" onClick={() => props.onStasiun(id)}>
                {namaPendek(s.nama)}
                <span>{jalurSimpul(id).map((j) => <i key={j} style={{ background: jalurById(j)!.warna }} />)}</span>
              </button>
            );
          })}
        </div>
      </section>

      <ul className="jd-daftar">
        <li>
          <button type="button" className="jd-baris" onClick={props.onPetaRute}>
            <Ikon nama="peta" ukuran={18} className="jd-ikon" />
            <span className="jd-teks"><b>Peta rute</b><small>KRL, MRT & LRT dalam satu peta</small></span>
            <Ikon nama="maju" ukuran={16} className="jd-panah" />
          </button>
        </li>
        <li>
          <button type="button" className="jd-baris" onClick={props.onSumber}>
            <Ikon nama="buku" ukuran={18} className="jd-ikon" />
            <span className="jd-teks"><b>Sumber data</b><small>Asal tarif, jam operasi & peta</small></span>
            <Ikon nama="maju" ukuran={16} className="jd-panah" />
          </button>
        </li>
      </ul>
    </div>
  );
}
