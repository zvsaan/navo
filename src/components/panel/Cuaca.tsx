"use client";
// Cuaca & banjir: kartu kecil di Beranda, halaman /cuaca, dan satu baris info di halaman Rute.
// Sumber: prakiraan & peringatan dini BMKG, tinggi muka air Posko Banjir DSDA DKI.
import { useEffect, useState } from "react";
import {
  jenisCuaca, slotKini, hujanBerikut, wilayahTerdekat, cuacaRute, cuacaDi, urutTerdekat, jamWib, pintuUtama, stasiunTerdampak,
  daerahPeringatan as daerah, LABEL_SIAGA, type PintuAir, type Wilayah, type Titik,
} from "@/lib/cuaca";
import { useRiwayat } from "@/lib/simpanan";
import { koordinatTitik } from "@/lib/rute";
import { useCuaca } from "@/lib/cuaca-klien";
import { useKini } from "@/lib/kini";
import { stasiunById } from "@/lib/jaringan";
import { namaPendek } from "@/lib/skema-tata";
import type { PilihanRute } from "@/lib/rute";
import type { Opsi } from "@/lib/keberangkatan";
import Ikon, { type NamaIkon } from "../Ikon";
import Kepala from "../Kepala";
import { DaftarSumber } from "./Sumber";
import { kirimTes, matikan, nyalakan, stasiunSaatIni, statusNotif, type StatusNotif } from "@/lib/notif-klien";

export const jam = jamWib;

const malam = (ms: number) => { const h = new Date(ms + 7 * 3_600_000).getUTCHours(); return h >= 18 || h < 5; };

function namaIkon(ket: string, waktu?: number): NamaIkon {
  const j = jenisCuaca(ket);
  const gelap = waktu !== undefined && malam(waktu);
  if (j === "cerah") return gelap ? "bulan" : "cerah";
  if (j === "berawan") return /cerah/i.test(ket) && !gelap ? "berawan" : "awan";
  return j === "lebat" ? "hujan" : j;
}
export function IkonCuaca({ ket, waktu, ukuran = 22 }: { ket: string; waktu?: number; ukuran?: number }) {
  const j = jenisCuaca(ket);
  const kelas = j === "cerah" && waktu !== undefined && malam(waktu) ? "malam" : j;
  return <span className={`cuaca-ikon cuaca-ikon--${kelas}`}><Ikon nama={namaIkon(ket, waktu)} ukuran={ukuran} /></span>;
}

function Status({ s }: { s: PintuAir["status"] }) {
  return <span className={`pa-status pa-status--${s}`}>{LABEL_SIAGA[s]}</span>;
}
const singkatPintu = (n: string) => n.replace(/^(Bendung|P\.A\.|P\.S\.|PS\.|Pompa|Rumah Pompa)\s+/, "");

const daftarNama = (n: string[], maks: number) => n.slice(0, maks).join(", ") + (n.length > maks ? `, +${n.length - maks} lainnya` : "");

const JAKARTA_PUSAT: Titik = { lat: -6.1754, lon: 106.8272 };

/** Lokasi acuan cuaca: GPS kalau izinnya SUDAH diberikan (tidak memunculkan permintaan izin),
 *  kalau tidak asal rute terakhir, kalau belum ada juga Jakarta Pusat. */
let gpsTerakhir: Titik | null = null;
export function useTitikCuaca(): { titik: Titik; asal: "gps" | "riwayat" | null; nama?: string } {
  const [riwayat] = useRiwayat();
  const [gps, aturGps] = useState<Titik | null>(gpsTerakhir);
  useEffect(() => {
    let batal = false;
    navigator.permissions?.query({ name: "geolocation" as PermissionName }).then((izin) => {
      if (izin.state !== "granted" || batal) return;
      navigator.geolocation.getCurrentPosition((p) => {
        gpsTerakhir = { lat: p.coords.latitude, lon: p.coords.longitude };
        if (!batal) aturGps(gpsTerakhir);
      }, () => {}, { maximumAge: 10 * 60_000, timeout: 10_000 });
    }).catch(() => {});
    return () => { batal = true; };
  }, []);
  if (gps) return { titik: gps, asal: "gps" };
  if (riwayat[0]) { const [lon, lat] = koordinatTitik(riwayat[0].asal); return { titik: { lat, lon }, asal: "riwayat", nama: riwayat[0].asal.label }; }
  return { titik: JAKARTA_PUSAT, asal: null };
}

// ---------- Beranda ----------

