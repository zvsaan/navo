"use client";
// Cek keramaian: kamera jalan DKI (snapshot → video di lembar) + kamera dalam stasiun Kemenhub (dibuka di situs mereka).
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cctvStasiun, urlEmbed, urlKemenhub, urlSnapshot, type KameraJalan } from "@/lib/cctv";
import Ikon from "../Ikon";

// <dialog> modal bawaan: di lapisan teratas, fokus terkurung, Escape / back Android menutup lembar.
function Lembar({ judul, sub, onTutup, children }: { judul: string; sub: string; onTutup: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  const tutup = () => ref.current?.close();
  return (
    <dialog ref={ref} className="keramaian-dialog" aria-labelledby="keramaian-judul" onClose={onTutup}>
      <div className="pasang-latar" onClick={(e) => { if (e.target === e.currentTarget) tutup(); }}>
        <div className="pasang keramaian-lembar">
          <div className="keramaian-lembar-kepala">
            <div>
              <b id="keramaian-judul">{judul}</b>
              <small>{sub}</small>
            </div>
            <button type="button" className="tombol-bulat" onClick={tutup} aria-label="Tutup"><Ikon nama="tutup" /></button>
          </div>
          {children}
        </div>
      </div>
    </dialog>
  );
}

function KartuKamera({ k, t, onPutar }: { k: KameraJalan; t: number; onPutar: () => void }) {
  const [mati, setMati] = useState(false);
  const [masuk, setMasuk] = useState(false);
  // server kamera yang menggantung tidak memicu onError, jadi beri batas waktu
  useEffect(() => {
    if (masuk || mati) return;
    const w = setTimeout(() => setMati(true), 8000);
    return () => clearTimeout(w);
  }, [masuk, mati]);

  return (
    // kartu = div; Safari iOS mengabaikan display:flex pada <button>, jadi tombol putar
    // yang menutupi seluruh kartu lewat ::after
    <div className="kamera">
      <span className="kamera-layar">
        {mati ? (
          <span className="kamera-mati"><Ikon nama="kamera" ukuran={22} />Kamera sedang tidak aktif</span>
        ) : (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- snapshot langsung dari server kamera */}
            <img src={urlSnapshot(k.url, t)} alt="" referrerPolicy="no-referrer" onLoad={() => setMasuk(true)} onError={() => setMati(true)} />
            <span className="kamera-live"><i />Langsung</span>
          </>
        )}
      </span>
      <div className="kamera-kaki">
        <span>
          <b>{k.nama}</b>
          <small>Kamera jalan Pemprov DKI</small>
        </span>
        {!mati && (
          <button type="button" className="kamera-putar" onClick={onPutar} aria-label={`Putar kamera ${k.nama}`}>
            <Ikon nama="putar" ukuran={16} isi />
          </button>
        )}
      </div>
    </div>
  );
}

export function CekKeramaian({ id }: { id: string }) {
  const [t] = useState(() => Date.now());
  const [pilih, setPilih] = useState(0);
  const [lembar, setLembar] = useState<"video" | "stasiun" | null>(null);
  const c = cctvStasiun(id);
  if (!c) return null;
  const k = c.jalan[pilih];
  const jam = new Date(t).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

  return (
    <section className="seksi keramaian">
      <div className="seksi-kepala">
        <h2 className="judul-seksi">Cek keramaian</h2>
        {k && <span className="keramaian-waktu">Pukul {jam}</span>}
      </div>

      {c.jalan.length > 1 && (
        <div className="chip-filter" role="tablist" aria-label="Pilih kamera">
          {c.jalan.map((x, i) => (
            <button key={x.url} type="button" role="tab" aria-selected={i === pilih} className={i === pilih ? "aktif" : ""} onClick={() => setPilih(i)}>{x.nama}</button>
          ))}
        </div>
      )}
      {k && <KartuKamera key={k.url} k={k} t={t} onPutar={() => setLembar("video")} />}

      {c.kemenhub.length > 0 && (
        <button type="button" className="kartu-aksi" onClick={() => setLembar("stasiun")}>
          <span className="kartu-aksi-ikon"><Ikon nama="kamera" ukuran={18} /></span>
          <span>
            <b>Kamera di dalam stasiun</b>
            <small>{c.kemenhub.length} kamera · CCTV Kemenhub</small>
          </span>
          <Ikon nama="maju" ukuran={16} className="jd-panah" />
        </button>
      )}

      {lembar === "video" && k && (
        <Lembar judul={k.nama} sub="Siaran langsung · kamera jalan Pemprov DKI" onTutup={() => setLembar(null)}>
          <div className="keramaian-video">
            <iframe src={urlEmbed(k.url)} title={`Kamera ${k.nama}`} allow="autoplay; fullscreen" allowFullScreen referrerPolicy="no-referrer" />
          </div>
        </Lembar>
      )}
      {lembar === "stasiun" && (
        <Lembar judul="Kamera di dalam stasiun" sub="Dibuka di situs CCTV Kemenhub" onTutup={() => setLembar(null)}>
          <ul className="jd-daftar keramaian-daftar">
            {c.kemenhub.map((kode, i) => (
              <li key={kode}>
                {/* tanpa target=_blank: di Navo terpasang, situs luar terbuka sebagai jendela di atas aplikasi
                    (Custom Tab Android / tampilan Safari iOS) lalu kembali ke Navo dengan sekali ketuk */}
                <a className="jd-baris" href={urlKemenhub(kode)} rel="noreferrer" aria-label={`Kamera ${i + 1}, siaran langsung di situs Kemenhub`}>
                  <span className="keramaian-nomor">{i + 1}</span>
                  <span className="jd-teks"><b>Kamera {i + 1}</b><small>Siaran langsung</small></span>
                  <Ikon nama="luar" ukuran={16} className="jd-panah" />
                </a>
              </li>
            ))}
          </ul>
        </Lembar>
      )}
    </section>
  );
}
