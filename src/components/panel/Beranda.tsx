"use client";
// Beranda: sapaan, cari, banner status kereta, aksi cepat, rute terakhir, jalur per moda, stasiun transit.
import Image from "next/image";
import { jaringan, jalurById, jalurBus, stasiunById } from "@/lib/jaringan";
import { ringkasan, kelompok, DAFTAR_KELOMPOK, LABEL_KELOMPOK, type Kelompok } from "@/lib/jadwal";
import { waktuWib } from "@/lib/operasional";
import { useKini } from "@/lib/kini";
import { useRiwayat, type TitikLabel } from "@/lib/simpanan";
import { namaPendek } from "@/lib/skema-tata";
import { KartuCuaca } from "./Cuaca";
import { ujungJalur } from "../BarisJalur";
import Ikon, { type NamaIkon } from "../Ikon";
import MaskotNavo from "../MaskotNavo";

const TRANSIT_UTAMA = ["krl-manggarai", "mrt-dukuh-atas-bni", "krl-tanah-abang", "krl-jatinegara", "krl-duri", "krl-jakarta-kota", "lrtjbd-cawang", "krl-kampung-bandan"];

/** Semua jalur di simpul transit: jalur stasiun itu + jalur stasiun lain yang tersambung jalan kaki (mis. Dukuh Atas MRT ↔ BNI City ↔ LRT). */
export function jalurSimpul(id: string) {
  const tetangga = jaringan.transit.flatMap((t) => (t.a === id ? [t.b] : t.b === id ? [t.a] : []));
  // kereta saja: halte TJ di sekitar stasiun tidak ikut jadi titik warna
  return [...new Set([id, ...tetangga].flatMap((x) => stasiunById(x)?.jalur ?? []))].filter((j) => !jalurBus(jalurById(j)!));
}

function sapaan(kini: Date | null) {
  if (!kini) return "Halo";
  const jam = waktuWib(kini).jam;
  return jam < 4 ? "Selamat malam" : jam < 11 ? "Selamat pagi" : jam < 15 ? "Selamat siang" : jam < 18 ? "Selamat sore" : "Selamat malam";
}

/** Satu baris per moda (KRL, MRT, LRT, TJ, KA Bandara). Ringkasan isinya: nama jalur, atau ujung-ujungnya bila cuma satu. */
const MODA = DAFTAR_KELOMPOK.map((k) => {
  const jalur = jaringan.jalur.filter((j) => kelompok(j.id) === k);
  const nama = k === "tj" ? [] : jalur.map((j) => (k === "lrt" && j.jaringan === "LRTJ" ? "Jakarta" : j.singkat));
  const ket = jalur.length === 1 ? ujungJalur(jalur[0].id)
    : k === "tj" ? `${jalur.length} koridor & rute`
    : `${jalur.length} jalur · ${nama.slice(0, 3).join(", ")}${nama.length > 3 ? ", …" : ""}`;
  return { k, jalur, ket };
});

const duaDigit = (n: number) => String(n).padStart(2, "0");

/** Banner status kereta + maskot (tidur kalau belum/tidak ada kereta); ketuk untuk membuka Jadwal. */
function Banner({ kini, onJadwal }: { kini: Date | null; onJadwal: () => void }) {
  const r = kini ? ringkasan(kini) : null;
  const w = kini ? waktuWib(kini) : null;
  return (
    <button type="button" className="b-banner" onClick={onJadwal} aria-label={r ? `${r.judul}. ${r.keterangan}. Lihat jadwal` : "Lihat jadwal"}>
      <span className="b-banner-teks">
        <small>Sekarang{w && ` · ${duaDigit(w.jam)}.${duaDigit(w.menit)} WIB`}</small>
        <b>{r?.singkat.judul ?? "Memuat…"}</b>
        <small>{r?.singkat.keterangan ?? " "}</small>
        <span className="b-banner-tombol">Lihat jadwal</span>
      </span>
      <MaskotNavo className="b-banner-maskot" tidur={r?.buka === 0} />
    </button>
  );
}

export default function Beranda(props: {
  onCari: () => void;
  onRute: (asal: TitikLabel | null, tujuan: TitikLabel) => void;
  onJalur: (id: string) => void;
  onModa: (k: Kelompok) => void;
  onStasiun: (id: string) => void;
  onTanya: () => void;
  onPetaRute: () => void;
  onTerdekat: () => void;
  onTarif: () => void;
  onJadwal: () => void;
  onCuaca: () => void;
  onSumber: () => void;
}) {
  const kini = useKini();
  const [riwayat] = useRiwayat();

  const aksiCepat: { label: string; ikon: NamaIkon; aksi: () => void }[] = [
    { label: "Tanya AI", ikon: "tanya", aksi: props.onTanya },
    { label: "Terdekat", ikon: "arahku", aksi: props.onTerdekat },
    { label: "Peta rute", ikon: "peta", aksi: props.onPetaRute },
    { label: "Tarif", ikon: "info", aksi: props.onTarif },
  ];

  return (
    <div className="isi isi--beranda">
      <header className="b-kepala">
        <Image className="b-logo" src="/icon-192.png" alt="Navo" width={46} height={46} priority />
        <div className="b-sapa">
          <small>{sapaan(kini)}</small>
          <b>Mau ke mana hari ini?</b>
        </div>
      </header>

      <button type="button" className="b-cari" onClick={props.onCari}>
        <Ikon nama="cari" ukuran={19} />
        <span>Cari stasiun atau tempat tujuan</span>
        <span className="b-cari-aksi"><Ikon nama="rute" ukuran={18} /></span>
      </button>

      <Banner kini={kini} onJadwal={props.onJadwal} />

      <KartuCuaca onBuka={props.onCuaca} />

      <nav className="aksi-cepat" aria-label="Aksi cepat">
        {aksiCepat.map((a) => (
          <button key={a.label} type="button" onClick={a.aksi}>
            <span><Ikon nama={a.ikon} ukuran={22} /></span>
            {a.label}
          </button>
        ))}
      </nav>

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
        <h2 className="judul-seksi">Jalur</h2>
        <ul className="jd-daftar">
          {MODA.map(({ k, jalur, ket }) => (
            <li key={k}>
              <button type="button" className="jd-baris" onClick={() => (jalur.length === 1 ? props.onJalur(jalur[0].id) : props.onModa(k))}>
                <span className="moda-titik" aria-hidden>{jalur.slice(0, 4).map((j) => <i key={j.id} style={{ background: j.warna }} />)}</span>
                <span className="jd-teks"><b>{LABEL_KELOMPOK[k]}</b><small>{ket}</small></span>
                <Ikon nama="maju" ukuran={16} className="jd-panah" />
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="seksi">
        <h2 className="judul-seksi">Stasiun transit</h2>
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
