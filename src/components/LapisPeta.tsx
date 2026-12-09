"use client";
// Lapisan di atas peta: kartu atas (kembali + sakelar Peta rute / Peta asli) dan kartu mengambang di bawah.
import { jalurById, stasiunById, halte, jalurRel, jaringan, jalurBus, LABEL_JARINGAN } from "@/lib/jaringan";
import type { PilihanRute } from "@/lib/rute";
import { namaPendek } from "@/lib/skema-tata";
import { RingkasRute } from "./KartuRute";
import PetaStasiun from "./PetaStasiun";
import Ikon from "./Ikon";

export type ModePeta = "skema" | "asli";

export function SakelarPeta({ mode, onMode }: { mode: ModePeta; onMode: (m: ModePeta) => void }) {
  return (
    <div className="sakelar" role="tablist" aria-label="Jenis peta">
      <button type="button" role="tab" aria-selected={mode === "skema"} className={mode === "skema" ? "aktif" : ""} onClick={() => onMode("skema")}>Peta rute</button>
      <button type="button" role="tab" aria-selected={mode === "asli"} className={mode === "asli" ? "aktif" : ""} onClick={() => onMode("asli")}>Peta asli</button>
      <span className="sakelar-latar" style={{ transform: mode === "asli" ? "translateX(100%)" : undefined }} />
    </div>
  );
}

export default function LapisPeta(props: {
  mode: ModePeta;
  onMode: (m: ModePeta) => void;
  onKembali?: () => void;
  stasiun: string | null;
  onBukaStasiun: (id: string) => void;
  onTutupStasiun: () => void;
  rute: PilihanRute | null;
  judulRute?: string;
  onDetailRute: () => void;
  fokusJalur: string | null;
  onFokusJalur: (id: string | null) => void;
  tampilTj: boolean;
  onTampilTj: (v: boolean) => void;
  bawah?: React.ReactNode;
  onLokasi?: () => void;
  lokasiAktif?: boolean;
}) {
  const s = props.stasiun ? stasiunById(props.stasiun) : null;
  // peta skema hanya kereta; TransJakarta ada di peta asli (bisa dinyalakan)
  const bolehTj = props.mode === "asli";
  const daftarLegenda = bolehTj && props.tampilTj ? jaringan.jalur : jalurRel;
  return (
    <div className={`lapis-peta lapis-peta--${props.mode}`}>
      <header className="peta-atas">
        {props.onKembali ? <button type="button" className="tombol-ikon" onClick={props.onKembali} aria-label="Kembali"><Ikon nama="kembali" /></button> : <span className="kepala-kosong" />}
        <SakelarPeta mode={props.mode} onMode={props.onMode} />
        <span className="kepala-kosong" />
      </header>

      <div className="peta-bawah">
        {props.onLokasi && (
          <button type="button" className={`tombol-lokasi${props.lokasiAktif ? " aktif" : ""}`} onClick={props.onLokasi} aria-label="Lokasi saya">
            <Ikon nama="arahku" ukuran={22} />
          </button>
        )}
        {s ? (
          <div className="kartu-peta" key={s.id}>
            <span className="kartu-peta-gambar"><PetaStasiun id={s.id} /></span>
            <div className="kartu-peta-teks">
              <b>{namaPendek(s.nama)}</b>
              <small>{halte(s) ? "Halte" : "Stasiun"} {LABEL_JARINGAN[s.jaringan]}</small>
              <span className="kartu-peta-chip">{s.jalur.map((j) => <i key={j} style={{ background: jalurById(j)!.warna }} />)}{s.jalur.length} jalur</span>
            </div>
            <div className="kartu-peta-aksi">
              <button type="button" className="tombol-ikon tombol-ikon--kecil" onClick={props.onTutupStasiun} aria-label="Tutup"><Ikon nama="tutup" ukuran={16} /></button>
              <button type="button" className="tombol-bulat-biru" onClick={() => props.onBukaStasiun(s.id)} aria-label={`Detail ${s.nama}`}><Ikon nama="maju" ukuran={20} /></button>
            </div>
          </div>
        ) : props.rute ? (
          <div className="kartu-peta kartu-peta--rute" key="rute">
            <div className="kartu-peta-teks">
              <small className="label-pilihan">{props.rute.label}{props.judulRute ? ` · ${props.judulRute}` : ""}</small>
              <RingkasRute r={props.rute} />
            </div>
            <button type="button" className="tombol-bulat-biru" onClick={props.onDetailRute} aria-label="Detail rute"><Ikon nama="maju" ukuran={20} /></button>
          </div>
        ) : (
          <div className="legenda" role="tablist" aria-label="Sorot jalur">
            <button type="button" role="tab" aria-selected={!props.fokusJalur} className={!props.fokusJalur ? "aktif" : ""} onClick={() => props.onFokusJalur(null)}>Semua</button>
            {bolehTj && (
              <button type="button" className={`legenda-tj${props.tampilTj ? " aktif" : ""}`} aria-pressed={props.tampilTj}
                onClick={() => { if (props.tampilTj && props.fokusJalur && jalurBus(jalurById(props.fokusJalur)!)) props.onFokusJalur(null); props.onTampilTj(!props.tampilTj); }}>
                <Ikon nama="bus" ukuran={14} />Bus TJ
              </button>
            )}
            {daftarLegenda.map((j) => (
              <button key={j.id} type="button" role="tab" aria-selected={props.fokusJalur === j.id} className={props.fokusJalur === j.id ? "aktif" : ""} onClick={() => props.onFokusJalur(props.fokusJalur === j.id ? null : j.id)}>
                <i style={{ background: j.warna }} />{j.singkat}
              </button>
            ))}
          </div>
        )}
        {props.bawah}
      </div>
    </div>
  );
}
