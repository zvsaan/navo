"use client";
// Tersimpan (sederhana): tab bergaris bawah, daftar baris untuk jalur, stasiun, rute & riwayat.
import { useState } from "react";
import { jalurById, stasiunById, LABEL_JARINGAN } from "@/lib/jaringan";
import { useFavorit, useJalurFavorit, useRiwayat, useRuteFavorit, type TitikLabel } from "@/lib/simpanan";
import { namaPendek } from "@/lib/skema-tata";
import { namaTampil } from "../BarisJalur";
import Ikon from "../Ikon";

const TAB = [
  { id: "jalur", label: "Jalur" },
  { id: "stasiun", label: "Stasiun" },
  { id: "rute", label: "Rute" },
  { id: "riwayat", label: "Riwayat" },
] as const;

function Kosong({ teks }: { teks: string }) {
  return (
    <div className="kosong">
      <span className="kosong-ikon"><Ikon nama="simpan" ukuran={26} /></span>
      <p>{teks}</p>
    </div>
  );
}

/** Satu baris daftar: penanda kecil di kiri, judul + keterangan, tombol hapus (atau panah). */
function Baris({ penanda, judul, ket, onBuka, onHapus }: { penanda: React.ReactNode; judul: string; ket: React.ReactNode; onBuka: () => void; onHapus?: () => void }) {
  return (
    <li className="jd-dengan-hapus">
      <button type="button" className="jd-baris" onClick={onBuka}>
        {penanda}
        <span className="jd-teks"><b>{judul}</b><small>{ket}</small></span>
        {!onHapus && <Ikon nama="maju" ukuran={16} className="jd-panah" />}
      </button>
      {onHapus && <button type="button" className="jd-hapus" onClick={onHapus} aria-label={`Hapus ${judul}`}><Ikon nama="hapus" ukuran={17} /></button>}
    </li>
  );
}

export default function Simpan({ onRute, onStasiun, onJalur }: { onRute: (a: TitikLabel, t: TitikLabel) => void; onStasiun: (id: string) => void; onJalur: (id: string) => void }) {
  const [tab, setTab] = useState<(typeof TAB)[number]["id"]>("jalur");
  const [favJalur, aturFavJalur] = useJalurFavorit();
  const [fav, aturFav] = useFavorit();
  const [favRute, aturFavRute] = useRuteFavorit();
  const [riwayat, aturRiwayat] = useRiwayat();

  return (
    <div className="isi">
      <header className="kepala-halaman">
        <h1>Tersimpan</h1>
        {tab === "riwayat" && riwayat.length > 0 && <button type="button" className="tautan" onClick={() => aturRiwayat(() => [])}>Hapus semua</button>}
      </header>
      <div className="tab-garis" role="tablist" aria-label="Jenis simpanan">
        {TAB.map((t) => <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? "aktif" : ""} onClick={() => setTab(t.id)}>{t.label}</button>)}
      </div>

      {tab === "jalur" && (favJalur.length ? (
        <ul className="jd-daftar">
          {favJalur.map((id) => {
            const j = jalurById(id);
            if (!j) return null;
            return <Baris key={id} penanda={<span className="jd-garis" style={{ background: j.warna }} />} judul={namaTampil(id)}
              ket={`${j.urutan.length} stasiun · ${LABEL_JARINGAN[j.jaringan]}`}
              onBuka={() => onJalur(id)} onHapus={() => aturFavJalur((l) => l.filter((x) => x !== id))} />;
          })}
        </ul>
      ) : <Kosong teks="Belum ada jalur tersimpan. Buka detail jalur lalu ketuk ikon simpan." />)}

      {tab === "stasiun" && (fav.length ? (
        <ul className="jd-daftar">
          {fav.map((id) => {
            const s = stasiunById(id);
            if (!s) return null;
            return <Baris key={id} penanda={<Ikon nama="lokasi" ukuran={18} className="jd-ikon" />} judul={namaPendek(s.nama)}
              ket={<>{s.jalur.map((j) => <i key={j} className="titik-warna titik-warna--kecil" style={{ background: jalurById(j)!.warna }} />)} Stasiun {LABEL_JARINGAN[s.jaringan]}</>}
              onBuka={() => onStasiun(id)} onHapus={() => aturFav((l) => l.filter((x) => x !== id))} />;
          })}
        </ul>
      ) : <Kosong teks="Belum ada stasiun tersimpan. Buka stasiun lalu ketuk ikon simpan." />)}

      {tab === "rute" && (favRute.length ? (
        <ul className="jd-daftar">
          {favRute.map((r) => (
            <Baris key={r.kapan} penanda={<Ikon nama="rute" ukuran={18} className="jd-ikon" />} judul={r.tujuan.label} ket={`dari ${r.asal.label}`}
              onBuka={() => onRute(r.asal, r.tujuan)} onHapus={() => aturFavRute((l) => l.filter((x) => x.kapan !== r.kapan))} />
          ))}
        </ul>
      ) : <Kosong teks="Belum ada rute tersimpan. Di hasil pencarian rute, ketuk Simpan." />)}

      {tab === "riwayat" && (riwayat.length ? (
        <ul className="jd-daftar">
          {riwayat.map((r) => (
            <Baris key={r.kapan} penanda={<Ikon nama="jam" ukuran={18} className="jd-ikon" />} judul={r.tujuan.label} ket={`dari ${r.asal.label}`}
              onBuka={() => onRute(r.asal, r.tujuan)} />
          ))}
        </ul>
      ) : <Kosong teks="Riwayat pencarian rute akan muncul di sini." />)}
    </div>
  );
}
