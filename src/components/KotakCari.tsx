"use client";
// Kotak isian "Dari/Ke": saran stasiun (langsung, dari data lokal) + tempat (Photon, lewat /api/tempat).
import { useEffect, useId, useRef, useState } from "react";
import { cariStasiun, jalurById, halte, namaUnik, LABEL_JARINGAN } from "@/lib/jaringan";
import type { TitikLabel } from "@/lib/simpanan";
import Ikon from "./Ikon";

type Saran = { kunci: string; titik: TitikLabel; warna?: string[]; ikon: "kereta" | "bus" | "lokasi" | "arahku" };
type Tempat = { nama: string; detail: string; lon: number; lat: number };

export default function KotakCari(props: {
  label: string;
  nilai: TitikLabel | null;
  onPilih: (t: TitikLabel | null) => void;
  placeholder?: string;
  lokasiSaya?: boolean;
  titikWarna?: string;
  autoFocus?: boolean;
}) {
  const [teks, setTeks] = useState(props.nilai?.label ?? "");
  const [buka, setBuka] = useState(false);
  const [tempat, setTempat] = useState<Tempat[]>([]);
  const [memuat, setMemuat] = useState(false);
  const [sorot, setSorot] = useState(0);
  const [galatLokasi, setGalatLokasi] = useState("");
  const idDaftar = useId();
  const input = useRef<HTMLInputElement>(null);

  // sinkron kalau nilai diubah dari luar (tukar, pilih dari peta)
  const [nilaiLalu, setNilaiLalu] = useState(props.nilai);
  if (props.nilai !== nilaiLalu) {
    setNilaiLalu(props.nilai);
    setTeks(props.nilai?.label ?? "");
  }

  const q = teks.trim();
  const aktif = buka && q !== (props.nilai?.label ?? "");
  useEffect(() => {
    if (!aktif || q.length < 3) return;
    const c = new AbortController();
    const t = setTimeout(async () => {
      setMemuat(true);
      try {
        const r = await fetch(`/api/tempat?q=${encodeURIComponent(q)}`, { signal: c.signal });
        const d = (await r.json()) as { tempat: Tempat[] };
        setTempat(d.tempat.slice(0, 5));
      } catch { /* dibatalkan / offline */ } finally { setMemuat(false); }
    }, 350);
    return () => { clearTimeout(t); c.abort(); };
  }, [q, aktif]);

  const saran: Saran[] = [];
  if (buka && props.lokasiSaya && !q) saran.push({ kunci: "saya", ikon: "arahku", titik: { jenis: "tempat", nama: "Lokasimu", label: "Lokasimu", lon: 0, lat: 0, sub: "Pakai GPS" } });
  if (aktif && q) {
    for (const s of cariStasiun(q, 5)) {
      saran.push({ kunci: s.id, ikon: halte(s) ? "bus" : "kereta", warna: s.jalur.map((j) => jalurById(j)!.warna), titik: { jenis: "stasiun", id: s.id, label: namaUnik(s), sub: `${halte(s) ? "Halte" : "Stasiun"} ${LABEL_JARINGAN[s.jaringan]}` } });
    }
    if (q.length >= 3) for (const t of tempat) {
      saran.push({ kunci: `${t.lon},${t.lat}`, ikon: "lokasi", titik: { jenis: "tempat", nama: t.nama, lon: t.lon, lat: t.lat, label: t.nama, sub: t.detail } });
    }
  }

  function pilih(s: Saran) {
    setBuka(false);
    if (s.kunci === "saya") {
      setGalatLokasi("");
      if (!navigator.geolocation) { setGalatLokasi("Perangkat tidak mendukung lokasi."); return; }
      setTeks("Mencari lokasimu…");
      navigator.geolocation.getCurrentPosition(
        (p) => props.onPilih({ jenis: "tempat", nama: "Lokasimu", label: "Lokasimu", lon: p.coords.longitude, lat: p.coords.latitude }),
        () => { setTeks(props.nilai?.label ?? ""); setGalatLokasi("Izin lokasi ditolak atau sinyal GPS lemah."); },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
      );
      return;
    }
    setTeks(s.titik.label);
    props.onPilih(s.titik);
  }

  return (
    <div className="cari">
      <label className="cari-baris">
        <span className="cari-titik" style={{ background: props.titikWarna }} aria-hidden="true" />
        <span className="sr-only">{props.label}</span>
        <input
          ref={input}
          value={teks}
          placeholder={props.placeholder ?? props.label}
          autoFocus={props.autoFocus}
          role="combobox"
          aria-expanded={saran.length > 0}
          aria-controls={idDaftar}
          aria-autocomplete="list"
          onFocus={() => { setBuka(true); setSorot(0); }}
          onBlur={() => setTimeout(() => setBuka(false), 150)}
          onChange={(e) => { setTeks(e.target.value); setBuka(true); setSorot(0); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setSorot((i) => Math.min(i + 1, saran.length - 1)); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setSorot((i) => Math.max(i - 1, 0)); }
            else if (e.key === "Enter" && saran[sorot]) { e.preventDefault(); pilih(saran[sorot]); input.current?.blur(); }
            else if (e.key === "Escape") setBuka(false);
          }}
        />
        {teks && (
          <button type="button" className="cari-hapus" aria-label={`Kosongkan ${props.label}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => { setTeks(""); props.onPilih(null); input.current?.focus(); }}>
            <Ikon nama="tutup" ukuran={16} />
          </button>
        )}
      </label>
      {galatLokasi && <p className="cari-galat">{galatLokasi}</p>}
      {saran.length > 0 && (
        <ul className="cari-saran" id={idDaftar} role="listbox">
          {saran.map((s, i) => (
            <li key={s.kunci} role="option" aria-selected={i === sorot}>
              <button type="button" className={i === sorot ? "sorot" : ""} onMouseDown={(e) => e.preventDefault()} onClick={() => pilih(s)}>
                <span className={`cari-ikon cari-ikon--${s.ikon}`}><Ikon nama={s.ikon} ukuran={17} /></span>
                <span className="cari-teks">
                  <b>{s.titik.label}</b>
                  {s.titik.sub && <small>{s.titik.sub}</small>}
                </span>
                {s.warna && <span className="cari-warna">{s.warna.map((w, k) => <i key={k} style={{ background: w }} />)}</span>}
              </button>
            </li>
          ))}
          {memuat && <li className="cari-muat">Mencari tempat…</li>}
        </ul>
      )}
    </div>
  );
}
