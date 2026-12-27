"use client";
// Halaman "Sumber data": kartu ringkas + tab (Tarif / Jam operasi / Peta / Cek resmi), semua sumber bisa diklik.
import { useEffect, useState } from "react";
import { jaringan, jalurById } from "@/lib/jaringan";
import { keMenit } from "@/lib/layanan";
import { JAM, tampilJam, waktuWib } from "@/lib/operasional";
import { ATURAN_TARIF } from "@/lib/tarif";
import { DIPERIKSA, GRUP_SUMBER, SUMBER, type IdSumber, type Sumber as TSumber } from "@/lib/sumber";
import Kepala from "../Kepala";
import Ikon, { type NamaIkon } from "../Ikon";

const domain = (url: string) => new URL(url).hostname.replace(/^www\./, "");
const inisial = (teks: string) => teks.replace(/[^A-Za-z0-9 ]/g, "").split(" ").filter(Boolean).slice(0, 2).map((k) => k[0]).join("").toUpperCase();

export function KartuSumber({ s }: { s: TSumber }) {
  return (
    <a className="sumber-kartu" href={s.url} target="_blank" rel="noopener noreferrer">
      <span className="sumber-avatar">{inisial(s.penerbit)}</span>
      <span className="sumber-teks">
        <b>{s.judul}</b>
        <small>{s.penerbit}{s.tanggal ? <> · {s.tanggal}</> : null}</small>
      </span>
      <Ikon nama="luar" ukuran={16} className="sumber-panah" />
    </a>
  );
}

export const DaftarSumber = ({ id, judul = "Dibaca dari" }: { id: string; judul?: string }) => (
  <div className="sumber-daftar">
    <h3 className="sumber-subjudul">{judul}</h3>
    {GRUP_SUMBER.find((g) => g.id === id)!.sumber.map((k) => <KartuSumber key={k} s={SUMBER[k]} />)}
  </div>
);

// ---- jam operasi: batang 24 jam ----
const AWAL = 3 * 60, AKHIR = 24 * 60;
const posisi = (m: number) => `${((Math.min(Math.max(m, AWAL), AKHIR) - AWAL) / (AKHIR - AWAL)) * 100}%`;

