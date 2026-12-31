"use client";
// Halaman "Jadwal": papan keberangkatan satu stasiun (seperti layar di peron).
// KRL & KA Bandara: jam per kereta dari jadwal resmi KAI Commuter. MRT, LRT, TJ: belum ada jadwal
// per menit, jadi cukup satu baris per jalur "tiap ±X mnt · buka sampai …".
import { useEffect, useMemo, useState } from "react";
import { cariStasiun, jalurById, halte, namaUnik, stasiunById, stasiunTerdekat, LABEL_JARINGAN } from "@/lib/jaringan";
import { FREKUENSI, GAPEKA, PERJALANAN_KRL, PERUBAHAN, statusJalur } from "@/lib/jadwal";
import { JAM, tampilJam, waktuWib } from "@/lib/operasional";
import { useKini } from "@/lib/kini";
import { namaPendek } from "@/lib/skema-tata";
import { SUMBER, type IdSumber } from "@/lib/sumber";
import { berjadwal } from "@/lib/berjadwal";
import type { Papan } from "@/lib/keberangkatan";
import Ikon from "../Ikon";
import { namaTampil } from "../BarisJalur";
import Kepala from "../Kepala";

const RESMI: { id: IdSumber; nama: string }[] = [
  { id: "resmiKci", nama: "KRL" },
  { id: "resmiMrt", nama: "MRT" },
  { id: "resmiKai", nama: "LRT Jabodebek" },
  { id: "resmiLrtj", nama: "LRT Jakarta" },
  { id: "resmiTj", nama: "TransJakarta" },
];

const INFO_TARIF_2027: { angka: string; judul: string; teks: string }[] = [
  { angka: "Rp5 rb", judul: "TransJakarta BRT & Non-BRT", teks: "Berlaku 3 jam, bebas pindah antar-TJ & Mikrotrans; tarif pagi Rp2.000 dihapus." },
  { angka: "Rp2 rb", judul: "Mikrotrans (JAK-xx)", teks: "Berlaku 3 jam; lanjut bus TJ cukup tambah Rp3.000 (total tetap Rp5.000)." },
  { angka: "Rp10 rb", judul: "Transjabodetabek (S/D/B)", teks: "Berlaku 3 jam, sudah termasuk lanjut TJ, MRT, atau LRT Jakarta." },
  { angka: "≤Rp10 rb", judul: "Integrasi Antarmoda", teks: "TJ/Mikrotrans + MRT + LRT Jakarta: Rp2.500 + Rp250/km selama 3 jam." },
  { angka: "Rp200 rb", judul: "Langganan Bulanan", teks: "Unlimited Rp200.000/bln (Intramoda TJ) atau Rp400.000/bln (Antarmoda DKI)." },
  { angka: "Rp0", judul: "21 Golongan Gratis", teks: "KJP Plus, KJMU, lansia, disabilitas, rusunawa & KPJ tetap gratis; Royaltrans tetap Rp20.000." },
];
const POPULER = ["krl-manggarai", "krl-tanah-abang", "krl-sudirman", "krl-jakarta-kota", "krl-bekasi", "krl-depok", "krl-bogor", "krl-tangerang"];
const KUNCI_TERAKHIR = "navo:jadwal-terakhir";
const PER_HALAMAN = 12;

