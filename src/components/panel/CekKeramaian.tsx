"use client";
// Cek keramaian: tautan langsung ke kamera jalan Pemprov DKI & kamera dalam stasiun Kemenhub.
// Tidak ada hotlink snapshot/embed iframe pihak ketiga di dalam Navo — dibuka di situs penyedia resmi.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cctvStasiun, urlEmbed, urlKemenhub } from "@/lib/cctv";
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

export function CekKeramaian({ id }: { id: string }) {
  const [lembar, setLembar] = useState<"jalan" | "stasiun" | null>(null);
  const c = cctvStasiun(id);
  if (!c) return null;

  return (
    <section className="seksi keramaian">
      <div className="seksi-kepala">
        <h2 className="judul-seksi">Cek keramaian</h2>
      </div>

      {c.jalan.length === 1 && (
        <a className="kartu-aksi" href={urlEmbed(c.jalan[0].url)} target="_blank" rel="noopener noreferrer">
          <span className="kartu-aksi-ikon"><Ikon nama="kamera" ukuran={18} /></span>
          <span>
            <b>CCTV sekitar · {c.jalan[0].nama}</b>
            <small>Dibuka di situs kamera jalan Pemprov DKI</small>
          </span>
          <Ikon nama="luar" ukuran={16} className="jd-panah" />
        </a>
      )}

      {c.jalan.length > 1 && (
        <button type="button" className="kartu-aksi" onClick={() => setLembar("jalan")}>
          <span className="kartu-aksi-ikon"><Ikon nama="kamera" ukuran={18} /></span>
          <span>
            <b>CCTV jalan sekitar</b>
            <small>{c.jalan.length} kamera · situs Pemprov DKI</small>
          </span>
          <Ikon nama="maju" ukuran={16} className="jd-panah" />
        </button>
      )}

      {c.kemenhub.length > 0 && (
        <button type="button" className={`kartu-aksi${c.jalan.length ? " kartu-aksi--lunak" : ""}`} onClick={() => setLembar("stasiun")}>
          <span className="kartu-aksi-ikon"><Ikon nama="kamera" ukuran={18} /></span>
          <span>
            <b>Kamera di dalam stasiun</b>
            <small>{c.kemenhub.length} kamera · situs CCTV Kemenhub</small>
          </span>
          <Ikon nama="maju" ukuran={16} className="jd-panah" />
        </button>
      )}

      {lembar === "jalan" && (
        <Lembar judul="CCTV jalan sekitar" sub="Dibuka di situs kamera jalan Pemprov DKI" onTutup={() => setLembar(null)}>
          <ul className="jd-daftar keramaian-daftar">
            {c.jalan.map((k) => (
              <li key={k.url}>
                <a className="jd-baris" href={urlEmbed(k.url)} target="_blank" rel="noopener noreferrer" aria-label={`Kamera ${k.nama} di situs Pemprov DKI`}>
                  <Ikon nama="kamera" ukuran={18} className="jd-ikon" />
                  <span className="jd-teks"><b>{k.nama}</b><small>Siaran langsung · situs Pemprov DKI</small></span>
                  <Ikon nama="luar" ukuran={16} className="jd-panah" />
                </a>
              </li>
            ))}
          </ul>
        </Lembar>
      )}

      {lembar === "stasiun" && (
        <Lembar judul="Kamera di dalam stasiun" sub="Dibuka di situs CCTV Kemenhub" onTutup={() => setLembar(null)}>
          <ul className="jd-daftar keramaian-daftar">
            {c.kemenhub.map((kode, i) => (
              <li key={kode}>
                <a className="jd-baris" href={urlKemenhub(kode)} target="_blank" rel="noopener noreferrer" aria-label={`Kamera ${i + 1}, siaran langsung di situs Kemenhub`}>
                  <Ikon nama="kamera" ukuran={18} className="jd-ikon" />
                  <span className="jd-teks"><b>Kamera {i + 1}</b><small>Siaran langsung · situs Kemenhub</small></span>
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
