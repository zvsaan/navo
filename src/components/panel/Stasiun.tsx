"use client";
// Detail stasiun (sederhana): jalur & tetangga, transit jalan kaki, aksi rute.
import { useState } from "react";
import { jaringan, jalurById, stasiunById, halte, LABEL_JARINGAN } from "@/lib/jaringan";
import { panduanStasiun } from "@/lib/panduan-transit";
import { useFavorit } from "@/lib/simpanan";
import { namaPendek } from "@/lib/skema-tata";
import { ChipJalur } from "../KartuRute";
import Kepala from "../Kepala";
import Ikon from "../Ikon";
import { berjadwal } from "@/lib/berjadwal";
import { CuacaStasiun } from "./Cuaca";
import { CekKeramaian } from "./CekKeramaian";

function tetangga(jalurId: string, sid: string) {
  const j = jalurById(jalurId)!;
  const hasil: { sebelum?: string; sesudah?: string }[] = [];
  const lihat = new Set<string>();
  for (const l of j.layanan) l.stasiun.forEach((s, i) => {
    if (s !== sid) return;
    const sebelum = l.stasiun[i - 1], sesudah = l.stasiun[i + 1];
    if (lihat.has(`${sebelum}|${sesudah}`) || lihat.has(`${sesudah}|${sebelum}`)) return;
    lihat.add(`${sebelum}|${sesudah}`);
    hasil.push({ sebelum, sesudah });
  });
  return hasil;
}