const jam = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}.${String(m % 60).padStart(2, "0")}`;

/** Stasiun yang terakhir dibuka di Jadwal (paling baru di depan). */
function bacaTerakhir(): string[] {
  try { return (JSON.parse(localStorage.getItem(KUNCI_TERAKHIR) ?? "[]") as string[]).filter((id) => stasiunById(id)); } catch { return []; }
}
function catatTerakhir(id: string) {
  try { localStorage.setItem(KUNCI_TERAKHIR, JSON.stringify([id, ...bacaTerakhir().filter((x) => x !== id)].slice(0, 5))); } catch { /* penyimpanan penuh/diblokir */ }
}

/** Papan stasiun; data jadwal (±170 KB) baru dimuat saat dibutuhkan. */
function usePapan(id: string | undefined, kini: Date | null) {
  const [modul, setModul] = useState<typeof import("@/lib/keberangkatan") | null>(null);
  const perlu = !!id && stasiunById(id)!.jalur.some(berjadwal);
  useEffect(() => {
    if (!perlu || modul) return;
    let batal = false;
    import("@/lib/keberangkatan").then((m) => { if (!batal) setModul(m); });
    return () => { batal = true; };
  }, [perlu, modul]);
  return useMemo<Papan | null>(() => (perlu && modul && kini ? modul.papanStasiun(id!, kini) : null), [perlu, modul, kini, id]);
}

function PilihStasiun({ onPilih }: { onPilih: (id: string) => void }) {
  const [q, setQ] = useState("");
  const [galat, setGalat] = useState("");
  const [terakhir] = useState(bacaTerakhir);
  const hasil = q.trim() ? cariStasiun(q.trim(), 6) : [];
  const saran = [...new Set([...terakhir, ...POPULER])].slice(0, 8);

  function terdekat() {
    if (!navigator.geolocation || !window.isSecureContext) { setGalat("Lokasi hanya bisa dipakai di navo.fauzyy.my.id (https)."); return; }
    setGalat("Mencari stasiun terdekat…");
    navigator.geolocation.getCurrentPosition(
      (p) => { const [d] = stasiunTerdekat({ lon: p.coords.longitude, lat: p.coords.latitude }, 1, 50000); if (d) onPilih(d.s.id); else setGalat("Tidak ada stasiun dalam 50 km."); },
      () => setGalat("Izin lokasi ditolak atau GPS lemah."),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }

  return (
    <div className="papan-cari">
      <div className="papan-cari-kotak">
        <Ikon nama="cari" ukuran={18} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari stasiun atau halte" aria-label="Cari stasiun atau halte" />
      </div>
      {hasil.length > 0 ? (
        <ul className="jd-daftar">
          {hasil.map((s) => (
            <li key={s.id}>
              <button type="button" className="jd-baris" onClick={() => onPilih(s.id)}>
                <span className="moda-titik" aria-hidden>{s.jalur.slice(0, 4).map((j) => <i key={j} style={{ background: jalurById(j)!.warna }} />)}</span>
                <span className="jd-teks"><b>{namaUnik(s)}</b><small>{halte(s) ? "Halte" : "Stasiun"} {LABEL_JARINGAN[s.jaringan]}</small></span>
              </button>
            </li>
          ))}
        </ul>
      ) : q.trim() ? (
        <p className="papan-catatan">Tidak ada stasiun bernama “{q.trim()}”.</p>
      ) : (
        <>
          <button type="button" className="kartu-aksi" onClick={terdekat}>
            <span className="kartu-aksi-ikon"><Ikon nama="arahku" ukuran={18} /></span>
            <span><b>Stasiun terdekat</b><small>Pakai lokasimu</small></span>
          </button>
          {galat && <p className="papan-catatan">{galat}</p>}
          <div className="chip-stasiun">
            {saran.map((id) => (
              <button key={id} type="button" onClick={() => onPilih(id)}>
                {namaPendek(stasiunById(id)!.nama)}
                <span>{stasiunById(id)!.jalur.slice(0, 4).map((j) => <i key={j} style={{ background: jalurById(j)!.warna }} />)}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function PapanKereta({ papan, sekarang, onSumber }: { papan: Papan; sekarang: number; onSumber: () => void }) {
  const [arah, setArah] = useState<string>("semua");
  const [banyak, setBanyak] = useState(PER_HALAMAN);
  const daftar = papan.daftar.filter((b) => arah === "semua" || b.arah === arah);
  const besok = papan.besok.filter((b) => arah === "semua" || b.arah === arah);
  const pilih = (k: string) => { setArah(k); setBanyak(PER_HALAMAN); };

  return (
    <>
      {papan.arah.length > 1 && (
        <div className="chip-filter" role="tablist" aria-label="Arah">
          <button type="button" role="tab" aria-selected={arah === "semua"} className={arah === "semua" ? "aktif" : ""} onClick={() => pilih("semua")}>Semua</button>
          {papan.arah.map((a) => (
            <button key={a.kunci} type="button" role="tab" aria-selected={arah === a.kunci} className={arah === a.kunci ? "aktif" : ""} onClick={() => pilih(a.kunci)}>
              <i className="papan-titik" style={{ background: jalurById(a.jalur)!.warna }} />ke {namaPendek(stasiunById(a.ke)!.nama)}
              {papan.arah.some((x) => x !== a && x.ke === a.ke) && <small className="papan-chip-jalur">{namaTampil(a.jalur)}</small>}
            </button>
          ))}
        </div>
      )}

      {daftar.length > 0 && (
        <ol className="jd-daftar papan" key={arah}>
          {daftar.slice(0, banyak).map((b) => {
            const lagi = b.jam - sekarang;
            return (
              <li key={`${b.ka}-${b.jam}`} className="papan-baris">
                <b className="papan-jam">{jam(b.jam)}</b>
                <span className="papan-tujuan">
                  <span><i className="papan-titik" style={{ background: jalurById(b.jalur)!.warna }} />{namaPendek(stasiunById(b.tujuan)!.nama)}</span>
                  <small>{b.jalur === "ka-bandara" ? "KA Bandara" : namaTampil(b.jalur)} · KA {b.ka}</small>
                </span>
                {lagi < 60 && <span className={`papan-lagi ${lagi <= 1 ? "papan-lagi--kini" : ""}`}>{lagi <= 1 ? "sekarang" : `${lagi} mnt`}</span>}
              </li>
            );
          })}
        </ol>
      )}
      {daftar.length > banyak && <button type="button" className="tombol-lunak" onClick={() => setBanyak((n) => n + PER_HALAMAN * 2)}>Tampilkan lebih banyak</button>}

      {besok.length > 0 && (
        <div className="papan-habis">
          <b>Kereta terakhir hari ini sudah lewat</b>
          {besok.map((b) => <small key={b.arah}>Besok paling pagi ke {namaPendek(stasiunById(b.tujuan)!.nama)}: <b>{jam(b.jam)}</b></small>)}
        </div>
      )}

      <p className="papan-catatan">
        {papan.libur ? "Jadwal Sabtu/Minggu · " : ""}Jadwal resmi KAI Commuter, belum termasuk gangguan.{" "}
        <button type="button" className="pilih-jam-sumber" onClick={onSumber}>Sumber</button>
      </p>
    </>
  );
}

/** MRT, LRT, TJ: belum ada jadwal per menit, jadi satu baris per jalur. */
function PapanFrekuensi({ jalur, kini }: { jalur: string[]; kini: Date | null }) {
  return (
    <>
      <ul className="jd-daftar">
        {jalur.map((id) => {
          const f = FREKUENSI[id], s = kini ? statusJalur(id, kini) : null;
          const tutup = !!s && !s.buka;
          return (
            <li key={id} className="papan-baris papan-baris--frek">
              <span className="jd-garis" style={{ background: jalurById(id)!.warna }} />
              <span className="papan-tujuan">
                <span>{namaTampil(id)}</span>
                <small>{tutup ? s!.keterangan : `Tiap ${f?.perkiraan ? "±" : ""}${s?.tiap ?? f?.biasa ?? "?"} mnt · buka sampai ${tampilJam(JAM[id].selesai)}`}</small>
              </span>
              {s && <span className={`jd-status ${tutup ? "jd-status--tutup" : ""}`}>{tutup ? "Tutup" : "Buka"}</span>}
            </li>
          );
        })}
      </ul>
      <p className="papan-catatan">Jam per kereta untuk MRT, LRT, dan TransJakarta belum tersedia. Angka dengan ± adalah perkiraan.</p>
    </>
  );
}

/** Halaman papan satu stasiun (dibuka dari halaman utama Jadwal atau dari halaman stasiun). */
export function PapanJadwal({ id, onKembali, onDetail, onSumber }: {
  id: string;
  onKembali: () => void;
  onDetail: (id: string) => void;
  onSumber: () => void;
}) {
  const kini = useKini();
  const s = stasiunById(id)!;
  const papan = usePapan(id, kini);
  const w = kini ? waktuWib(kini) : null;
  const sekarang = w ? w.jam * 60 + w.menit : 0;
  useEffect(() => { catatTerakhir(id); }, [id]);

  return (
    <div className="isi jadwal">
      <Kepala judul="Jadwal" onKembali={onKembali} kanan={w ? <span className="jadwal-jam">{jam(sekarang)}</span> : undefined} />
      <section className="jadwal-blok">
        <button type="button" className="papan-stasiun" onClick={() => onDetail(id)}>
          <b>{namaUnik(s)}</b>
          <small>{halte(s) ? "Halte" : "Stasiun"} {LABEL_JARINGAN[s.jaringan]} <Ikon nama="maju" ukuran={13} /></small>
        </button>
        {s.jalur.some(berjadwal)
          ? (papan ? <PapanKereta key={id} papan={papan} sekarang={sekarang} onSumber={onSumber} /> : <p className="papan-catatan">Memuat jadwal…</p>)
          : <PapanFrekuensi jalur={s.jalur} kini={kini} />}
      </section>
    </div>
  );
}

/** Halaman utama Jadwal: pilih stasiun (cari, terdekat, kartu stasiun), lalu papannya dibuka di halaman sendiri. */
export default function Jadwal({ onStasiun, onSumber, onTarif }: { onStasiun: (id: string) => void; onSumber: () => void; onTarif?: () => void }) {
  const kini = useKini();
  const w = kini ? waktuWib(kini) : null;
  const k = PERJALANAN_KRL.kerja;

  return (
    <div className="isi jadwal">
      <header className="kepala-halaman">
        <h1>Jadwal</h1>
        {w && <span className="jadwal-jam">{jam(w.jam * 60 + w.menit)} WIB</span>}
      </header>

      <PilihStasiun onPilih={onStasiun} />

      <div className="jd-baru-susun">
        <details className="jd-baru">
          <summary>
            <span className="jd-baru-ikon jd-baru-ikon--biru"><Ikon nama="info" ukuran={18} /></span>
            <span><b>Penyesuaian Tarif DKI 2027</b><small>Berlaku 2 Januari 2027 · Pergub 31/2026</small></span>
            <Ikon nama="bawah" ukuran={18} className="jd-baru-panah" />
          </summary>
          <ul>
            {INFO_TARIF_2027.map((t) => (
              <li key={t.judul}>
                <b className="jd-baru-angka">{t.angka}</b>
                <span><em>{t.judul}.</em> {t.teks}</span>
              </li>
            ))}
          </ul>
          <button type="button" className="tautan-sumber" onClick={onTarif ?? onSumber}><Ikon nama="buku" ukuran={15} /> Lihat rincian & panduan tarif</button>
        </details>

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
      </div>

      <div className="jd-resmi">
        <small>Situs resmi:</small>
        <div>
          {RESMI.map((r) => (
            <a key={r.id} href={SUMBER[r.id].url} target="_blank" rel="noopener noreferrer">{r.nama} <Ikon nama="luar" ukuran={12} /></a>
          ))}
        </div>
      </div>
    </div>
  );
}