/** Ringkasan cuaca untuk slide kedua banner Beranda. null bila data belum ada. */
export function useRingkasCuaca() {
  const { data } = useCuaca();
  const kini = useKini()?.getTime() ?? null;
  const { titik } = useTitikCuaca();
  if (!data || kini === null || (!data.wilayah.length && !data.pintuAir.length)) return null;
  const w = wilayahTerdekat(titik, data.wilayah);
  const s = w ? slotKini(w, kini) : null;
  const h = w ? hujanBerikut(w, kini, 6) : null;
  // hanya peringatan yang mengenai stasiun; yang jauh (mis. Lebak selatan) cukup di halaman Cuaca
  const p = data.peringatan.find((x) => x.mulai - 3_600_000 <= kini && kini < x.sampai && stasiunTerdampak(x).length > 0);
  const utama = pintuUtama(data.pintuAir);
  const siaga = Math.min(...utama.map((u) => u.status || 9));
  const pintu = utama.length
    ? `Pintu air ${siaga === 9 ? "normal" : LABEL_SIAGA[siaga as PintuAir["status"]]} · ${singkatPintu(utama[0].nama)} ${utama[0].tinggi} cm`
    : "";
  const tempat = w ? w.nama.split(",")[0] : "Jabodetabek";
  if (p) return {
    s, tempat, waspada: true, atas: "Peringatan dini BMKG", judul: p.kejadian,
    info: `Sampai ${jam(p.sampai)} · dekat ${daftarNama(stasiunTerdampak(p), 2)}`,
  };
  return {
    s, tempat, waspada: false, atas: `Cuaca · ${tempat}`, judul: s ? `${s.suhu}° · ${s.ket}` : "Cuaca & banjir",
    info: h && h !== s ? `${h.ket.charAt(0)}${h.ket.slice(1).toLowerCase()} sekitar ${jam(h.waktu)}`
      : pintu || "Tidak ada peringatan BMKG",
  };
}
export type RingkasCuaca = NonNullable<ReturnType<typeof useRingkasCuaca>>;

/** Slide cuaca di banner Beranda: suhu & kondisi sekarang, satu baris info, ikon cuaca besar. */
export function SlideCuaca({ r, onBuka }: { r: RingkasCuaca; onBuka: () => void }) {
  const { s } = r;
  return (
    <button type="button" className={`b-cuaca ${r.waspada ? "b-cuaca--waspada" : ""}`} onClick={onBuka}
      aria-label={`${r.atas}: ${r.judul}. ${r.info}. Lihat cuaca`}>
      <span className="b-banner-teks">
        <small>{r.atas}</small>
        <b>{r.judul}</b>
        <small className="b-cuaca-info">{r.info}</small>
        <span className="b-banner-tombol">Lihat cuaca</span>
      </span>
      <span className="b-cuaca-ikon">
        {r.waspada ? <span className="cuaca-ikon cuaca-ikon--petir"><Ikon nama="petir" ukuran={46} /></span>
          : s ? <IkonCuaca ket={s.ket} waktu={s.waktu} ukuran={46} /> : <Ikon nama="awan" ukuran={46} />}
      </span>
    </button>
  );
}

// ---------- Stasiun ----------

/** Satu kartu di halaman stasiun: cuaca sekarang + hujan berikutnya, atau peringatan dini bila stasiun ada di areanya. */
export function CuacaStasiun({ titik, onBuka }: { titik: Titik; onBuka: () => void }) {
  const { data } = useCuaca();
  const kini = useKini()?.getTime() ?? null;
  const c = data && kini !== null ? cuacaDi(titik, data, kini) : null;
  if (!c) return null;
  const { wilayah: w, kini: s, hujan: h, peringatan: p } = c;
  const sekarang = s ? `${s.suhu}° · ${s.ket}` : "";
  return (
    <button type="button" className={`kartu-aksi kartu-aksi--lunak cuaca-stasiun ${p ? "cuaca-stasiun--waspada" : ""}`} onClick={onBuka}>
      <span className="kartu-aksi-ikon">{p ? <Ikon nama="waspada" ukuran={18} /> : s ? <IkonCuaca ket={s.ket} waktu={s.waktu} ukuran={18} /> : <Ikon nama="awan" ukuran={18} />}</span>
      <span>
        <b>{p ? `Peringatan BMKG: ${p.kejadian.toLowerCase()}` : sekarang || "Cuaca"}</b>
        <small>
          {p ? `Sampai ${jam(p.sampai)}${sekarang ? ` · sekarang ${sekarang.toLowerCase()}` : ""}`
            : h && h !== s ? `${h.ket} ±${jam(h.waktu)} · BMKG ${w!.nama}`
            : `Prakiraan BMKG · ${w!.nama}`}
        </small>
      </span>
      <Ikon nama="maju" ukuran={16} className="jd-panah" />
    </button>
  );
}