function BatangJam() {
  const [kini, setKini] = useState<number | null>(null);
  useEffect(() => {
    const atur = () => { const w = waktuWib(new Date()); setKini(w.jam * 60 + w.menit); };
    atur();
    const t = setInterval(atur, 60_000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="jam-kartu">
      <div className="jam-lapis jam-skala" aria-hidden="true">
        {[3, 6, 9, 12, 15, 18, 21, 24].map((h) => <span key={h} style={{ left: posisi(h * 60) }}>{String(h).padStart(2, "0")}</span>)}
      </div>
      <ul className="jam-baris">
        {jaringan.jalur.map((j) => {
          const jam = JAM[j.id];
          const a = keMenit(jam.mulai), b = keMenit(jam.selesai);
          const buka = kini !== null && kini >= a && kini <= b;
          return (
            <li key={j.id}>
              <span className="jam-nama"><i style={{ background: j.warna }} />{j.singkat}</span>
              <span className="jam-trek" title={jam.catatan}>
                <span className="jam-isi" style={{ left: posisi(a), right: `calc(100% - ${posisi(b)})` }} />
              </span>
              <span className={`jam-angka ${buka ? "" : "jam-angka--tutup"}`}>{tampilJam(jam.mulai)}<br />{tampilJam(jam.selesai)}</span>
            </li>
          );
        })}
      </ul>
      {kini !== null && kini >= AWAL && <div className="jam-lapis jam-lapis--kini" aria-hidden="true"><span className="jam-kini" style={{ left: posisi(kini) }}><em>Sekarang</em></span></div>}
    </div>
  );
}

const TAB: { id: string; label: string; ikon: NamaIkon }[] = [
  { id: "tarif", label: "Tarif", ikon: "info" },
  { id: "jam", label: "Jam", ikon: "jam" },
  { id: "peta", label: "Peta", ikon: "peta" },
  { id: "resmi", label: "Resmi", ikon: "bintang" },
];

const RESMI: { id: IdSumber; nama: string }[] = [
  { id: "resmiKci", nama: "KAI Commuter" },
  { id: "resmiKai", nama: "KAI · LRT Jabodebek" },
  { id: "resmiMrt", nama: "MRT Jakarta" },
  { id: "resmiLrtj", nama: "LRT Jakarta" },
  { id: "resmiTj", nama: "TransJakarta" },
];

const PANDUAN_MODA: { judul: string; tag: string; isi: string }[] = [
  { judul: "BRT (Koridor 1–14)", tag: "Tap di halte", isi: "Bus besar di jalur khusus busway. Naik dari halte tinggi; pindah koridor di halte transit yang sama tidak bayar lagi." },
  { judul: "Non-BRT (Metrotrans / Transjabodetabek)", tag: "Tap di bus", isi: "Bus TJ kode berhuruf (1P, 6H, D11, S21, B11). Naik dari plang trotoar, tap kartu di dalam bus dekat pintu." },
  { judul: "Mikrotrans (JAK-xx)", tag: "Rp0 · Tap kartu", isi: "Angkot AC pengumpan yang sering disebut angkot JakLingko. Tarif gratis Rp0, tetapi tetap wajib tap kartu saat naik & turun." },
  { judul: "JakLingko (Sistem Integrasi)", tag: "Maks Rp10.000", isi: "Bukan nama kendaraan, melainkan kartu/aplikasi integrasi. Gabungan TJ/Mikrotrans + MRT + LRT Jakarta dalam 3 jam dibatasi maks Rp10.000." },
];

export default function Sumber({ onKembali, tabAwal = "tarif" }: { onKembali: () => void; tabAwal?: string }) {
  const [tab, setTab] = useState(tabAwal);
  const jumlah = Object.keys(SUMBER).length + jaringan.jalur.reduce((t, j) => t + j.relasi.length, 0);

  return (
    <div className="isi">
      <Kepala judul="Sumber Data" onKembali={onKembali} />

      <div className="sumber-hero">
        <div className="sumber-hero-teks">
          <span className="sumber-hero-pil"><Ikon nama="jam" ukuran={13} /> Diperiksa {DIPERIKSA}</span>
          <b>Dari mana angka-angka di aplikasi ini?</b>
          <small>Rute dihitung sendiri dari data peta. Tarif & jam operasi adalah perkiraan, jadi cek ulang di aplikasi resmi.</small>
        </div>
        <div className="sumber-hero-angka"><b>{jumlah}</b><small>sumber</small></div>
      </div>

      <div className="tab-pil" role="tablist" aria-label="Jenis sumber">
        {TAB.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? "aktif" : ""} onClick={() => setTab(t.id)}>
            <Ikon nama={t.ikon} ukuran={16} /> {t.label}
          </button>
        ))}
      </div>

      <div className="sumber-isi" key={tab}>
        {tab === "tarif" && (
          <>
            <div className="tarif-grid">
              {ATURAN_TARIF.map((a) => (
                <div key={a.moda} className="tarif-kotak">
                  <span className="tarif-kotak-ikon">
                    <Ikon nama={a.moda === "KA Bandara" ? "pesawat" : a.moda === "Integrasi JakLingko" ? "lapis" : /TransJakarta|Mikrotrans|Royaltrans/.test(a.moda) ? "bus" : "kereta"} ukuran={18} />
                  </span>
                  <small>{a.moda}</small>
                  <b>{a.harga}</b>
                  <p>{a.rinci}</p>
                </div>
              ))}
            </div>
            <div className="sumber-daftar">
              <h3 className="sumber-subjudul">Pahami beda moda & kartu bayar</h3>
              <div className="panduan-moda">
                {PANDUAN_MODA.map((p) => (
                  <div key={p.judul} className="panduan-kartu">
                    <div className="panduan-atas"><b>{p.judul}</b><span>{p.tag}</span></div>
                    <p>{p.isi}</p>
                  </div>
                ))}
              </div>
              <p className="catatan-kecil">Kartu yang umum diterima: e-Money Mandiri, Flazz BCA, Brizzi BRI, TapCash BNI, kartu JakLingko, dan KMT (khusus KRL/KA Bandara). Pastikan selalu tap-in dan tap-out dengan kartu yang sama.</p>
            </div>
            <DaftarSumber id="tarif" />
          </>
        )}

        {tab === "jam" && (
          <>
            <BatangJam />
            <ul className="jam-catatan">
              {jaringan.jalur.filter((j) => /berbeda|belum|hanya/.test(JAM[j.id].catatan)).map((j) => (
                <li key={j.id}><i style={{ background: j.warna }} /><span><b>{j.singkat}:</b> {JAM[j.id].catatan}</span></li>
              ))}
            </ul>
            <DaftarSumber id="jam" />
            <DaftarSumber id="jadwal" judul="Jadwal & perubahan GAPEKA 2026" />
          </>
        )}

        {tab === "peta" && (
          <>
            <div className="sumber-daftar">
              <h3 className="sumber-subjudul">Peta & pencarian</h3>
              {GRUP_SUMBER.find((g) => g.id === "peta")!.sumber.map((k) => <KartuSumber key={k} s={SUMBER[k]} />)}
            </div>
            <div className="sumber-daftar">
              <h3 className="sumber-subjudul">Data rel tiap jalur di OpenStreetMap</h3>
              <div className="relasi-grid">
                {jaringan.jalur.flatMap((j) => j.relasi.map((r, i) => (
                  <a key={r} className="relasi-chip" href={`https://www.openstreetmap.org/relation/${r}`} target="_blank" rel="noopener noreferrer"
                    style={{ "--w": jalurById(j.id)!.warna } as React.CSSProperties}>
                    <i />
                    <span><b>{j.singkat}{j.relasi.length > 1 ? ` ${i + 1}` : ""}</b><small>#{r}</small></span>
                    <Ikon nama="luar" ukuran={14} />
                  </a>
                )))}
              </div>
            </div>
          </>
        )}

        {tab === "resmi" && (
          <>
            <p className="sumber-catatan">Sebagian besar angka diambil dari media & situs panduan. Sebelum berangkat, pastikan lewat kanal resmi operator:</p>
            <div className="resmi-grid">
              {RESMI.map((r) => (
                <a key={r.id} className="resmi-kotak" href={SUMBER[r.id].url} target="_blank" rel="noopener noreferrer">
                  <span className="resmi-ikon"><Ikon nama="kereta" ukuran={20} /></span>
                  <b>{r.nama}</b>
                  <small>{domain(SUMBER[r.id].url)} <Ikon nama="luar" ukuran={12} /></small>
                </a>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
