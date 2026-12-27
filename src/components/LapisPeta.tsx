"use client";
// Lapisan di atas peta: kartu atas (kembali + sakelar Peta rute / Peta asli) dan kartu mengambang di bawah.
import { useState } from "react";
import { jalurById, stasiunById, halte, jalurRel, jaringan, LABEL_JARINGAN } from "@/lib/jaringan";
import type { PilihanRute } from "@/lib/rute";
import { namaPendek } from "@/lib/skema-tata";
import { RingkasRute } from "./KartuRute";
import PetaStasiun from "./PetaStasiun";
import Ikon from "./Ikon";
import type { Lapisan } from "./Peta";
import { kelompok, DAFTAR_KELOMPOK, LABEL_KELOMPOK } from "@/lib/jadwal";
import { IkonCuaca, KeteranganCuacaPeta, jam } from "./panel/Cuaca";
import type { CuacaTitik } from "@/lib/cuaca";
import type { PropertiWilayah, RingkasWilayah } from "@/lib/wilayah";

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
  lapisan: Lapisan;
  onLapisan: (v: Lapisan) => void;
  bawah?: React.ReactNode;
  onLokasi?: () => void;
  lokasiAktif?: boolean;
  /** lapisan cuaca menyala? */
  cuaca?: boolean;
  onCuaca?: () => void;
  onBukaCuaca?: () => void;
  /** lapisan batas wilayah (GeoJSON) menyala? */
  wilayah?: boolean;
  wilayahMemuat?: boolean;
  wilayahGalat?: boolean;
  daftarKota?: PropertiWilayah[];
  ringkasWilayah?: RingkasWilayah | null;
  cuacaWilayah?: CuacaTitik | null;
  onWilayah?: () => void;
  onPilihWilayah?: (id: string | null) => void;
}) {
  const [lihatSemuaSt, setLihatSemuaSt] = useState(false);
  const [wilayahLaluId, setWilayahLaluId] = useState<string | null>(null);
  const curWilId = props.ringkasWilayah?.wilayah.id ?? null;
  if (curWilId !== wilayahLaluId) {
    setWilayahLaluId(curWilId);
    setLihatSemuaSt(false);
  }
  const s = props.stasiun ? stasiunById(props.stasiun) : null;
  // peta skema hanya kereta; TransJakarta ada di peta asli (bisa dinyalakan)
  const bolehTj = props.mode === "asli";
  // Peta asli: pilih moda dulu (Semua/KRL/MRT/LRT/TJ/KA Bandara), lalu jalurnya. Peta rute (skema) hanya kereta.
  const lapisan: Lapisan = bolehTj ? props.lapisan : "semua";
  const jalurModa = (k: Lapisan) => (k === "semua" ? [] : jaringan.jalur.filter((j) => kelompok(j.id) === k));
  const pilihModa = (k: Lapisan) => {
    const f = props.fokusJalur;
    // jalur yang disorot bukan bagian moda baru, atau moda yang sama diketuk lagi: lepas sorotan
    if (f && (k === "semua" || kelompok(f) !== k || k === lapisan)) props.onFokusJalur(null);
    props.onLapisan(k);
  };
  const barisJalur = bolehTj ? jalurModa(lapisan) : jalurRel;
  return (
    <div className={`lapis-peta lapis-peta--${props.mode}`}>
      <header className="peta-atas">
        {props.onKembali ? <button type="button" className="tombol-ikon" onClick={props.onKembali} aria-label="Kembali"><Ikon nama="kembali" /></button> : <span className="kepala-kosong" />}
        <SakelarPeta mode={props.mode} onMode={props.onMode} />
        {(props.onCuaca || props.onWilayah) ? (
          <div className="peta-aksi-kanan">
            {props.onCuaca && (
              <button type="button" className={`tombol-ikon${props.cuaca ? " aktif" : ""}`} onClick={props.onCuaca} aria-pressed={!!props.cuaca} aria-label="Lapisan cuaca" title="Lapisan cuaca">
                <Ikon nama="hujan" />
              </button>
            )}
            {props.onWilayah && (
              <button type="button" className={`tombol-ikon${props.wilayah ? " aktif" : ""}`} onClick={props.onWilayah} aria-pressed={!!props.wilayah} aria-label="Lapisan wilayah daerah" title="Lapisan wilayah daerah">
                <Ikon nama="lapis" />
              </button>
            )}
          </div>
        ) : <span className="kepala-kosong" />}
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
        ) : props.ringkasWilayah ? (
          <div className="kartu-peta kartu-wilayah" key={props.ringkasWilayah.wilayah.id}>
            <div className="kartu-wilayah-atas">
              <span className="kartu-wilayah-lencana" style={{ background: props.ringkasWilayah.wilayah.warna }} aria-hidden>
                <Ikon nama="lapis" ukuran={18} />
              </span>
              <div className="kartu-peta-teks">
                <b>{props.ringkasWilayah.wilayah.nama}</b>
                <small>
                  {props.ringkasWilayah.wilayah.tingkat === "kecamatan"
                    ? `Kecamatan · ${props.ringkasWilayah.wilayah.indukNama}`
                    : props.ringkasWilayah.wilayah.jenis}
                  {props.ringkasWilayah.stasiunRel || props.ringkasWilayah.halteBus
                    ? ` · ${[
                        props.ringkasWilayah.stasiunRel ? `${props.ringkasWilayah.stasiunRel} stasiun` : "",
                        props.ringkasWilayah.halteBus ? `${props.ringkasWilayah.halteBus} halte` : "",
                      ].filter(Boolean).join(", ")}`
                    : " · Belum ada stasiun"}
                </small>
              </div>
              <button type="button" className="tombol-ikon tombol-ikon--kecil" onClick={() => props.onPilihWilayah?.(null)} aria-label="Tutup detail wilayah">
                <Ikon nama="tutup" ukuran={16} />
              </button>
            </div>
            {props.cuacaWilayah && (props.cuacaWilayah.peringatan || props.cuacaWilayah.kini) && (
              <button type="button" className={`wilayah-cuaca${props.cuacaWilayah.peringatan ? " wilayah-cuaca--waspada" : ""}`}
                onClick={() => props.onBukaCuaca?.()}>
                {props.cuacaWilayah.peringatan
                  ? <><Ikon nama="waspada" ukuran={15} /><span>Peringatan BMKG: {props.cuacaWilayah.peringatan.kejadian.toLowerCase()} s.d. {jam(props.cuacaWilayah.peringatan.sampai)}</span></>
                  : props.cuacaWilayah.kini
                    ? <><IkonCuaca ket={props.cuacaWilayah.kini.ket} waktu={props.cuacaWilayah.kini.waktu} ukuran={15} /><span>{props.cuacaWilayah.kini.suhu}° · {props.cuacaWilayah.kini.ket}{props.cuacaWilayah.hujan && props.cuacaWilayah.hujan !== props.cuacaWilayah.kini ? ` · ${props.cuacaWilayah.hujan.ket.toLowerCase()} ±${jam(props.cuacaWilayah.hujan.waktu)}` : ""}</span></>
                    : null}
                <Ikon nama="maju" ukuran={14} className="wilayah-cuaca-panah" />
              </button>
            )}
            {props.ringkasWilayah.jalur.length > 0 && (
              <div className="wilayah-chip-baris" aria-label="Jalur di wilayah ini">
                {props.ringkasWilayah.jalur.map((idJalur) => {
                  const j = jalurById(idJalur);
                  if (!j) return null;
                  const aktif = props.fokusJalur === j.id;
                  return (
                    <button key={j.id} type="button" className={`wilayah-chip${aktif ? " aktif" : ""}`}
                      onClick={() => props.onFokusJalur(aktif ? null : j.id)}>
                      <i style={{ background: j.warna }} />{j.singkat}
                    </button>
                  );
                })}
              </div>
            )}
            {props.ringkasWilayah.semuaStasiun.length > 0 && (
              lihatSemuaSt ? (
                <div className="wilayah-daftar-stasiun" aria-label="Semua stasiun dan halte di wilayah ini">
                  <div className="wilayah-daftar-kepala">
                    <small>Semua titik ({props.ringkasWilayah.semuaStasiun.length})</small>
                    <button type="button" onClick={() => setLihatSemuaSt(false)}>Ringkas</button>
                  </div>
                  <div className="wilayah-daftar-isi">
                    {props.ringkasWilayah.semuaStasiun.map((st) => (
                      <button key={st.id} type="button" className={`wilayah-stasiun-chip${st.bus ? " wilayah-stasiun-chip--bus" : ""}`} onClick={() => props.onBukaStasiun(st.id)}>
                        {st.bus ? "Halte " : ""}{st.nama}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="wilayah-chip-baris wilayah-chip-baris--stasiun" aria-label="Stasiun di wilayah ini">
                  {props.ringkasWilayah.contohStasiun.map((st) => (
                    <button key={st.id} type="button" className={`wilayah-stasiun-chip${st.bus ? " wilayah-stasiun-chip--bus" : ""}`} onClick={() => props.onBukaStasiun(st.id)}>
                      {st.nama}
                    </button>
                  ))}
                  {props.ringkasWilayah.semuaStasiun.length > props.ringkasWilayah.contohStasiun.length && (
                    <button type="button" className="wilayah-chip" onClick={() => setLihatSemuaSt(true)}>
                      +{props.ringkasWilayah.semuaStasiun.length - props.ringkasWilayah.contohStasiun.length} lainnya
                    </button>
                  )}
                </div>
              )
            )}
          </div>
        ) : props.rute ? (
          <div className="kartu-peta kartu-peta--rute" key="rute">
            <div className="kartu-peta-teks">
              <small className="label-pilihan">{props.rute.label}{props.judulRute ? ` · ${props.judulRute}` : ""}</small>
              <RingkasRute r={props.rute} />
            </div>
            <button type="button" className="tombol-bulat-biru" onClick={props.onDetailRute} aria-label="Detail rute"><Ikon nama="maju" ukuran={20} /></button>
          </div>
        ) : props.cuaca ? (
          <KeteranganCuacaPeta key="cuaca" asli={props.mode === "asli"} onBuka={() => props.onBukaCuaca?.()} />
        ) : props.wilayah ? (
          <div className="legenda-susun" key="wilayah">
            <div className="kartu-peta kartu-wilayah-info">
              <span className="kartu-cuaca-peta-ikon"><Ikon nama="lapis" ukuran={20} /></span>
              <div className="kartu-peta-teks">
                <b>{props.wilayahMemuat ? "Memuat batas wilayah…" : props.wilayahGalat ? "Batas wilayah gagal dimuat" : "Lapisan wilayah Jabodetabek"}</b>
                <small>{props.wilayahGalat ? "Coba matikan lalu nyalakan lagi." : "Ketuk daerah di peta · Perbesar untuk batas kecamatan"}</small>
              </div>
              <button type="button" className="tombol-ikon tombol-ikon--kecil" onClick={props.onWilayah} aria-label="Matikan lapisan wilayah">
                <Ikon nama="tutup" ukuran={16} />
              </button>
            </div>
            {props.daftarKota && props.daftarKota.length > 0 && (
              <div className="legenda" aria-label="Pilih daerah cepat">
                {props.daftarKota.map((k) => (
                  <button key={k.id} type="button" onClick={() => props.onPilihWilayah?.(k.id)}>
                    <i style={{ background: k.warna }} />{k.singkat}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="legenda-susun">
            {bolehTj && (
              <div className="legenda legenda--moda" role="tablist" aria-label="Pilih moda">
                {(["semua", ...DAFTAR_KELOMPOK] as Lapisan[]).map((k) => (
                  <button key={k} type="button" role="tab" aria-selected={lapisan === k}
                    className={lapisan === k ? (props.fokusJalur ? "pilih" : "aktif") : ""} onClick={() => pilihModa(k)}>
                    {k === "semua" ? "Semua" : LABEL_KELOMPOK[k]}
                  </button>
                ))}
              </div>
            )}
            {(!bolehTj || barisJalur.length > 1) && (
              <div className="legenda" role="tablist" aria-label="Sorot jalur">
                {!bolehTj && <button type="button" role="tab" aria-selected={!props.fokusJalur} className={!props.fokusJalur ? "aktif" : ""} onClick={() => props.onFokusJalur(null)}>Semua</button>}
                {barisJalur.map((j) => (
                  <button key={j.id} type="button" role="tab" aria-selected={props.fokusJalur === j.id} className={props.fokusJalur === j.id ? "aktif" : ""} onClick={() => props.onFokusJalur(props.fokusJalur === j.id ? null : j.id)}>
                    <i style={{ background: j.warna }} />{j.singkat}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {props.bawah}
      </div>
    </div>
  );
}
