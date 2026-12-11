"use client";
// Cuaca & banjir: kartu kecil di Beranda, halaman /cuaca, dan satu baris info di halaman Rute.
// Sumber: prakiraan & peringatan dini BMKG, tinggi muka air Posko Banjir DSDA DKI.
import { useEffect, useState } from "react";
import { jenisCuaca, peringatanDi, slotKini, hujanBerikut, wilayahTerdekat, cuacaRute, cuacaDi, urutTerdekat, type PintuAir, type Peringatan, type Wilayah, type Titik } from "@/lib/cuaca";
import { useRiwayat } from "@/lib/simpanan";
import { koordinatTitik } from "@/lib/rute";
import { useCuaca } from "@/lib/cuaca-klien";
import { useKini } from "@/lib/kini";
import { stasiunRel, stasiunById } from "@/lib/jaringan";
import { namaPendek } from "@/lib/skema-tata";
import type { PilihanRute } from "@/lib/rute";
import type { Opsi } from "@/lib/keberangkatan";
import Ikon, { type NamaIkon } from "../Ikon";
import Kepala from "../Kepala";
import { DaftarSumber } from "./Sumber";

const dua = (n: number) => String(n).padStart(2, "0");
export function jam(ms: number) {
  const w = new Date(ms + 7 * 3_600_000);
  return `${dua(w.getUTCHours())}.${dua(w.getUTCMinutes())}`;
}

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

const LABEL_STATUS = ["Normal", "Siaga 1", "Siaga 2", "Siaga 3"] as const;
function Status({ s }: { s: PintuAir["status"] }) {
  return <span className={`pa-status pa-status--${s}`}>{LABEL_STATUS[s]}</span>;
}

/** Pintu air utama Ciliwung (hulu → hilir), yang paling sering dipantau warga. */
const UTAMA = ["Katulampa", "Depok", "Manggarai"];
const pintuUtama = (d: PintuAir[]) => UTAMA.map((n) => d.find((p) => p.nama.includes(n))).filter((p): p is PintuAir => !!p);
const singkatPintu = (n: string) => n.replace(/^(Bendung|P\.A\.|P\.S\.|PS\.|Pompa|Rumah Pompa)\s+/, "");

/** Stasiun KRL/MRT/LRT di dalam poligon peringatan (disimpan per peringatan; poligonnya tidak berubah). */
const terdampak = new Map<string, string[]>();
function stasiunTerdampak(p: Peringatan) {
  let st = terdampak.get(p.id);
  if (!st) {
    st = [...new Set(stasiunRel.filter((s) => peringatanDi(s, [p], 0)).map((s) => namaPendek(s.nama)))];
    terdampak.set(p.id, st);
  }
  return st;
}
const daftarNama = (n: string[], maks: number) => n.slice(0, maks).join(", ") + (n.length > maks ? `, +${n.length - maks} lainnya` : "");
/** "Hujan Lebat disertai Petir di Banten" → "Banten" */
const daerah = (p: Peringatan) => p.judul.match(/ di (.+)$/)?.[1] ?? "";
const labelWilayah = (w: Wilayah) => (w.nama.includes(",") || w.nama.includes(w.kota) ? w.nama : `${w.nama} · ${w.kota}`);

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

export function KartuCuaca({ onBuka }: { onBuka: () => void }) {
  const { data } = useCuaca();
  const kini = useKini()?.getTime() ?? null;
  const { titik } = useTitikCuaca();
  if (!data || kini === null || (!data.wilayah.length && !data.pintuAir.length)) return null;
  const w = wilayahTerdekat(titik, data.wilayah);
  const s = w && slotKini(w, kini);
  const h = w && hujanBerikut(w, kini, 6);
  // hanya peringatan yang mengenai stasiun; yang jauh (mis. Lebak selatan) cukup di halaman Cuaca
  const p = data.peringatan.find((x) => x.mulai - 3_600_000 <= kini && kini < x.sampai && stasiunTerdampak(x).length > 0);
  const utama = pintuUtama(data.pintuAir);
  const siaga = Math.min(...utama.map((u) => u.status || 9));

  return (
    <button type="button" className="cuaca-kartu" onClick={onBuka} aria-label="Cuaca dan banjir">
      {s && w && (
        <span className="cuaca-kartu-atas">
          <IkonCuaca ket={s.ket} waktu={s.waktu} ukuran={26} />
          <span className="jd-teks">
            <b>{s.suhu}° · {s.ket}</b>
            <small>{labelWilayah(w)}{h && h !== s ? ` · ${h.ket.toLowerCase()} ±${jam(h.waktu)}` : ""}</small>
          </span>
          <Ikon nama="maju" ukuran={16} className="jd-panah" />
        </span>
      )}
      {p && (
        <span className="cuaca-kartu-waspada">
          <Ikon nama="waspada" ukuran={16} />
          <span>Peringatan BMKG: {p.kejadian.toLowerCase()} dekat {daftarNama(stasiunTerdampak(p), 3)} sampai {jam(p.sampai)}</span>
        </span>
      )}
      {utama.length > 0 && (
        <span className="cuaca-kartu-pintu">
          <Ikon nama="air" ukuran={16} />
          <span className="cuaca-kartu-pintu-isi">{utama.map((u) => `${singkatPintu(u.nama)} ${u.tinggi}`).join(" · ")} cm</span>
          <Status s={(siaga === 9 ? 0 : siaga) as PintuAir["status"]} />
        </span>
      )}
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

  return (
    <div className="isi">
      <Kepala judul="Cuaca & banjir" onKembali={onKembali} />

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
        Prakiraan per 3 jam dari BMKG; tiap stasiun memakai wilayah prakiraan terdekat. Siaga 3 = waspada, Siaga 1 = paling tinggi.
        Diperbarui {jam(data.diambil)} WIB.
      </p>
      <DaftarSumber id="cuaca" judul="Sumber" />
    </div>
  );
}
