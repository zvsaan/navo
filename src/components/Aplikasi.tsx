"use client";
// Kerangka aplikasi.
// HP: halaman penuh bertumpuk + navigasi bawah; layar "peta" = peta rute skematik / peta asli dengan kartu mengambang.
// Laptop: sidebar navigasi | kolom halaman | peta selalu terlihat (layar "peta" melebarkan peta).
import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Peta from "./Peta";
import PetaSkema from "./PetaSkema";
import LapisPeta, { type ModePeta } from "./LapisPeta";
import Ikon, { type NamaIkon } from "./Ikon";
import AjakPasang from "./AjakPasang";
import SplashNavo from "./SplashNavo";
import Beranda from "./panel/Beranda";
import PanelRute from "./panel/Rute";
import { DaftarJalur, DetailJalur } from "./panel/Jalur";
import DetailStasiun from "./panel/Stasiun";
import Tanya from "./panel/Tanya";
import Simpan from "./panel/Simpan";
import Sumber from "./panel/Sumber";
import Jadwal from "./panel/Jadwal";
import { stasiunById, stasiunTerdekat, jarak, jalurById, jalurBus, halte, namaUnik, type Koordinat } from "@/lib/jaringan";
import { pilihanRute, koordinatTitik } from "@/lib/rute";
import { useRiwayat, usePrefRute, samaTitik, type TitikLabel } from "@/lib/simpanan";
import { rapikanPref } from "./PreferensiRute";

/** Browser hanya mengizinkan lokasi di alamat aman (HTTPS), jadi fitur ini aktif setelah Navo online. */
const PESAN_LOKASI_MATI = "Lokasi belum bisa dipakai di alamat ini. Nanti aktif setelah Navo online.";

type Layar =
  | { j: "beranda" } | { j: "semua" } | { j: "jalur"; id: string } | { j: "stasiun"; id: string }
  | { j: "rute"; fokusKe?: boolean } | { j: "peta"; fokus: "rute" | "jaringan" } | { j: "tanya" } | { j: "simpan" } | { j: "sumber"; tab?: string } | { j: "jadwal" };

const NAV: { label: string; ikon: NamaIkon; layar: Layar }[] = [
  { label: "Beranda", ikon: "rumah", layar: { j: "beranda" } },
  { label: "Peta", ikon: "peta", layar: { j: "peta", fokus: "jaringan" } },
  { label: "Tersimpan", ikon: "simpan", layar: { j: "simpan" } },
  { label: "Jadwal", ikon: "jam", layar: { j: "jadwal" } },
];