export default function DetailStasiun({ id, onKembali, onDari, onKe, onStasiun, onJalur, onPeta, onJadwal, onCuaca }: {
  id: string;
  onKembali: () => void;
  onDari: () => void;
  onKe: () => void;
  onStasiun: (id: string) => void;
  onJalur: (id: string) => void;
  onPeta: () => void;
  onJadwal: () => void;
  onCuaca: () => void;
}) {
  const s = stasiunById(id)!;
  const hub = panduanStasiun(id);
  const [bukaPanduan, setBukaPanduan] = useState(true);
  const [favorit, aturFavorit] = useFavorit();
  const fav = favorit.includes(id);
  // stasiun kereta dulu, lalu halte TransJakarta terdekat
  const transit = jaringan.transit.filter((t) => t.a === id || t.b === id).map((t) => ({ s: stasiunById(t.a === id ? t.b : t.a)!, menit: t.menit, catatan: t.catatan }))
    .sort((a, b) => Number(halte(a.s)) - Number(halte(b.s)) || a.menit - b.menit);

  return (
    <div className="detail">
      <div className="detail-lembar">
        <Kepala judul="" onKembali={onKembali} kanan={<button type="button" className="tombol-bulat" onClick={onPeta} aria-label="Lihat di peta"><Ikon nama="peta" /></button>} />
        <h1 className="detail-judul">{s.nama}</h1>
        <div className="detail-meta">
          <span><Ikon nama={halte(s) ? "bus" : "kereta"} ukuran={15} />{halte(s) ? "Halte" : "Stasiun"} {LABEL_JARINGAN[s.jaringan]}</span>
          {s.kode && <span><Ikon nama="info" ukuran={15} />{s.kode}</span>}
          <span><Ikon nama="lapis" ukuran={15} />{s.jalur.length} jalur</span>
        </div>

        <button type="button" className="kartu-aksi" onClick={onDari}>
          <span className="kartu-aksi-ikon"><Ikon nama="arahku" ukuran={18} /></span>
          <span><b>Berangkat dari sini</b><small>Pilih tujuan, rute langsung dihitung</small></span>
          <Ikon nama="maju" ukuran={16} className="jd-panah" />
        </button>
        <button type="button" className="kartu-aksi kartu-aksi--lunak" onClick={onJadwal}>
          <span className="kartu-aksi-ikon"><Ikon nama="jam" ukuran={18} /></span>
          <span><b>Jadwal keberangkatan</b><small>{s.jalur.some(berjadwal) ? "Kereta berikutnya dari sini" : "Tiap berapa menit & jam buka"}</small></span>
          <Ikon nama="maju" ukuran={16} className="jd-panah" />
        </button>
        <CuacaStasiun titik={s} onBuka={onCuaca} />
        <CekKeramaian key={id} id={id} />

        {hub && (
          <section className={`kartu-panduan${bukaPanduan ? " buka" : ""}`} aria-label={hub.judul}>
            <button type="button" className="kartu-panduan-kepala" aria-expanded={bukaPanduan} onClick={() => setBukaPanduan((v) => !v)}>
              <span className="kartu-panduan-ikon"><Ikon nama="pindah" ukuran={17} /></span>
              <span className="kartu-panduan-judul">
                <b>{hub.judul}</b>
                <small>{hub.ringkas}</small>
              </span>
              <Ikon nama={bukaPanduan ? "atas" : "bawah"} ukuran={17} />
            </button>
            {bukaPanduan && (
              <div className="kartu-panduan-isi">
                <ul>
                  {hub.peron.map((p, i) => (
                    <li key={i}>
                      <div className="panduan-baris-atas">
                        <b>{p.label}</b>
                        <span className="panduan-lokasi">{p.lokasi}</span>
                      </div>
                      {p.catatan && <small>{p.catatan}</small>}
                    </li>
                  ))}
                </ul>
                <p className="panduan-tips"><Ikon nama="info" ukuran={14} /> {hub.tips}</p>
              </div>
            )}
          </section>
        )}

        <section className="seksi">
          <h2 className="judul-seksi">Jalur yang berhenti</h2>
          <ul className="daftar">
            {s.jalur.map((jid) => {
              const j = jalurById(jid)!;
              return tetangga(jid, id).map((t, i) => (
                <li key={`${jid}-${i}`} className="kartu-tetangga" style={{ "--warna": j.warna } as React.CSSProperties}>
                  <button type="button" className="kartu-tetangga-kepala" onClick={() => onJalur(jid)}>
                    <ChipJalur id={jid} />
                    <span>{j.nama}</span>
                    <Ikon nama="maju" ukuran={16} className="jd-panah" />
                  </button>
                  <div className="tetangga">
                    {t.sebelum ? <button type="button" onClick={() => onStasiun(t.sebelum!)}><Ikon nama="kembali" ukuran={14} /><span>{namaPendek(stasiunById(t.sebelum)!.nama)}</span></button> : <span className="tetangga-ujung">Stasiun awal</span>}
                    <span className="tetangga-ini" />
                    {t.sesudah ? <button type="button" onClick={() => onStasiun(t.sesudah!)}><span>{namaPendek(stasiunById(t.sesudah)!.nama)}</span><Ikon nama="maju" ukuran={14} /></button> : <span className="tetangga-ujung">Stasiun akhir</span>}
                  </div>
                </li>
              ));
            })}
          </ul>
        </section>


        {transit.length > 0 && (
          <section className="seksi">
            <h2 className="judul-seksi">Transit jalan kaki</h2>
            <ul className="jd-daftar">
              {transit.map((t) => (
                <li key={t.s.id}>
                  <button type="button" className="jd-baris" onClick={() => onStasiun(t.s.id)}>
                    <Ikon nama="jalan" ukuran={20} className="jd-ikon" />
                    <span className="jd-teks">
                      <b>{halte(t.s) ? `Halte ${t.s.nama}` : t.s.nama}</b>
                      <small>±{t.menit} mnt · {t.catatan}</small>
                    </span>
                    <span className="jd-chip">{t.s.jalur.map((x) => <ChipJalur key={x} id={x} kecil />)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <div className="bawah-lengket bawah-aksi">
        <button type="button" className={`tombol-simpan ${fav ? "aktif" : ""}`} aria-pressed={fav} aria-label={fav ? "Hapus dari tersimpan" : "Simpan stasiun"}
          onClick={() => aturFavorit((l) => (l.includes(id) ? l.filter((x) => x !== id) : [id, ...l].slice(0, 20)))}>
          <Ikon nama="simpan" isi={fav} />
        </button>
        <button type="button" className="tombol-utama" onClick={onKe}>Rute ke sini</button>
      </div>
    </div>
  );
}
