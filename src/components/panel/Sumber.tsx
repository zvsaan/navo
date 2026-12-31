"use client";
// Halaman "Sumber data": kartu ringkas + tab (Tarif / Jam operasi / Peta / Cek resmi), semua sumber bisa diklik.
import { useEffect, useState } from "react";
import { jaringan, jalurById } from "@/lib/jaringan";
import { DAFTAR_KELOMPOK, kelompok, LABEL_KELOMPOK, type Kelompok } from "@/lib/jadwal";
import { keMenit } from "@/lib/layanan";
import { JAM, tampilJam, waktuWib } from "@/lib/operasional";
import { ATURAN_TARIF } from "@/lib/tarif";
import { DIPERIKSA, GRUP_SUMBER, SUMBER, type IdSumber, type Sumber as TSumber } from "@/lib/sumber";
import Kepala from "../Kepala";
import Ikon, { type NamaIkon } from "../Ikon";

const PER_HAL_JAM = 10;
const PER_HAL_SUMBER = 5;
const PER_HAL_RELASI = 12;

function Paginasi({
  halaman,
  totalHalaman,
  mulai,
  akhir,
  total,
  onUbah,
}: {
  halaman: number;
  totalHalaman: number;
  mulai: number;
  akhir: number;
  total: number;
  onUbah: (h: number) => void;
}) {
  if (totalHalaman <= 1) return null;
  return (
    <nav className="paginasi" aria-label="Navigasi halaman">
      <button type="button" className="paginasi-btn" disabled={halaman <= 1} onClick={() => onUbah(halaman - 1)} aria-label="Halaman sebelumnya">
        <Ikon nama="kembali" ukuran={15} />
        <span>Sebelumnya</span>
      </button>
      <span className="paginasi-info" aria-live="polite">
        <b>{halaman} / {totalHalaman}</b>
        <small>{mulai + 1}–{akhir} dari {total}</small>
      </span>
      <button type="button" className="paginasi-btn" disabled={halaman >= totalHalaman} onClick={() => onUbah(halaman + 1)} aria-label="Halaman berikutnya">
        <span>Berikutnya</span>
        <Ikon nama="maju" ukuran={15} />
      </button>
    </nav>
  );
}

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

export function DaftarSumber({ id, judul = "Dibaca dari", perHalaman = PER_HAL_SUMBER }: { id: string; judul?: string; perHalaman?: number }) {
  const [halaman, setHalaman] = useState(1);
  const daftar = GRUP_SUMBER.find((g) => g.id === id)!.sumber;
  const totalHalaman = Math.max(1, Math.ceil(daftar.length / perHalaman));
  const hal = Math.min(halaman, totalHalaman);
  const mulai = (hal - 1) * perHalaman;
  const akhir = Math.min(mulai + perHalaman, daftar.length);
  return (
    <div className="sumber-daftar">
      <div className="sumber-subjudul-baris">
        <h3 className="sumber-subjudul">{judul}</h3>
        <span className="sumber-hitung">{daftar.length} sumber</span>
      </div>
      {daftar.slice(mulai, akhir).map((k) => <KartuSumber key={k} s={SUMBER[k]} />)}
      <Paginasi halaman={hal} totalHalaman={totalHalaman} mulai={mulai} akhir={akhir} total={daftar.length} onUbah={setHalaman} />
    </div>
  );
}

// ---- jam operasi: batang 24 jam + filter moda + pagination + catatan terkelompok ----
const AWAL = 3 * 60, AKHIR = 24 * 60;
const posisi = (m: number) => `${((Math.min(Math.max(m, AWAL), AKHIR) - AWAL) / (AKHIR - AWAL)) * 100}%`;

