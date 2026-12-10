"use client";
// Tersimpan: chip tab (jalur, stasiun, rute, riwayat) + daftar baris; kosong → maskot + aksi.
import { useState } from "react";
import { jalurById, stasiunById, LABEL_JARINGAN } from "@/lib/jaringan";
import { useFavorit, useJalurFavorit, useRiwayat, useRuteFavorit, type TitikLabel } from "@/lib/simpanan";
import { namaPendek } from "@/lib/skema-tata";
import { namaTampil } from "../BarisJalur";
import ChipPilihan from "../ChipPilihan";
import Ikon from "../Ikon";
import Kosong from "../Kosong";

type Tab = "jalur" | "stasiun" | "rute" | "riwayat";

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

export default function Simpan({ onRute, onStasiun, onJalur, onSemuaJalur, onCari, onKembali }: {
  onKembali?: () => void;
  onRute: (a: TitikLabel, t: TitikLabel) => void;
  onStasiun: (id: string) => void;
  onJalur: (id: string) => void;
  onSemuaJalur: () => void;
  onCari: () => void;
}) {
  const [tab, setTab] = useState<Tab>("jalur");
  const [favJalur, aturFavJalur] = useJalurFavorit();
  const [fav, aturFav] = useFavorit();
  const [favRute, aturFavRute] = useRuteFavorit();
  const [riwayat, aturRiwayat] = useRiwayat();
  const cariRute = { label: "Cari rute", onKlik: onCari };
  // abaikan ID yang sudah tidak ada di data (mis. setelah pembaruan OSM), supaya jumlah = yang tampil
  const jalurAda = favJalur.filter((id) => jalurById(id));
  const stasiunAda = fav.filter((id) => stasiunById(id));

  return (
    <div className="isi">
      <header className="kepala-halaman">
        <div className="kepala-halaman-kiri">
          {onKembali && <button type="button" className="tombol-bulat" onClick={onKembali} aria-label="Kembali"><Ikon nama="kembali" /></button>}
          <h1>Tersimpan</h1>
        </div>
        {tab === "riwayat" && riwayat.length > 0 && <button type="button" className="tautan" onClick={() => aturRiwayat(() => [])}>Hapus semua</button>}
      </header>
      <ChipPilihan label="Jenis simpanan" nilai={tab} onUbah={setTab} pilihan={[
        { id: "jalur", label: "Jalur", jumlah: jalurAda.length },
        { id: "stasiun", label: "Stasiun", jumlah: stasiunAda.length },
        { id: "rute", label: "Rute", jumlah: favRute.length },
        { id: "riwayat", label: "Riwayat", jumlah: riwayat.length },
      ]} />

      {tab === "jalur" && (jalurAda.length ? (
        <ul className="jd-daftar">
          {jalurAda.map((id) => {
            const j = jalurById(id)!;
            return <Baris key={id} penanda={<span className="jd-garis" style={{ background: j.warna }} />} judul={namaTampil(id)}
              ket={`${j.urutan.length} stasiun · ${LABEL_JARINGAN[j.jaringan]}`}
              onBuka={() => onJalur(id)} onHapus={() => aturFavJalur((l) => l.filter((x) => x !== id))} />;
          })}
        </ul>
      ) : <Kosong judul="Belum ada jalur" teks="Buka jalur yang sering kamu naiki, lalu ketuk ikon simpan." aksi={{ label: "Lihat semua jalur", onKlik: onSemuaJalur }} />)}

      {tab === "stasiun" && (stasiunAda.length ? (
        <ul className="jd-daftar">
          {stasiunAda.map((id) => {
            const s = stasiunById(id)!;
            return <Baris key={id} penanda={<Ikon nama="lokasi" ukuran={18} className="jd-ikon" />} judul={namaPendek(s.nama)}
              ket={<>{s.jalur.map((j) => <i key={j} className="titik-warna titik-warna--kecil" style={{ background: jalurById(j)!.warna }} />)} Stasiun {LABEL_JARINGAN[s.jaringan]}</>}
              onBuka={() => onStasiun(id)} onHapus={() => aturFav((l) => l.filter((x) => x !== id))} />;
          })}
        </ul>
      ) : <Kosong judul="Belum ada stasiun" teks="Buka stasiun langgananmu, lalu ketuk ikon simpan di bawah." aksi={{ label: "Lihat semua jalur", onKlik: onSemuaJalur }} />)}

      {tab === "rute" && (favRute.length ? (
        <ul className="jd-daftar">
          {favRute.map((r) => (
            <Baris key={r.kapan} penanda={<Ikon nama="rute" ukuran={18} className="jd-ikon" />} judul={r.tujuan.label} ket={`dari ${r.asal.label}`}
              onBuka={() => onRute(r.asal, r.tujuan)} onHapus={() => aturFavRute((l) => l.filter((x) => x.kapan !== r.kapan))} />
          ))}
        </ul>
      ) : <Kosong judul="Belum ada rute" teks="Cari rute, lalu ketuk Simpan supaya bisa dibuka sekali ketuk." aksi={cariRute} />)}

      {tab === "riwayat" && (riwayat.length ? (
        <ul className="jd-daftar">
          {riwayat.map((r) => (
            <Baris key={r.kapan} penanda={<Ikon nama="jam" ukuran={18} className="jd-ikon" />} judul={r.tujuan.label} ket={`dari ${r.asal.label}`}
              onBuka={() => onRute(r.asal, r.tujuan)} />
          ))}
        </ul>
      ) : <Kosong judul="Belum ada riwayat" teks="Rute yang pernah kamu cari akan muncul di sini." aksi={cariRute} />)}
    </div>
  );
}
