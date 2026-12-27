"use client";
// Perencana rute: Dari/Ke, pilihan rute (tercepat / sedikit transit / alternatif), timeline, ikuti perjalanan.
import { useState } from "react";
import type { PengingatTurun, PilihanRute, PrefRute } from "@/lib/rute";
import type { Opsi } from "@/lib/keberangkatan";
import { jalurById, jenisBus, INFO_JENIS_BUS } from "@/lib/jaringan";
import { hitungTarif, rupiah } from "@/lib/tarif";
import { WAKTU_SEKARANG, type RencanaWaktu } from "@/lib/operasional";
import PreferensiRute from "../PreferensiRute";
import { useRuteFavorit, samaTitik, type TitikLabel } from "@/lib/simpanan";
import KotakCari from "../KotakCari";
import { KartuJam, KartuTarif, RingkasRute, TimelineRute } from "../KartuRute";
import Ikon from "../Ikon";
import Kepala from "../Kepala";
import { PilihJam, useJadwal } from "../KartuJadwal";
import { InfoCuacaRute } from "./Cuaca";

export default function PanelRute(props: {
  asal: TitikLabel | null;
  tujuan: TitikLabel | null;
  onAsal: (t: TitikLabel | null) => void;
  onTujuan: (t: TitikLabel | null) => void;
  onTukar: () => void;
  pilihan: PilihanRute[];
  aktif: number;
  pref: PrefRute;
  onPref: (p: PrefRute) => void;
  rencanaWaktu: RencanaWaktu;
  onRencanaWaktu: (w: RencanaWaktu) => void;
  waktuBerangkat?: Date;
  onAktif: (i: number) => void;
  fokusKe?: boolean;
  ikuti: boolean;
  onIkuti: () => void;
  galatIkuti: string;
  lewat: Set<string>;
  dekat: string | null;
  pengingat?: PengingatTurun | null;
  onStasiun: (id: string) => void;
  onKembali: () => void;
  onPeta: () => void;
  onSumber: () => void;
}) {
  const [favRute, aturFavRute] = useRuteFavorit();
  const { asal, tujuan, pilihan, aktif } = props;
  const r = pilihan[aktif];
  const pakaiKereta = !!r?.langkah.some((l) => l.jenis === "naik");
  const sudahFav = asal && tujuan && favRute.some((f) => samaTitik(f.asal, asal) && samaTitik(f.tujuan, tujuan));
  const lengkap = asal && tujuan;
  // jam berangkat yang dipilih (menit); kalau keretanya sudah lewat / rute berganti, pakai kereta berikutnya
  const terjadwal = props.rencanaWaktu.mode === "jadwal";
  const jadwal = useJadwal(r, terjadwal ? props.waktuBerangkat : null);
  const [pilihMenit, aturPilihMenit] = useState<number | null>(null);
  const [ruteLalu, aturRuteLalu] = useState(r);
  const [bukaWaktu, aturBukaWaktu] = useState(false);
  const [tersalin, aturTersalin] = useState(false);
  if (ruteLalu !== r) { aturRuteLalu(r); aturPilihMenit(null); }
  const opsi: Opsi | null = jadwal.j ? (jadwal.j.opsi.find((o) => o.berangkat === pilihMenit) ?? jadwal.j.opsi[0] ?? null) : null;

  const dua = (n: number) => String(n).padStart(2, "0");
  const labelRencana = props.rencanaWaktu.mode === "sekarang"
    ? "Sekarang"
    : `${props.rencanaWaktu.hari === "libur" ? "Akhir pekan" : "Hari kerja"} · ${dua(props.rencanaWaktu.jam)}.${dua(props.rencanaWaktu.menit)} WIB`;
  const nilaiInputJam = props.rencanaWaktu.mode === "jadwal"
    ? `${dua(props.rencanaWaktu.jam)}:${dua(props.rencanaWaktu.menit)}`
    : "07:00";

  async function bagikanRute() {
    if (!r || !asal || !tujuan) return;
    const t = hitungTarif(r, props.waktuBerangkat);
    const langkah = r.langkah.map((l, i) => {
      if (l.jenis === "jalan") return `${i + 1}. ${l.ojek ? "Ojek/angkot" : l.motor ? "Motor" : "Jalan kaki"} (±${l.menit} mnt): ${l.dari} → ${l.ke}`;
      const j = jalurById(l.jalur)!;
      const jb = jenisBus(j);
      const tag = jb ? ` (${INFO_JENIS_BUS[jb].singkat})` : "";
      return `${i + 1}. Naik ${j.singkat}${tag}: ${l.dari} → ${l.ke} (arah ${l.arah}, ±${l.menit} mnt)`;
    });
    const barisTarif = t.jaklingko
      ? `Perkiraan tarif: ${rupiah(t.total)} (hemat jadi ${rupiah(t.jaklingko.total)} pakai JakLingko)`
      : `Perkiraan tarif: ${t.total === 0 ? "Rp0 (tap kartu)" : rupiah(t.total)}`;
    const judul = terjadwal
      ? `Rute Navo (${labelRencana}): ${asal.label} → ${tujuan.label} (±${r.menit} mnt)`
      : `Rute Navo: ${asal.label} → ${tujuan.label} (±${r.menit} mnt)`;
    const teks = [judul, ...langkah, barisTarif, location.href].join("\n");
    try {
      if (navigator.share) {
        await navigator.share({ title: `Rute ${asal.label} → ${tujuan.label}`, text: teks });
        return;
      }
      await navigator.clipboard.writeText(teks);
      aturTersalin(true);
      setTimeout(() => aturTersalin(false), 2200);
    } catch { /* dibatalkan pengguna */ }
  }

  return (
    <div className="isi">
      <Kepala judul="Cari Rute" onKembali={props.onKembali} />
      <div className="kotak-rute">
        <div className="kotak-rute-isian">
          <KotakCari label="Dari" placeholder="Dari stasiun / tempat" nilai={asal} onPilih={props.onAsal} lokasiSaya titikWarna="var(--biru)" />
          <span className="kotak-rute-garis" aria-hidden="true" />
          <KotakCari label="Ke" placeholder="Ke stasiun / tempat" nilai={tujuan} onPilih={props.onTujuan} titikWarna="var(--pink)" autoFocus={props.fokusKe} />
        </div>
        <button type="button" className="tombol-bulat tombol-tukar" onClick={props.onTukar} aria-label="Tukar asal dan tujuan"><Ikon nama="tukar" /></button>
      </div>

      {lengkap && <PreferensiRute nilai={props.pref} onUbah={props.onPref} />}

      {lengkap && (
        <div className={`waktu-rute${bukaWaktu ? " buka" : ""}`}>
          <button type="button" className="waktu-rute-kepala" aria-expanded={bukaWaktu} onClick={() => aturBukaWaktu((v) => !v)}>
            <Ikon nama="jam" ukuran={15} />
            <span>Berangkat: <b>{labelRencana}</b></span>
            {terjadwal && <span className="waktu-rute-tag">Simulasi</span>}
            <Ikon nama={bukaWaktu ? "atas" : "bawah"} ukuran={15} className="waktu-rute-panah" />
          </button>
          {bukaWaktu && (
            <div className="waktu-rute-isi">
              <div className="waktu-rute-preset">
                <button type="button" aria-pressed={!terjadwal} onClick={() => props.onRencanaWaktu(WAKTU_SEKARANG)}>Sekarang</button>
                <button type="button" aria-pressed={props.rencanaWaktu.mode === "jadwal" && props.rencanaWaktu.jam === 6 && props.rencanaWaktu.menit === 0} onClick={() => props.onRencanaWaktu({ mode: "jadwal", hari: "kerja", jam: 6, menit: 0 })}>06.00 Pagi (TJ Rp2rb)</button>
                <button type="button" aria-pressed={props.rencanaWaktu.mode === "jadwal" && props.rencanaWaktu.jam === 8 && props.rencanaWaktu.menit === 0} onClick={() => props.onRencanaWaktu({ mode: "jadwal", hari: "kerja", jam: 8, menit: 0 })}>08.00 Sibuk</button>
                <button type="button" aria-pressed={props.rencanaWaktu.mode === "jadwal" && props.rencanaWaktu.jam === 17 && props.rencanaWaktu.menit === 30} onClick={() => props.onRencanaWaktu({ mode: "jadwal", hari: "kerja", jam: 17, menit: 30 })}>17.30 Pulang</button>
                <button type="button" aria-pressed={props.rencanaWaktu.mode === "jadwal" && props.rencanaWaktu.jam === 21 && props.rencanaWaktu.menit === 0} onClick={() => props.onRencanaWaktu({ mode: "jadwal", hari: "kerja", jam: 21, menit: 0 })}>21.00 Malam</button>
              </div>
              <div className="waktu-rute-kustom">
                <label>
                  <span>Jam</span>
                  <input
                    type="time"
                    value={nilaiInputJam}
                    onChange={(e) => {
                      const [j, m] = e.target.value.split(":").map(Number);
                      if (Number.isFinite(j) && Number.isFinite(m)) {
                        const hari = props.rencanaWaktu.mode === "jadwal" ? props.rencanaWaktu.hari : "kerja";
                        props.onRencanaWaktu({ mode: "jadwal", hari, jam: j, menit: m });
                      }
                    }}
                  />
                </label>
                <div className="waktu-rute-hari" role="group" aria-label="Jenis hari">
                  <button
                    type="button"
                    aria-pressed={props.rencanaWaktu.mode === "jadwal" && props.rencanaWaktu.hari === "kerja"}
                    onClick={() => {
                      const jam = props.rencanaWaktu.mode === "jadwal" ? props.rencanaWaktu.jam : 7;
                      const menit = props.rencanaWaktu.mode === "jadwal" ? props.rencanaWaktu.menit : 0;
                      props.onRencanaWaktu({ mode: "jadwal", hari: "kerja", jam, menit });
                    }}
                  >Hari kerja</button>
                  <button
                    type="button"
                    aria-pressed={props.rencanaWaktu.mode === "jadwal" && props.rencanaWaktu.hari === "libur"}
                    onClick={() => {
                      const jam = props.rencanaWaktu.mode === "jadwal" ? props.rencanaWaktu.jam : 9;
                      const menit = props.rencanaWaktu.mode === "jadwal" ? props.rencanaWaktu.menit : 0;
                      props.onRencanaWaktu({ mode: "jadwal", hari: "libur", jam, menit });
                    }}
                  >Akhir pekan</button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {!lengkap && (
        <div className="kosong">
          <Ikon nama="rute" ukuran={30} />
          <p>Isi asal dan tujuan. Bisa nama stasiun, mall, kantor, atau kampus. Kamu juga bisa ketuk stasiun di peta.</p>
        </div>
      )}

      {lengkap && pilihan.length === 0 && <div className="kosong"><p>Rute tidak ditemukan. Coba titik lain yang lebih dekat ke stasiun.</p></div>}

      {lengkap && pilihan.length > 0 && (
        <>
          {pilihan[0].abaikanHindari && <p className="pref-catatan">Tanpa {props.pref.hindari.map((k) => k.toUpperCase()).join("/")} tidak ada rute, jadi semua moda dipakai.</p>}
          <ul className="pilihan-rute" role="tablist" aria-label="Pilihan rute">
            {pilihan.map((p, i) => (
              <li key={i}>
                <button type="button" role="tab" aria-selected={i === aktif} className={`kartu-pilihan ${i === aktif ? "aktif" : ""}`} onClick={() => props.onAktif(i)}>
                  <span className="label-pilihan-baris">
                    <span className={`label-pilihan${p.label === "Paling murah" ? " label-pilihan--murah" : ""}`}>{p.label}</span>
                    {p.termurah && p.label !== "Paling murah" && <span className="pil-termurah">Termurah</span>}
                  </span>
                  <RingkasRute r={p} waktu={props.waktuBerangkat} />
                </button>
              </li>
            ))}
          </ul>

          {r && (
            <>
              {jadwal.j && <PilihJam j={jadwal.j} sekarang={jadwal.sekarang} pilih={opsi} onPilih={(o) => aturPilihMenit(o.berangkat)} onSumber={props.onSumber} terjadwal={jadwal.terjadwal} />}
              {pakaiKereta && <KartuJam r={r} waktu={props.waktuBerangkat} onSumber={props.onSumber} />}
              {pakaiKereta && <InfoCuacaRute r={r} opsi={opsi} sekarang={jadwal.sekarang} />}
              {props.ikuti && props.pengingat && (
                <div className={`info-turun${props.pengingat.tahap === "tiba" ? " info-turun--tiba" : ""}`} role="alert">
                  <span className="info-turun-ikon"><Ikon nama="lonceng" ukuran={18} /></span>
                  <span><b>{props.pengingat.pesan}</b><small>{props.pengingat.transit ? "Siap-siap pindah moda / peron." : "Periksa barang bawaanmu sebelum pintu terbuka."}</small></span>
                </div>
              )}
              <TimelineRute r={r} jadwal={opsi} lewat={props.lewat} dekat={props.dekat} onStasiun={props.onStasiun} />
              <div className="aksi-rute">
                {pakaiKereta && (
                  <button type="button" className={`tombol ${props.ikuti ? "tombol--pink" : "tombol--biru"}`} onClick={props.onIkuti}>
                    <Ikon nama="naviga" ukuran={18} /> {props.ikuti ? "Berhenti" : "Ikuti rute"}
                  </button>
                )}
                <button type="button" className="tombol tombol--garis aksi-simpan" aria-pressed={!!sudahFav} aria-label={sudahFav ? "Hapus dari tersimpan" : "Simpan rute"}
                  onClick={() => aturFavRute((l) => sudahFav ? l.filter((f) => !(samaTitik(f.asal, asal!) && samaTitik(f.tujuan, tujuan!))) : [{ asal: asal!, tujuan: tujuan!, kapan: Date.now() }, ...l].slice(0, 20))}>
                  <Ikon nama="hati" ukuran={18} isi={!!sudahFav} />{!pakaiKereta && (sudahFav ? " Tersimpan" : " Simpan")}
                </button>
                <button type="button" className="tombol tombol--garis aksi-bagikan" aria-label="Bagikan rute" onClick={bagikanRute}>
                  <Ikon nama="bagikan" ukuran={18} />{tersalin ? " Tersalin" : ""}
                </button>
              </div>
              {props.galatIkuti && <p className="cari-galat">{props.galatIkuti}</p>}
              {props.ikuti && !props.galatIkuti && (
                <p className="info-ikuti">{props.dekat ? "Posisimu ditandai di timeline & peta. Pengingat getar & bunyi aktif 1 stasiun sebelum turun." : "Menunggu GPS… dekati stasiun pada rute ini. Pengingat turun aktif otomatis."}</p>
              )}
              {pakaiKereta && <KartuTarif r={r} waktu={props.waktuBerangkat} onSumber={props.onSumber} />}
              {!pakaiKereta && <p className="catatan-kecil">Lebih cepat tanpa kereta.</p>}
              <div className="bawah-lengket">
                <button type="button" className="tombol-utama" onClick={props.onPeta}>Lihat di peta</button>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