export default function Aplikasi() {
  const [tumpuk, setTumpuk] = useState<Layar[]>([{ j: "beranda" }]);
  const layar = tumpuk[tumpuk.length - 1];
  const halaman = useMemo<Layar>(() => [...tumpuk].reverse().find((l) => l.j !== "peta") ?? { j: "beranda" }, [tumpuk]);
  const diPeta = layar.j === "peta";
  const indeksHalaman = tumpuk.lastIndexOf(halaman);

  const [asal, setAsal] = useState<TitikLabel | null>(null);
  const [tujuan, setTujuan] = useState<TitikLabel | null>(null);
  const [aktif, setAktif] = useState(0);
  const [stasiunPeta, setStasiunPeta] = useState<string | null>(null);
  const [fokusLegenda, setFokusLegenda] = useState<string | null>(null);
  const [mode, setMode] = useState<ModePeta>("skema");
  const [tampilTj, setTampilTj] = useState(false);
  const [pesan, setPesan] = useState("");
  const [, aturRiwayat] = useRiwayat();
  const gulir = useRef<HTMLDivElement>(null);

  // ----- navigasi bertumpuk + tombol/gestur kembali -----
  const buka = (l: Layar) => {
    setTumpuk((t) => [...t, l]);
    setStasiunPeta(null);
    window.history.pushState({ rute: true }, "");
  };
  const kembali = () => { if (tumpuk.length > 1) window.history.back(); };
  useEffect(() => {
    const pop = () => { setTumpuk((t) => (t.length > 1 ? t.slice(0, -1) : t)); setStasiunPeta(null); };
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);
  const pilihNav = (l: Layar) => {
    setStasiunPeta(null);
    setFokusLegenda(null);
    if (l.j === "beranda") { setTumpuk([l]); return; }
    setTumpuk([{ j: "beranda" }, l]);
    window.history.pushState({ rute: true }, "");
  };
  useEffect(() => { gulir.current?.scrollTo({ top: 0 }); }, [halaman]);
  useEffect(() => { if (!pesan) return; const t = setTimeout(() => setPesan(""), 3500); return () => clearTimeout(t); }, [pesan]);

  // ----- rute -----
  const [prefMentah, aturPref] = usePrefRute();
  const pref = useMemo(() => rapikanPref(prefMentah), [prefMentah]);
  const pilihan = useMemo(() => (asal && tujuan ? pilihanRute(asal, tujuan, pref) : []), [asal, tujuan, pref]);
  const rute = pilihan[Math.min(aktif, pilihan.length - 1)] ?? null;

  const [ikuti, setIkuti] = useState(false);
  const [posisiku, setPosisiku] = useState<Koordinat | null>(null);
  const [maju, setMaju] = useState(-1);
  const [dekat, setDekat] = useState<string | null>(null);
  const [galatIkuti, setGalatIkuti] = useState("");
  const pantau = useRef<number | null>(null);
  const urutStasiun = useMemo(() => (rute ? rute.langkah.flatMap((l) => (l.jenis === "naik" ? l.stasiun : [])) : []), [rute]);
  const lewat = useMemo(() => new Set(maju >= 0 ? urutStasiun.slice(0, maju) : []), [urutStasiun, maju]);

  function berhentiIkuti() {
    if (pantau.current !== null) navigator.geolocation.clearWatch(pantau.current);
    pantau.current = null;
    setIkuti(false); setPosisiku(null); setMaju(-1); setDekat(null); setGalatIkuti("");
  }
  useEffect(() => () => { if (pantau.current !== null) navigator.geolocation.clearWatch(pantau.current); }, []);
  function mulaiIkuti() {
    if (!navigator.geolocation || !window.isSecureContext) { setGalatIkuti(PESAN_LOKASI_MATI); return; }
    setIkuti(true); setGalatIkuti("");
    const urut = urutStasiun;
    pantau.current = navigator.geolocation.watchPosition(
      (p) => {
        const titik = { lon: p.coords.longitude, lat: p.coords.latitude };
        setPosisiku([titik.lon, titik.lat]);
        let terbaik = -1, dTerbaik = Infinity;
        urut.forEach((id, i) => { const d = jarak(titik, stasiunById(id)!); if (d < dTerbaik) { dTerbaik = d; terbaik = i; } });
        if (terbaik >= 0 && dTerbaik < 700) { setDekat(urut[terbaik]); setMaju((m) => Math.max(m, terbaik)); } else setDekat(null);
      },
      () => setGalatIkuti("Izin lokasi ditolak atau GPS lemah."),
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 },
    );
  }

  function aturRute(a: TitikLabel | null, t: TitikLabel | null, pilihanKe = 0) {
    if (ikuti) berhentiIkuti();
    setAsal(a); setTujuan(t); setAktif(pilihanKe);
    if (a && t && a.label !== "Lokasimu" && t.label !== "Lokasimu") {
      aturRiwayat((l) => [{ asal: a, tujuan: t, kapan: Date.now() }, ...l.filter((x) => !(samaTitik(x.asal, a) && samaTitik(x.tujuan, t)))].slice(0, 15));
    }
  }

  function terdekat() {
    if (!navigator.geolocation || !window.isSecureContext) { setPesan(PESAN_LOKASI_MATI); return; }
    setPesan("Mencari stasiun terdekat…");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const [d] = stasiunTerdekat({ lon: p.coords.longitude, lat: p.coords.latitude }, 1, 50000);
        setPesan(`${d.s.nama} · ±${d.meter >= 1000 ? `${(d.meter / 1000).toFixed(1)} km` : `${Math.round(d.meter)} m`} dari kamu`);
        buka({ j: "stasiun", id: d.s.id });
      },
      () => setPesan("Izin lokasi ditolak atau GPS lemah."),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }

  // tombol "Lokasi saya" di peta: titik biru yang ikut bergerak, peta dipusatkan sekali per ketukan
  const [lokasiku, setLokasiku] = useState<Koordinat | null>(null);
  const [pusat, setPusat] = useState(0);
  const pantauPeta = useRef<number | null>(null);
  useEffect(() => () => { if (pantauPeta.current !== null) navigator.geolocation.clearWatch(pantauPeta.current); }, []);
  function lokasiSaya() {
    if (!navigator.geolocation || !window.isSecureContext) { setPesan(PESAN_LOKASI_MATI); return; }
    if (mode === "skema") setMode("asli");
    if (lokasiku) { setPusat((n) => n + 1); return; }
    if (pantauPeta.current !== null) return;
    setPesan("Mencari lokasimu…");
    let pertama = true;
    pantauPeta.current = navigator.geolocation.watchPosition(
      (p) => {
        setLokasiku([p.coords.longitude, p.coords.latitude]);
        if (pertama) { pertama = false; setPusat((n) => n + 1); setPesan(""); }
      },
      () => {
        if (pantauPeta.current !== null) navigator.geolocation.clearWatch(pantauPeta.current);
        pantauPeta.current = null;
        setPesan("Izin lokasi ditolak atau GPS lemah.");
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 },
    );
  }

  const bukaPetaRute = () => { setMode("asli"); buka({ j: "peta", fokus: "rute" }); };
  const bukaPetaJalur = (id: string | null) => {
    // jalur TransJakarta tidak ada di peta skema: buka peta asli
    if (id && jalurBus(jalurById(id)!)) setMode("asli");
    setFokusLegenda(id); buka({ j: "peta", fokus: "jaringan" });
  };

  // ----- ukuran layar -----
  const [layarUk, setLayarUk] = useState({ w: 390, h: 844 });
  useEffect(() => {
    const ukur = () => setLayarUk({ w: window.innerWidth, h: window.innerHeight });
    ukur();
    window.addEventListener("resize", ukur);
    return () => window.removeEventListener("resize", ukur);
  }, []);
  const desktop = layarUk.w >= 1000;
  const kiriPeta = desktop ? (diPeta ? 248 : 248 + 470) : 0;
  const padding = desktop
    ? { top: 110, bottom: 150, left: 60, right: 60 }
    : { top: 110, bottom: 250, left: 30, right: 30 };

  // ----- apa yang tampil di peta -----
  let petaRute = null, petaJalur: string | null = null, petaStasiun: string | null = stasiunPeta;
  if (diPeta) {
    if (layar.fokus === "rute") petaRute = rute; else petaJalur = fokusLegenda;
  } else if (desktop) {
    if (halaman.j === "rute") petaRute = rute;
    else if (halaman.j === "jalur") petaJalur = halaman.id;
    else if (halaman.j === "stasiun") petaStasiun = stasiunPeta ?? halaman.id;
    else petaJalur = fokusLegenda;
  }
  const stasiunRute = petaRute ? petaRute.langkah.flatMap((l) => (l.jenis === "naik" ? l.stasiun : [])) : [];
  const ketukStasiun = (id: string) => setStasiunPeta(id);

  // ----- isi halaman -----
  let isi: React.ReactNode;
  const h = halaman;
  if (h.j === "beranda") {
    isi = <Beranda
      onCari={() => buka({ j: "rute", fokusKe: true })}
      onRute={(a, t) => { aturRute(a, t); buka({ j: "rute", fokusKe: !a }); }}
      onJalur={(id) => buka({ j: "jalur", id })}
      onStasiun={(id) => buka({ j: "stasiun", id })}
      onTanya={() => buka({ j: "tanya" })}
      onPetaRute={() => { setMode("skema"); bukaPetaJalur(null); }}
      onTerdekat={terdekat}
      onTarif={() => buka({ j: "sumber", tab: "tarif" })}
      onJadwal={() => pilihNav({ j: "jadwal" })}
      onSumber={() => buka({ j: "sumber" })}
    />;
  } else if (h.j === "semua") {
    isi = <DaftarJalur onJalur={(id) => buka({ j: "jalur", id })} onKembali={kembali} />;
  } else if (h.j === "jalur") {
    isi = <DetailJalur key={h.id} id={h.id} onKembali={kembali} onStasiun={(id) => buka({ j: "stasiun", id })} onPeta={() => bukaPetaJalur(h.id)} onSumber={() => buka({ j: "sumber" })} />;
  } else if (h.j === "stasiun") {
    const s = stasiunById(h.id)!;
    const titik: TitikLabel = { jenis: "stasiun", id: s.id, label: namaUnik(s) };
    isi = <DetailStasiun key={h.id} id={h.id} onKembali={kembali}
      onDari={() => { aturRute(titik, tujuan); buka({ j: "rute", fokusKe: true }); }}
      onKe={() => { aturRute(asal, titik); buka({ j: "rute" }); }}
      onStasiun={(id) => buka({ j: "stasiun", id })}
      onJalur={(id) => buka({ j: "jalur", id })}
      onPeta={() => { bukaPetaJalur(null); if (halte(stasiunById(h.id)!)) setMode("asli"); setStasiunPeta(h.id); }}
    />;
  } else if (h.j === "rute") {
    isi = <PanelRute
      asal={asal} tujuan={tujuan}
      onAsal={(t) => aturRute(t, tujuan)} onTujuan={(t) => aturRute(asal, t)} onTukar={() => aturRute(tujuan, asal)}
      pilihan={pilihan} aktif={Math.min(aktif, Math.max(0, pilihan.length - 1))}
      pref={pref} onPref={(p) => { if (ikuti) berhentiIkuti(); setAktif(0); aturPref(() => p); }}
      onAktif={(i) => { if (ikuti) berhentiIkuti(); setAktif(i); }}
      fokusKe={h.fokusKe}
      ikuti={ikuti} onIkuti={() => (ikuti ? berhentiIkuti() : mulaiIkuti())} galatIkuti={galatIkuti}
      lewat={lewat} dekat={dekat} onStasiun={(id) => buka({ j: "stasiun", id })}
      onKembali={kembali} onPeta={bukaPetaRute} onSumber={() => buka({ j: "sumber" })}
    />;
  } else if (h.j === "tanya") {
    isi = <Tanya onKembali={kembali} onLihat={(a, t, k) => { aturRute(a, t, k); bukaPetaRute(); }} />;
  } else if (h.j === "jadwal") {
    isi = <Jadwal onJalur={(id) => buka({ j: "jalur", id })} onSumber={() => buka({ j: "sumber", tab: "jam" })} />;
  } else if (h.j === "sumber") {
    isi = <Sumber onKembali={kembali} tabAwal={h.tab} />;
  } else {
    isi = <Simpan onRute={(a, t) => { aturRute(a, t); buka({ j: "rute" }); }} onStasiun={(id) => buka({ j: "stasiun", id })} onJalur={(id) => buka({ j: "jalur", id })}
      onSemuaJalur={() => buka({ j: "semua" })} onCari={() => buka({ j: "rute", fokusKe: true })} />;
  }
  const navAktif = diPeta ? "peta" : h.j;
  const navBawah = !desktop && (diPeta || ["beranda", "simpan", "jadwal"].includes(h.j));

  return (
    <div className={`aplikasi ${diPeta ? "aplikasi--peta" : ""} ${desktop ? "aplikasi--lebar" : ""} ${navBawah ? "ada-nav" : ""}`}
      style={{ "--kiri-peta": `${kiriPeta}px` } as React.CSSProperties}>
      <div className="area-peta">
        <Peta
          fokusJalur={petaJalur}
          tampilTj={tampilTj && mode === "asli"}
          rute={petaRute}
          stasiunPilih={petaStasiun}
          titikAsal={petaRute && asal?.jenis === "tempat" ? koordinatTitik(asal) : null}
          titikTujuan={petaRute && tujuan?.jenis === "tempat" ? koordinatTitik(tujuan) : null}
          posisiku={posisiku ?? lokasiku}
          pusatkanKe={pusat}
          padding={padding}
          onStasiun={ketukStasiun}
        />
        {mode === "skema" && (desktop || diPeta) && (
          <PetaSkema sorot={petaJalur} onSorot={setFokusLegenda} onStasiun={ketukStasiun}
            sorotStasiun={petaStasiun ? [petaStasiun] : stasiunRute} />
        )}
      </div>

      {desktop && (
        <aside className="sisi">
          <div className="sisi-logo">
            <Image className="sisi-logo-ikon" src="/icon-192.png" alt="" width={44} height={44} priority />
            <b>Navo<small>KRL · MRT · LRT · TJ</small></b>
          </div>
          <nav className="sisi-nav" aria-label="Menu utama">
            {NAV.map((n) => (
              <button key={n.label} type="button" className={navAktif === n.layar.j ? "aktif" : ""} aria-current={navAktif === n.layar.j ? "page" : undefined} onClick={() => pilihNav(n.layar)}>
                <Ikon nama={n.ikon} ukuran={20} /> {n.label}
              </button>
            ))}
            <span className="sisi-pemisah" />
            <button type="button" className={navAktif === "rute" ? "aktif" : ""} onClick={() => pilihNav({ j: "rute", fokusKe: true })}><Ikon nama="rute" ukuran={20} /> Cari rute</button>
            <button type="button" className={navAktif === "semua" ? "aktif" : ""} onClick={() => pilihNav({ j: "semua" })}><Ikon nama="kereta" ukuran={20} /> Semua jalur</button>
            <button type="button" className={navAktif === "tanya" ? "aktif" : ""} onClick={() => pilihNav({ j: "tanya" })}><Ikon nama="tanya" ukuran={20} /> Tanya AI</button>
            <button type="button" className={navAktif === "sumber" ? "aktif" : ""} onClick={() => pilihNav({ j: "sumber" })}><Ikon nama="buku" ukuran={20} /> Sumber data</button>
          </nav>
          <p className="sisi-catatan">Data © OpenStreetMap.<br />Waktu tempuh perkiraan.</p>
        </aside>
      )}

      <div className="halaman" ref={gulir} aria-hidden={diPeta ? true : undefined}>
        <div className="halaman-isi" key={`${indeksHalaman}-${h.j}`}>{isi}</div>
      </div>

      {(diPeta || desktop) && (
        <LapisPeta
          mode={mode} onMode={setMode}
          onKembali={diPeta ? kembali : undefined}
          stasiun={stasiunPeta}
          onBukaStasiun={(id) => buka({ j: "stasiun", id })}
          onTutupStasiun={() => setStasiunPeta(null)}
          rute={petaRute}
          judulRute={tujuan ? `ke ${tujuan.label}` : undefined}
          onDetailRute={() => { if (diPeta) { if (halaman.j === "rute") kembali(); else buka({ j: "rute" }); } }}
          fokusJalur={petaJalur}
          onFokusJalur={setFokusLegenda}
          tampilTj={tampilTj}
          onTampilTj={setTampilTj}
          onLokasi={lokasiSaya}
          lokasiAktif={!!lokasiku}
        />
      )}

      {navBawah && (
        <nav className="nav-bawah" aria-label="Menu utama">
          {NAV.map((n) => (
            <button key={n.label} type="button" className={navAktif === n.layar.j ? "aktif" : ""} aria-current={navAktif === n.layar.j ? "page" : undefined} onClick={() => pilihNav(n.layar)}>
              <Ikon nama={n.ikon} ukuran={23} />
              <span>{n.label}</span>
            </button>
          ))}
        </nav>
      )}

      {pesan && <div className="toast" role="status"><Ikon nama="info" ukuran={20} /><span>{pesan}</span></div>}
      <AjakPasang />
      <SplashNavo />
    </div>
  );
}