// ---------- Rute ----------

export function InfoCuacaRute({ r, opsi, sekarang }: { r: PilihanRute; opsi: Opsi | null; sekarang: number }) {
  const { data } = useCuaca();
  const kini = useKini()?.getTime() ?? null;
  const naik = r.langkah.filter((l) => l.jenis === "naik");
  if (!data || kini === null || !naik.length) return null;
  const awal = naik[0], akhir = naik[naik.length - 1];
  if (awal.jenis !== "naik" || akhir.jenis !== "naik") return null;
  const a = stasiunById(awal.stasiun[0]), b = stasiunById(akhir.stasiun[akhir.stasiun.length - 1]);
  if (!a || !b) return null;
  const pergi = kini + ((opsi ? opsi.berangkat : sekarang) - sekarang) * 60_000;
  const tiba = opsi ? kini + (opsi.tiba - sekarang) * 60_000 : pergi + r.menit * 60_000;
  const c = cuacaRute([{ ...a, nama: namaPendek(a.nama), waktu: pergi, saat: "berangkat" }, { ...b, nama: namaPendek(b.nama), waktu: tiba, saat: "tiba" }], data);
  if (!c) return null;
  return (
    <p className={`cuaca-rute ${c.jenis === "peringatan" ? "cuaca-rute--waspada" : ""}`}>
      {c.jenis === "peringatan"
        ? <><Ikon nama="waspada" ukuran={16} /><span>Peringatan BMKG: {c.kejadian.toLowerCase()} di sekitar {c.tempat} sampai {jam(c.sampai)}</span></>
        : <><IkonCuaca ket={c.ket} ukuran={16} /><span>Prakiraan {c.ket.toLowerCase()} di sekitar {c.tempat} {c.saatItu ? `saat kamu ${c.saat}` : `±${jam(c.waktu)}`} (BMKG)</span></>}
    </p>
  );
}

// ---------- Notifikasi ----------

function KartuNotif() {
  const [status, aturStatus] = useState<StatusNotif>("memuat");
  const [jumlah, aturJumlah] = useState(0);
  const [sibuk, aturSibuk] = useState(false);
  const [galat, aturGalat] = useState("");
  const [tes, aturTes] = useState<"" | "kirim" | "terkirim">("");
  useEffect(() => {
    statusNotif().then((s) => { aturStatus(s); aturJumlah(stasiunSaatIni().length); }).catch(() => aturStatus("tidak-didukung"));
  }, []);
  const ganti = (f: () => Promise<StatusNotif>) => {
    aturSibuk(true); aturGalat("");
    f().then(aturStatus).catch((e: Error) => aturGalat(e.message || "Gagal. Coba lagi.")).finally(() => aturSibuk(false));
  };
  if (status === "memuat") return null;
  const pesan: Partial<Record<StatusNotif, string>> = {
    "tidak-didukung": "Browser ini belum mendukung notifikasi.",
    "pasang-dulu": "Di iPhone, notifikasi bisa dipakai setelah Navo dipasang: ketuk Bagikan → Tambah ke Layar Utama, lalu buka Navo dari sana.",
    ditolak: "Izin notifikasi ditolak. Izinkan lagi dari pengaturan situs di browser.",
  };
  const aktif = status === "aktif";
  return (
    <div className="cw-notif">
      <span className={`cw-notif-ikon ${aktif ? "cw-notif-ikon--aktif" : ""}`}><Ikon nama="lonceng" ukuran={20} /></span>
      <span className="jd-teks cw-notif-teks">
        <b>{aktif ? "Notifikasi aktif" : "Notifikasi peringatan"}</b>
        <small>
          {pesan[status] ?? (jumlah
            ? `BMKG untuk ${jumlah} stasiun di rute & tersimpanmu · tidak dikirim 22.00–05.00`
            : "Simpan rute atau stasiun dulu, supaya Navo tahu stasiun mana yang dipantau.")}
        </small>
        {galat && <small className="cw-notif-galat">{galat}</small>}
        {aktif && (
          <button type="button" className="cw-notif-tes" disabled={tes === "kirim"} onClick={() => {
            aturTes("kirim"); aturGalat("");
            kirimTes().then(() => aturTes("terkirim")).catch((e: Error) => { aturTes(""); aturGalat(e.message); });
          }}>
            {tes === "kirim" ? "Mengirim…" : tes === "terkirim" ? "Terkirim, cek notifikasimu" : "Kirim notif tes"}
          </button>
        )}
      </span>
      {(status === "mati" || aktif) && (
        <button type="button" className={`cw-notif-tombol ${aktif ? "cw-notif-tombol--garis" : ""}`} disabled={sibuk || (!aktif && !jumlah)}
          onClick={() => ganti(aktif ? matikan : nyalakan)}>
          {sibuk ? (aktif ? "…" : "Menyiapkan…") : aktif ? "Matikan" : "Nyalakan"}
        </button>
      )}
    </div>
  );
}