function BatangJam() {
  const [kini, setKini] = useState<number | null>(null);
  const [filter, setFilter] = useState<"semua" | Kelompok>("semua");
  const [halaman, setHalaman] = useState(1);

  useEffect(() => {
    const atur = () => { const w = waktuWib(new Date()); setKini(w.jam * 60 + w.menit); };
    atur();
    const t = setInterval(atur, 60_000);
    return () => clearInterval(t);
  }, []);

  const jalurTersaring = filter === "semua" ? jaringan.jalur : jaringan.jalur.filter((j) => kelompok(j.id) === filter);
  const totalHalaman = Math.max(1, Math.ceil(jalurTersaring.length / PER_HAL_JAM));
  const hal = Math.min(halaman, totalHalaman);
  const mulai = (hal - 1) * PER_HAL_JAM;
  const akhir = Math.min(mulai + PER_HAL_JAM, jalurTersaring.length);
  const baris = jalurTersaring.slice(mulai, akhir);

  // Gabungkan catatan dengan teks yang sama agar tidak berulang puluhan kali (mis. Transjabodetabek D11/D21/B11...)
  const grupCatatan = new Map<string, { warna: string; nama: string[]; teks: string }>();
  for (const j of jalurTersaring) {
    const teks = JAM[j.id].catatan;
    if (!/berbeda|belum|hanya/.test(teks)) continue;
    const ada = grupCatatan.get(teks);
    if (ada) ada.nama.push(j.singkat);
    else grupCatatan.set(teks, { warna: j.warna, nama: [j.singkat], teks });
  }
  const daftarCatatan = [...grupCatatan.values()];

  const pilihFilter = (k: "semua" | Kelompok) => {
    setFilter(k);
    setHalaman(1);
  };

  return (
    <>
      <div className="sumber-daftar">
        <div className="chip-filter" role="tablist" aria-label="Filter moda jam operasi">
          <button type="button" role="tab" aria-selected={filter === "semua"} className={filter === "semua" ? "aktif" : ""} onClick={() => pilihFilter("semua")}>
            Semua <span>{jaringan.jalur.length}</span>
          </button>
          {DAFTAR_KELOMPOK.map((k) => {
            const jml = jaringan.jalur.filter((j) => kelompok(j.id) === k).length;
            return (
              <button key={k} type="button" role="tab" aria-selected={filter === k} className={filter === k ? "aktif" : ""} onClick={() => pilihFilter(k)}>
                {LABEL_KELOMPOK[k]} <span>{jml}</span>
              </button>
            );
          })}
        </div>

        <div className="jam-kartu">
          <div className="jam-lapis jam-skala" aria-hidden="true">
            {[3, 6, 9, 12, 15, 18, 21, 24].map((h) => <span key={h} style={{ left: posisi(h * 60) }}>{String(h).padStart(2, "0")}</span>)}
          </div>
          <ul className="jam-baris">
            {baris.map((j) => {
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

        <Paginasi halaman={hal} totalHalaman={totalHalaman} mulai={mulai} akhir={akhir} total={jalurTersaring.length} onUbah={setHalaman} />
      </div>

      {daftarCatatan.length > 0 && (
        <ul className="jam-catatan">
          {daftarCatatan.map((c) => {
            const ringkasNama = c.nama.length > 6 ? `${c.nama.slice(0, 6).join(", ")} +${c.nama.length - 6} lainnya` : c.nama.join(", ");
            return (
              <li key={c.teks}>
                <i style={{ background: c.warna }} />
                <span><b>{ringkasNama}:</b> {c.teks}</span>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

const SEMUA_RELASI = jaringan.jalur.flatMap((j) =>
  j.relasi.map((r, i) => ({
    id: r,
    warna: jalurById(j.id)!.warna,
    nama: `${j.singkat}${j.relasi.length > 1 ? ` ${i + 1}` : ""}`,
  }))
);

function DaftarRelasiOsm() {
  const [halaman, setHalaman] = useState(1);
  const totalHalaman = Math.max(1, Math.ceil(SEMUA_RELASI.length / PER_HAL_RELASI));
  const hal = Math.min(halaman, totalHalaman);
  const mulai = (hal - 1) * PER_HAL_RELASI;
  const akhir = Math.min(mulai + PER_HAL_RELASI, SEMUA_RELASI.length);

  return (
    <div className="sumber-daftar">
      <div className="sumber-subjudul-baris">
        <h3 className="sumber-subjudul">Data jalur di OpenStreetMap</h3>
        <span className="sumber-hitung">{SEMUA_RELASI.length} relasi</span>
      </div>
      <div className="relasi-grid">
        {SEMUA_RELASI.slice(mulai, akhir).map((item) => (
          <a key={item.id} className="relasi-chip" href={`https://www.openstreetmap.org/relation/${item.id}`} target="_blank" rel="noopener noreferrer"
            style={{ "--w": item.warna } as React.CSSProperties}>
            <i />
            <span><b>{item.nama}</b><small>#{item.id}</small></span>
            <Ikon nama="luar" ukuran={14} />
          </a>
        ))}
      </div>
      <Paginasi halaman={hal} totalHalaman={totalHalaman} mulai={mulai} akhir={akhir} total={SEMUA_RELASI.length} onUbah={setHalaman} />
    </div>
  );
}

const TAB: { id: string; label: string; ikon: NamaIkon }[] = [
  { id: "tarif", label: "Tarif", ikon: "info" },
  { id: "jam", label: "Jam", ikon: "jam" },
  { id: "peta", label: "Peta", ikon: "peta" },
  { id: "resmi", label: "Resmi", ikon: "bintang" },
  { id: "legal", label: "Privasi", ikon: "buku" },
];

const RESMI: { id: IdSumber; nama: string }[] = [
  { id: "resmiKci", nama: "KAI Commuter" },
  { id: "resmiKai", nama: "KAI · LRT Jabodebek" },
  { id: "resmiMrt", nama: "MRT Jakarta" },
  { id: "resmiLrtj", nama: "LRT Jakarta" },
  { id: "resmiTj", nama: "TransJakarta" },
];

const PANDUAN_MODA: { judul: string; tag: string; isi: string }[] = [
  { judul: "BRT (Koridor 1–14)", tag: "Rp5.000 · 3 jam", isi: "Bus besar di jalur khusus busway (tap di halte). Bebas pindah antar-BRT, Non-BRT, dan Mikrotrans dalam 3 jam tanpa bayar lagi." },
  { judul: "Non-BRT (Metrotrans & Transjabodetabek)", tag: "Tap di bus", isi: "Dalam kota (1P, 4C, 6H, 6N) Rp5.000/3 jam; lintas Bodetabek (S/D/B) Rp10.000/3 jam (sudah termasuk lanjut TJ, MRT, atau LRT Jakarta)." },
  { judul: "Mikrotrans (JAK-xx)", tag: "Rp2.000 · 3 jam", isi: "Angkot AC pengumpan (wajib tap kartu). Khusus Mikrotrans Rp2.000/3 jam; jika lanjut bus TJ dalam 3 jam cukup tambah Rp3.000 (total Rp5.000)." },
  { judul: "Integrasi Antarmoda & Langganan", tag: "Maks Rp10.000", isi: "Gabungan TJ/Mikrotrans + MRT + LRT Jakarta dihitung Rp2.500 + Rp250/km (maks Rp10.000/3 jam). Tersedia juga langganan Rp200 rb/bln (TJ) & Rp400 rb/bln (antarmoda)." },
];

const MEKANISME_PERGUB: { ikon: NamaIkon; judul: string; pil: string; jenis: "lokal" | "opsional" | "luar"; isi: string }[] = [
  { ikon: "bus", judul: "Intramoda TJ (BRT & Non-BRT)", pil: "Rp5.000 / 3 jam", jenis: "opsional", isi: "Menggantikan tarif flat Rp3.500 & menghapus tarif pagi Rp2.000 (05.00–07.00). Selama 3 jam bebas pindah BRT ↔ Non-BRT ↔ Mikrotrans tanpa bayar lagi." },
  { ikon: "bus", judul: "Mikrotrans (JAK-xx)", pil: "Rp2.000 / 3 jam", jenis: "opsional", isi: "Tidak lagi Rp0 untuk umum. Jika lanjut naik TransJakarta dalam 3 jam cukup bayar selisih +Rp3.000 (total tetap Rp5.000); sebaliknya dari TJ ke Mikrotrans Rp0 tambahan." },
  { ikon: "rute", judul: "Transjabodetabek (S/D/B)", pil: "Rp10.000 / 3 jam", jenis: "opsional", isi: "Berlaku untuk rute lintas Bodetabek (di luar Transbandara). Sudah mencakup perpindahan ke layanan TransJakarta, MRT Jakarta, maupun LRT Jakarta dalam 3 jam." },
  { ikon: "lapis", judul: "Integrasi Antarmoda DKI", pil: "Rp2.500 + 250/km", jenis: "lokal", isi: "Gabungan TransJakarta/Mikrotrans + MRT Jakarta + LRT Jakarta dihitung per jarak (10 km = Rp5.000, 20 km = Rp7.500), dibatasi maksimal Rp10.000 selama 3 jam." },
  { ikon: "bintang", judul: "Langganan Bulanan (Unlimited)", pil: "Rp200–400 rb", jenis: "lokal", isi: "Paket Intramoda Rp200.000/bulan (unlimited TJ + Mikrotrans) dan Paket Antarmoda Rp400.000/bulan (unlimited TJ + Mikrotrans + MRT + LRT Jakarta)." },
  { ikon: "info", judul: "21 Golongan Gratis & Royaltrans", pil: "Pengecualian", jenis: "luar", isi: "Pemegang KJP Plus, KJMU, lansia, disabilitas, penghuni rusunawa, Kartu Pekerja Jakarta, dll tetap Rp0. Royaltrans tetap layanan premium terpisah (Rp20.000)." },
];

const PRIVASI_RINGKAS: { ikon: NamaIkon; judul: string; sub: string; aksen?: "hijau" | "biru" }[] = [
  { ikon: "lokasi", judul: "GPS di HP", sub: "Tidak disimpan", aksen: "hijau" },
  { ikon: "simpan", judul: "Data lokal", sub: "Di browsermu", aksen: "biru" },
  { ikon: "info", judul: "Independen", sub: "Bukan resmi", aksen: "biru" },
];

const DATA_PRIVASI: { ikon: NamaIkon; judul: string; lencana: string; jenis?: "lokal" | "opsional" | "luar"; isi: string }[] = [
  { ikon: "arahku", judul: "Lokasi GPS", lencana: "Di perangkat", jenis: "lokal", isi: "Diproses lokal untuk stasiun terdekat & Ikuti rute. Tidak pernah dikirim atau disimpan ke server Navo." },
  { ikon: "simpan", judul: "Riwayat, Favorit & Tema", lencana: "Lokal", jenis: "lokal", isi: "Rute tersimpan, riwayat cari, preferensi moda & mode gelap disimpan di browser (localStorage) dan bisa dihapus kapan saja." },
  { ikon: "lonceng", judul: "Notifikasi Cuaca", lencana: "Opsional", jenis: "opsional", isi: "Hanya menyimpan alamat Web Push & ID stasiun pantau selama aktif, lalu dihapus permanen begitu dimatikan." },
  { ikon: "tanya", judul: "Asisten Tanya AI", lencana: "Google Gemini", jenis: "luar", isi: "Pesan yang kamu kirim diteruskan ke Google Gemini untuk menjawab rute. Hindari menulis data pribadi sensitif di chat." },
];

const ATURAN_PAKAI: { angka: string; judul: string; isi: string }[] = [
  { angka: "01", judul: "Layanan sebagaimana adanya", isi: "Navo dirancang membantu perencanaan rute; selalu cek jadwal & tarif terbaru di kanal resmi operator." },
  { angka: "02", judul: "Penggunaan wajar", isi: "Dilarang melakukan scraping otomatis massal, spam, atau penyalahgunaan endpoint API Navo." },
  { angka: "03", judul: "Batas tanggung jawab", isi: "Navo tidak bertanggung jawab atas keterlambatan, gangguan operasional, atau perubahan jadwal/tarif operator." },
];

const LISENSI_DATA: { ikon: NamaIkon; nama: string; lisensi: string; ket: string }[] = [
  { ikon: "bus", nama: "PT Transportasi Jakarta", lisensi: "GTFS CC BY 4.0", ket: "Rute, halte, geometri & frekuensi resmi BRT, Non-BRT, Transjabodetabek, Mikrotrans & Royaltrans" },
  { ikon: "peta", nama: "OpenStreetMap", lisensi: "ODbL 1.0", ket: "Jalur rel kereta, bus Bodetabek & batas wilayah Jabodetabek" },
  { ikon: "lapis", nama: "OpenFreeMap", lisensi: "OpenMapTiles", ket: "Ubin peta dasar terang & gelap" },
  { ikon: "awan", nama: "BMKG", lisensi: "Sumber: BMKG", ket: "Prakiraan & peringatan dini cuaca" },
  { ikon: "cari", nama: "Photon", lisensi: "OSM Geocoder", ket: "Pencarian nama tempat & alamat" },
  { ikon: "kamera", nama: "CCTV Publik", lisensi: "Tautan resmi", ket: "Mengarah langsung ke situs Kemenhub & Pemprov DKI" },
];

export default function Sumber({ onKembali, tabAwal = "tarif" }: { onKembali: () => void; tabAwal?: string }) {
  const [tab, setTab] = useState(tabAwal);
  const [bukaKetentuan, setBukaKetentuan] = useState(false);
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
            <Ikon nama={t.ikon} ukuran={14} /> {t.label}
          </button>
        ))}
      </div>

      <div className="sumber-isi" key={tab}>
        {tab === "tarif" && (
          <>
            <div className="legal-banner">
              <span className="legal-banner-ikon"><Ikon nama="info" ukuran={18} /></span>
              <div>
                <b>Tarif Baru DKI · Mulai 2 Januari 2027 (Pergub 31/2026)</b>
                <p>Tarif flat Rp3.500 & tarif pagi Rp2.000 diganti sistem integrasi 3 jam. Bebas pindah antar-TransJakarta & Mikrotrans tanpa bayar dobel, plus opsi langganan bulanan.</p>
              </div>
            </div>

            <div className="tarif-grid">
              {ATURAN_TARIF.map((a) => (
                <div key={a.moda} className="tarif-kotak">
                  <span className="tarif-kotak-ikon">
                    <Ikon nama={a.moda === "KA Bandara" ? "pesawat" : /Integrasi/.test(a.moda) ? "lapis" : /TransJakarta|Transjabodetabek|Mikrotrans|Royaltrans|Bus Kota/.test(a.moda) ? "bus" : "kereta"} ukuran={18} />
                  </span>
                  <small>{a.moda}</small>
                  <b>{a.harga}</b>
                  <p>{a.rinci}</p>
                </div>
              ))}
            </div>

            <div className="sumber-daftar">
              <h3 className="sumber-subjudul">Cara kerja tarif baru · Pergub DKI 31/2026</h3>
              <ul className="legal-daftar">
                {MEKANISME_PERGUB.map((m) => (
                  <li key={m.judul} className="legal-item">
                    <span className="legal-item-ikon"><Ikon nama={m.ikon} ukuran={18} /></span>
                    <div className="legal-item-isi">
                      <div className="legal-item-atas">
                        <b>{m.judul}</b>
                        <span className={`legal-pil legal-pil--${m.jenis}`}>{m.pil}</span>
                      </div>
                      <p>{m.isi}</p>
                    </div>
                  </li>
                ))}
              </ul>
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
              <p className="catatan-kecil">Kartu yang umum diterima: e-Money Mandiri, Flazz BCA, Brizzi BRI, TapCash BNI, kartu JakLingko, dan KMT (khusus KRL/KA Bandara). Pastikan selalu tap-in dan tap-out dengan kartu yang sama agar tarif integrasi 3 jam terbaca.</p>
            </div>
            <DaftarSumber id="tarif" />
          </>
        )}

        {tab === "jam" && (
          <>
            <BatangJam />
            <DaftarSumber id="jam" />
            <DaftarSumber id="jadwal" judul="Jadwal & perubahan GAPEKA 2026" />
          </>
        )}

        {tab === "peta" && (
          <>
            <DaftarSumber id="peta" judul="Peta & pencarian" />
            <DaftarRelasiOsm />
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

        {tab === "legal" && (
          <div className="legal-susun">
            <div className="legal-ringkas-grid" aria-label="Ringkasan privasi">
              {PRIVASI_RINGKAS.map((p) => (
                <div key={p.judul} className="legal-ringkas-kartu">
                  <span className={`legal-ringkas-ikon${p.aksen === "hijau" ? " legal-ringkas-ikon--hijau" : ""}`}>
                    <Ikon nama={p.ikon} ukuran={18} />
                  </span>
                  <b>{p.judul}</b>
                  <small>{p.sub}</small>
                </div>
              ))}
            </div>

            <div className="legal-banner">
              <span className="legal-banner-ikon"><Ikon nama="waspada" ukuran={18} /></span>
              <div>
                <b>Aplikasi independen · bukan resmi operator</b>
                <p>Navo tidak berafiliasi dengan KAI Commuter, MRT Jakarta, LRT Jakarta/Jabodebek, TransJakarta, maupun pemerintah. Tarif, jadwal, dan waktu tempuh adalah perkiraan.</p>
              </div>
            </div>

            <div className="sumber-daftar">
              <h3 className="sumber-subjudul">Privasi data · UU PDP No. 27/2022</h3>
              <ul className="legal-daftar">
                {DATA_PRIVASI.map((d) => (
                  <li key={d.judul} className="legal-item">
                    <span className="legal-item-ikon"><Ikon nama={d.ikon} ukuran={18} /></span>
                    <div className="legal-item-isi">
                      <div className="legal-item-atas">
                        <b>{d.judul}</b>
                        <span className={`legal-pil legal-pil--${d.jenis ?? "lokal"}`}>{d.lencana}</span>
                      </div>
                      <p>{d.isi}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="sumber-daftar">
              <h3 className="sumber-subjudul">Lisensi & atribusi sumber</h3>
              <ul className="legal-daftar">
                {LISENSI_DATA.map((l) => (
                  <li key={l.nama} className="legal-item legal-item--padat">
                    <span className="legal-item-ikon"><Ikon nama={l.ikon} ukuran={17} /></span>
                    <div className="legal-item-isi">
                      <div className="legal-item-atas">
                        <b>{l.nama}</b>
                        <span className="legal-pil legal-pil--opsional">{l.lisensi}</span>
                      </div>
                      <small>{l.ket}</small>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <section className={`legal-lipat${bukaKetentuan ? " buka" : ""}`}>
              <button type="button" className="legal-lipat-kepala" aria-expanded={bukaKetentuan} onClick={() => setBukaKetentuan((v) => !v)}>
                <span className="legal-item-ikon"><Ikon nama="buku" ukuran={17} /></span>
                <span className="legal-lipat-judul">
                  <b>Syarat & Ketentuan</b>
                  <small>Aturan pemakaian wajar & batas tanggung jawab</small>
                </span>
                <Ikon nama={bukaKetentuan ? "atas" : "bawah"} ukuran={17} />
              </button>
              {bukaKetentuan && (
                <ol className="legal-aturan">
                  {ATURAN_PAKAI.map((a) => (
                    <li key={a.angka}>
                      <span className="legal-angka">{a.angka}</span>
                      <div>
                        <b>{a.judul}</b>
                        <p>{a.isi}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