// ---------- Halaman ----------

function BarisWilayah({ w, kini }: { w: Wilayah; kini: number }) {
  const s = slotKini(w, kini);
  const lanjut = w.slot.filter((x) => x.waktu > (s?.waktu ?? kini)).slice(0, 3);
  return (
    <li className="cw-baris">
      <div className="cw-kini">
        {s ? <IkonCuaca ket={s.ket} waktu={s.waktu} ukuran={24} /> : <span className="cuaca-ikon" />}
        <span className="jd-teks"><b>{w.nama}</b><small>{s ? `${s.suhu}° · ${s.ket}` : w.kota}</small></span>
      </div>
      <ol className="cw-lanjut" aria-label={`Prakiraan ${w.nama}`}>
        {lanjut.map((x) => (
          <li key={x.waktu} title={x.ket}>
            <small>{jam(x.waktu)}</small>
            <IkonCuaca ket={x.ket} waktu={x.waktu} ukuran={18} />
            <small>{x.suhu}°</small>
          </li>
        ))}
      </ol>
    </li>
  );
}

function BarisPintu({ p, kini }: { p: PintuAir; kini: number }) {
  const lama = kini - p.waktu > 6 * 3_600_000;
  return (
    <li className="pa-baris">
      <span className="jd-teks">
        <b>{p.nama}</b>
        <small>{p.sungai} · {lama ? "data lama, " : ""}{jam(p.waktu)}</small>
      </span>
      <span className="pa-angka">
        {p.arah && <Ikon nama={p.arah === "naik" ? "atas" : "bawah"} ukuran={14} />}
        <b>{p.tinggi}</b><small>cm</small>
      </span>
      <Status s={p.status} />
    </li>
  );
}

export default function Cuaca({ onKembali }: { onKembali: () => void }) {
  const { data, galat } = useCuaca();
  const kini = useKini()?.getTime() ?? null;
  const [semua, aturSemua] = useState(false);
  const [semuaWilayah, aturSemuaWilayah] = useState(false);
  const acuan = useTitikCuaca();

  if (!data || kini === null) {
    return (
      <div className="isi">
        <Kepala judul="Cuaca & banjir" onKembali={onKembali} />
        <div className="kosong"><p>{galat ? "Data cuaca sedang tidak bisa diambil. Coba lagi sebentar." : "Memuat cuaca…"}</p></div>
      </div>
    );
  }

  const aktif = data.peringatan.filter((p) => p.sampai > kini);
  const dekat = aktif.filter((p) => stasiunTerdampak(p).length > 0);
  const jauh = aktif.filter((p) => !dekat.includes(p));
  const wilayah = urutTerdekat(acuan.titik, data.wilayah);
  const tampilWilayah = semuaWilayah ? wilayah : wilayah.slice(0, 3);
  const utama = pintuUtama(data.pintuAir);
  const lain = data.pintuAir.filter((p) => !utama.includes(p)).sort((a, b) => (a.status || 9) - (b.status || 9));
  const tampilLain = semua ? lain : lain.filter((p) => p.status > 0);

  const judulHalaman = data.pintuAir.length > 0 ? "Cuaca & banjir" : "Cuaca";

  return (
    <div className="isi">
      <Kepala judul={judulHalaman} onKembali={onKembali} />

      {aktif.length > 0 && (
        <section className="seksi">
          <h2 className="judul-seksi">Peringatan dini</h2>
          {dekat.map((p) => (
            <div key={p.id} className="cw-waspada">
              <p className="cw-waspada-judul"><Ikon nama="waspada" ukuran={18} /><b>{p.kejadian}</b></p>
              <p>{p.mulai > kini ? `Mulai ${jam(p.mulai)}, ` : ""}sampai {jam(p.sampai)} WIB</p>
              <p className="cw-waspada-st">Dekat stasiun {daftarNama(stasiunTerdampak(p), 8)}</p>
              <a className="tautan-sumber" href={p.tautan} target="_blank" rel="noreferrer">Detail BMKG <Ikon nama="luar" ukuran={14} /></a>
            </div>
          ))}
          {jauh.length > 0 && (
            <p className="catatan-kecil">
              {dekat.length ? "Juga ada" : "Ada"} peringatan di {[...new Set(jauh.map(daerah))].join(", ")}, tapi jauh dari stasiun.{" "}
              {jauh.map((p, i) => <a key={p.id} href={p.tautan} target="_blank" rel="noreferrer">{i ? " · " : ""}Detail {daerah(p)}</a>)}
            </p>
          )}
        </section>
      )}

      <KartuNotif />

      {data.wilayah.length > 0 && (
        <section className="seksi">
          <div className="cw-kepala">
            <h2 className="judul-seksi">Prakiraan</h2>
            <small>{acuan.asal === "gps" ? "terdekat dari lokasimu" : acuan.asal === "riwayat" ? `terdekat dari ${acuan.nama}` : "mulai dari Jakarta Pusat"}</small>
          </div>
          <ul className="cw-daftar">{tampilWilayah.map((w) => <BarisWilayah key={w.id} w={w} kini={kini} />)}</ul>
          {wilayah.length > 3 && (
            <button type="button" className="tombol-lunak" onClick={() => aturSemuaWilayah(!semuaWilayah)}>
              {semuaWilayah ? "Ringkas" : `Semua wilayah (${wilayah.length})`}
            </button>
          )}
        </section>
      )}

      {data.pintuAir.length > 0 && (
        <section className="seksi">
          <h2 className="judul-seksi">Tinggi muka air</h2>
          <ul className="cw-daftar">
            {utama.map((p) => <BarisPintu key={p.nama} p={p} kini={kini} />)}
            {tampilLain.map((p) => <BarisPintu key={p.nama} p={p} kini={kini} />)}
          </ul>
          {lain.length > tampilLain.length || semua ? (
            <button type="button" className="tombol-lunak" onClick={() => aturSemua(!semua)}>
              {semua ? "Ringkas" : `Semua pos (${data.pintuAir.length})`}
            </button>
          ) : null}
        </section>
      )}

      <p className="catatan-kecil">
        Sumber: BMKG — prakiraan per 3 jam; tiap stasiun memakai wilayah prakiraan terdekat.{data.pintuAir.length > 0 ? " Siaga 3 = waspada, Siaga 1 = paling tinggi." : ""}
        {" "}Diperbarui {jam(data.diambil)} WIB.
      </p>
      <DaftarSumber id="cuaca" judul="Sumber" />
    </div>
  );
}

// ---------- Peta ----------

/** Kartu di bawah peta saat lapisan cuaca menyala; ketuk untuk membuka halaman Cuaca. */
export function KeteranganCuacaPeta({ asli, onBuka }: { asli: boolean; onBuka: () => void }) {
  const { data, galat } = useCuaca();
  const kini = useKini()?.getTime() ?? null;
  if (!data || kini === null) return <div className="kartu-peta kartu-cuaca-peta"><small>{galat ? "Data cuaca tidak bisa diambil." : "Memuat cuaca…"}</small></div>;
  const aktif = data.peringatan.filter((p) => p.sampai > kini && stasiunTerdampak(p).length > 0);
  const siaga = data.pintuAir.filter((p) => p.status > 0).length;
  const sampai = Math.max(...aktif.map((p) => p.sampai));
  return (
    <button type="button" className="kartu-peta kartu-cuaca-peta" onClick={onBuka}>
      <span className={`kartu-cuaca-peta-ikon ${aktif.length ? "kartu-cuaca-peta-ikon--waspada" : ""}`}><Ikon nama={aktif.length ? "waspada" : "awan"} ukuran={20} /></span>
      <span className="kartu-peta-teks">
        <b>{aktif.length ? `Peringatan BMKG sampai ${jam(sampai)}` : "Tidak ada peringatan BMKG"}</b>
        <small>
          {aktif.length ? (asli ? "Area merah muda" : "Stasiun bertanda merah muda") : asli ? "Prakiraan cuaca · Sumber: BMKG" : "Detail cuaca BMKG ada di Peta asli"}
          {asli && data.pintuAir.length > 0 ? ` · ${siaga ? `${siaga} pintu air siaga` : "pintu air normal"}` : ""}
        </small>
      </span>
      <span className="tombol-bulat-biru" aria-hidden><Ikon nama="maju" ukuran={20} /></span>
    </button>
  );
}
