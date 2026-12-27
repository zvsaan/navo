"use client";
// Kerangka aplikasi.
// HP: halaman penuh bertumpuk + navigasi bawah; layar "peta" = peta rute skematik / peta asli dengan kartu mengambang.
// Laptop: sidebar navigasi | kolom halaman | peta selalu terlihat (layar "peta" melebarkan peta).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Peta, { type Lapisan } from "./Peta";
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
import Jadwal, { PapanJadwal } from "./panel/Jadwal";
import Cuaca from "./panel/Cuaca";
import { useCuaca } from "@/lib/cuaca-klien";
import { useKini } from "@/lib/kini";
import { useTema } from "@/lib/tema";
import { tanggalRencana, WAKTU_SEKARANG, type RencanaWaktu } from "@/lib/operasional";
import { cuacaDi, stasiunIdTerdampak } from "@/lib/cuaca";
import { cariFiturWilayah, muatWilayah, ringkasWilayah, wilayahSudahSiap, type DataWilayah } from "@/lib/wilayah";
import { stasiunById, stasiunTerdekat, jarak, jalurById, jalurBus, halte, namaUnik, type Koordinat } from "@/lib/jaringan";
import { pilihanRute, koordinatTitik, pengingatTurun } from "@/lib/rute";
import { useRiwayat, usePrefRute, samaTitik, type TitikLabel } from "@/lib/simpanan";
import { rapikanPref } from "./PreferensiRute";
import { kelompok } from "@/lib/jadwal";
import { BERANDA, dariAlamat, judulLayar, keAlamat, tulisTitik, type Konteks, type Layar } from "@/lib/alamat";

/** Browser hanya mengizinkan lokasi di alamat aman (HTTPS), jadi fitur ini aktif setelah Navo online. */
const PESAN_LOKASI_MATI = "Lokasi belum bisa dipakai di alamat ini. Nanti aktif setelah Navo online.";

/** Tulis tumpukan halaman ke riwayat browser; alamatnya dari halaman paling atas. */
function tulisRiwayat(t: Layar[], cara: "push" | "replace", k: Konteks) {
  const url = keAlamat(t[t.length - 1], k);
  if (cara === "push") window.history.pushState({ navo: t }, "", url);
  else window.history.replaceState({ navo: t }, "", url);
}
const samaT = (a: TitikLabel | null, b: TitikLabel | null) => (a && tulisTitik(a)) === (b && tulisTitik(b));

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
  const [cuacaPeta, setCuacaPeta] = useState(false);
  const [wilayahPeta, setWilayahPeta] = useState(false);
  const [dataWilayah, setDataWilayah] = useState<DataWilayah | null>(() => wilayahSudahSiap());
  const [wilayahMemuat, setWilayahMemuat] = useState(false);
  const [wilayahGalat, setWilayahGalat] = useState(false);
  const [wilayahPilih, setWilayahPilih] = useState<string | null>(null);
  const [tema, gantiTema] = useTema();
  const [rencanaWaktu, setRencanaWaktu] = useState<RencanaWaktu>(WAKTU_SEKARANG);
  const { data: dataCuaca } = useCuaca();
  const kini = useKini();
  const kiniCuaca = kini?.getTime() ?? 0;
  const waktuBerangkat = useMemo(
    () => (rencanaWaktu.mode === "jadwal" ? tanggalRencana(rencanaWaktu, kini ?? new Date()) : undefined),
    [rencanaWaktu, kini],
  );
  const stasiunWaspada = useMemo(() => {
    if (!cuacaPeta || !dataCuaca) return undefined;
    return new Set(dataCuaca.peringatan.filter((p) => p.sampai > kiniCuaca).flatMap(stasiunIdTerdampak));
  }, [cuacaPeta, dataCuaca, kiniCuaca]);
  const ringkasWilayahAktif = useMemo(() => {
    if (!wilayahPeta || !dataWilayah || !wilayahPilih) return null;
    const f = cariFiturWilayah(dataWilayah, wilayahPilih);
    return f ? ringkasWilayah(f) : null;
  }, [wilayahPeta, dataWilayah, wilayahPilih]);
  const cuacaWilayahAktif = useMemo(() => {
    if (!ringkasWilayahAktif || !dataCuaca || !kiniCuaca) return null;
    return cuacaDi({ lat: ringkasWilayahAktif.wilayah.labelLat, lon: ringkasWilayahAktif.wilayah.labelLon }, dataCuaca, kiniCuaca);
  }, [ringkasWilayahAktif, dataCuaca, kiniCuaca]);
  const daftarKota = useMemo(() => dataWilayah?.kota.features.map((f) => f.properties) ?? [], [dataWilayah]);

  const gantiMode = (m: ModePeta) => {
    setMode(m);
    if (m === "skema") {
      setWilayahPeta(false);
      setWilayahPilih(null);
    }
  };
  const sakelarWilayah = () => {
    if (wilayahPeta) {
      setWilayahPeta(false);
      setWilayahPilih(null);
      return;
    }
    if (mode === "skema") setMode("asli");
    setStasiunPeta(null);
    setWilayahPeta(true);
    if (!dataWilayah && !wilayahMemuat) {
      setWilayahMemuat(true);
      setWilayahGalat(false);
      muatWilayah()
        .then((d) => setDataWilayah(d))
        .catch(() => setWilayahGalat(true))
        .finally(() => setWilayahMemuat(false));
    }
  };
  const pilihWilayah = (id: string | null) => {
    if (id) setStasiunPeta(null);
    setWilayahPilih(id);
  };
  const [lapisan, setLapisan] = useState<Lapisan>("semua");
  const [pesan, setPesan] = useState("");
  const [, aturRiwayat] = useRiwayat();
  const gulir = useRef<HTMLDivElement>(null);

  // ----- navigasi: tumpukan halaman = riwayat browser, tiap halaman punya alamat -----
  // Riwayat selalu berawal dari Beranda, jadi tombol kembali tidak pernah keluar aplikasi
  // kecuali dari Beranda. Menu utama (Beranda/Peta/Tersimpan/Jadwal) tidak menumpuk.
  const [siap, setSiap] = useState(false);
  const ktx = useRef<Konteks>({ asal: null, tujuan: null, jalurPeta: null });
  const keNav = useRef<Layar | null>(null);
  useLayoutEffect(() => { ktx.current = { asal, tujuan, jalurPeta: fokusLegenda }; });

  const buka = (l: Layar) => {
    const t = [...tumpuk, l];
    setTumpuk(t);
    if (l.j === "jalur") setLapisan(kelompok(l.id));
    setStasiunPeta(null);
    tulisRiwayat(t, "push", ktx.current);
  };
  const kembali = () => { if (tumpuk.length > 1) window.history.back(); };
  const pilihNav = (l: Layar) => {
    setStasiunPeta(null);
    setFokusLegenda(null);
    const n = tumpuk.length - 1;
    if (l.j === "beranda") { if (n > 0) window.history.go(-n); return; }
    const t = [BERANDA, l], k = { ...ktx.current, jalurPeta: null };
    if (n === 0) { setTumpuk(t); tulisRiwayat(t, "push", k); }
    else if (n === 1) { setTumpuk(t); tulisRiwayat(t, "replace", k); }
    else { keNav.current = l; window.history.go(-(n - 1)); } // mundur ke entri menu, lalu diganti di popstate
  };

  useLayoutEffect(() => {
    // alamat → halaman. Dibaca di browser (bukan di server) supaya juga jalan saat offline lewat service worker.
    const h = dariAlamat(location.pathname, location.search);
    const k = { asal: h.asal, tujuan: h.tujuan, jalurPeta: h.jalurPeta };
    const lama = window.history.state?.navo as Layar[] | undefined;
    // refresh: riwayat lama masih ada di history.state, pakai lagi bila cocok dengan alamat
    const pakaiLama = Array.isArray(lama) && lama.length > 0 && keAlamat(lama[lama.length - 1], k).split("?")[0] === location.pathname;
    const t = pakaiLama ? lama : h.tumpuk;
    const atas = t[t.length - 1];
    // alamat browser baru bisa dibaca setelah hidrasi (server tidak tahu), jadi state diisi di sini sekali
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTumpuk(t);
    setAsal(h.asal); setTujuan(h.tujuan); setFokusLegenda(h.jalurPeta);
    if (h.jalurPeta) setLapisan(kelompok(h.jalurPeta));
    if ((atas.j === "peta" && atas.fokus === "rute") || (h.jalurPeta && jalurBus(jalurById(h.jalurPeta)!))) setMode("asli");
    if (pakaiLama) { setSiap(true); return; }
    // link langsung: bangun riwayat Beranda → induk → halaman ini. Ditunda satu giliran supaya
    // router Next.js sudah memasang pushState-nya (state-nya wajib ikut, kalau tidak back = reload).
    const id = setTimeout(() => {
      tulisRiwayat(t.slice(0, 1), "replace", k);
      for (let i = 1; i < t.length; i++) tulisRiwayat(t.slice(0, i + 1), "push", k);
      setSiap(true);
    }, 0);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    const pop = (e: PopStateEvent) => {
      const h = dariAlamat(location.pathname, location.search);
      let t: Layar[] = Array.isArray(e.state?.navo) ? e.state.navo : h.tumpuk;
      if (keNav.current) {
        t = [BERANDA, keNav.current];
        keNav.current = null;
        tulisRiwayat(t, "replace", { ...ktx.current, jalurPeta: null });
      }
      setTumpuk(t);
      setStasiunPeta(null);
      // kembali ke halaman rute/peta lama: pulihkan asal-tujuan & jalur yang tertulis di alamatnya
      const atas = t[t.length - 1];
      if (atas.j === "rute" || (atas.j === "peta" && atas.fokus === "rute")) {
        if (!samaT(ktx.current.asal, h.asal) || !samaT(ktx.current.tujuan, h.tujuan)) { setAsal(h.asal); setTujuan(h.tujuan); setAktif(0); }
      } else if (atas.j === "peta") { setFokusLegenda(h.jalurPeta); if (h.jalurPeta) setLapisan(kelompok(h.jalurPeta)); }
    };
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);

  // alamat & judul tab ikut keadaan halaman (mis. asal/tujuan diganti di halaman rute)
  useEffect(() => {
    if (!siap) return;
    const k = { asal, tujuan, jalurPeta: fokusLegenda };
    if (keAlamat(layar, k) !== location.pathname + location.search) tulisRiwayat(tumpuk, "replace", k);
    // judul juga diulang sebentar kemudian: metadata Next.js dialirkan setelah halaman tampil dan bisa menimpanya
    const judul = judulLayar(layar, k);
    document.title = judul;
    const id = setTimeout(() => { document.title = judul; }, 400);
    return () => clearTimeout(id);
  }, [siap, tumpuk, layar, asal, tujuan, fokusLegenda]);
  useEffect(() => { gulir.current?.scrollTo({ top: 0 }); }, [halaman]);
  useEffect(() => { if (!pesan) return; const t = setTimeout(() => setPesan(""), 3500); return () => clearTimeout(t); }, [pesan]);

  // ----- rute -----
  const [prefMentah, aturPref] = usePrefRute();
  const pref = useMemo(() => rapikanPref(prefMentah), [prefMentah]);
  const pilihan = useMemo(() => (asal && tujuan ? pilihanRute(asal, tujuan, pref, waktuBerangkat) : []), [asal, tujuan, pref, waktuBerangkat]);
  const rute = pilihan[Math.min(aktif, pilihan.length - 1)] ?? null;

  const [ikuti, setIkuti] = useState(false);
  const [posisiku, setPosisiku] = useState<Koordinat | null>(null);
  const [maju, setMaju] = useState(-1);
  const [dekat, setDekat] = useState<string | null>(null);
  const [galatIkuti, setGalatIkuti] = useState("");
  const pantau = useRef<number | null>(null);
  const urutStasiun = useMemo(() => (rute ? rute.langkah.flatMap((l) => (l.jenis === "naik" ? l.stasiun : [])) : []), [rute]);
  const lewat = useMemo(() => new Set(maju >= 0 ? urutStasiun.slice(0, maju) : []), [urutStasiun, maju]);
  const pengingat = useMemo(() => (ikuti && rute ? pengingatTurun(rute, dekat) : null), [ikuti, rute, dekat]);
  const pengingatTerakhir = useRef("");

  useEffect(() => {
    if (!pengingat) return;
    const kunci = `${pengingat.stasiunId}:${pengingat.tahap}`;
    if (pengingatTerakhir.current === kunci) return;
    pengingatTerakhir.current = kunci;
    try { navigator.vibrate?.([180, 90, 180]); } catch { /* tidak didukung */ }
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        const ac = new AC();
        [880, 1175].forEach((freq, i) => {
          const o = ac.createOscillator(), g = ac.createGain();
          o.type = "sine"; o.frequency.value = freq;
          g.gain.setValueAtTime(0.001, ac.currentTime + i * 0.16);
          g.gain.exponentialRampToValueAtTime(0.14, ac.currentTime + i * 0.16 + 0.02);
          g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + i * 0.16 + 0.28);
          o.connect(g); g.connect(ac.destination);
          o.start(ac.currentTime + i * 0.16); o.stop(ac.currentTime + i * 0.16 + 0.3);
        });
        setTimeout(() => ac.close().catch(() => {}), 700);
      }
    } catch { /* audio diblokir browser */ }
  }, [pengingat]);

  function berhentiIkuti() {
    if (pantau.current !== null) navigator.geolocation.clearWatch(pantau.current);
    pantau.current = null;
    pengingatTerakhir.current = "";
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
  /** Sorot satu jalur di peta; filter moda ikut pindah ke moda jalur itu (KRL Bogor → KRL). */
  const sorotJalur = (id: string | null) => {
    setFokusLegenda(id);
    if (id) setLapisan(kelompok(id));
  };
  const bukaPetaJalur = (id: string | null) => {
    // jalur TransJakarta tidak ada di peta skema: buka peta asli
    if (id && jalurBus(jalurById(id)!)) setMode("asli");
    sorotJalur(id); buka({ j: "peta", fokus: "jaringan" });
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
  const ketukStasiun = (id: string) => {
    setWilayahPilih(null);
    setStasiunPeta(id);
  };

  // ----- isi halaman -----
  let isi: React.ReactNode;
  const h = halaman;
  if (h.j === "beranda") {
    isi = <Beranda
      onCari={() => buka({ j: "rute", fokusKe: true })}
      onRute={(a, t) => { aturRute(a, t); buka({ j: "rute", fokusKe: !a }); }}
      onJalur={(id) => buka({ j: "jalur", id })}
      onModa={(moda) => buka({ j: "semua", moda })}
      onStasiun={(id) => buka({ j: "stasiun", id })}
      onTanya={() => buka({ j: "tanya" })}
      onPetaRute={() => { setMode("skema"); bukaPetaJalur(null); }}
      onTerdekat={terdekat}
      onTarif={() => buka({ j: "sumber", tab: "tarif" })}
      onJadwal={() => pilihNav({ j: "jadwal" })}
      onCuaca={() => buka({ j: "cuaca" })}
      onSumber={() => buka({ j: "sumber" })}
      onLegal={() => buka({ j: "sumber", tab: "legal" })}
      tema={tema}
      onGantiTema={gantiTema}
    />;
  } else if (h.j === "semua") {
    isi = <DaftarJalur key={h.moda ?? "semua"} moda={h.moda} onJalur={(id) => buka({ j: "jalur", id })} onKembali={kembali} />;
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
      onJadwal={() => buka({ j: "jadwal", id: h.id })}
      onCuaca={() => buka({ j: "cuaca" })}
    />;
  } else if (h.j === "rute") {
    isi = <PanelRute
      asal={asal} tujuan={tujuan}
      onAsal={(t) => aturRute(t, tujuan)} onTujuan={(t) => aturRute(asal, t)} onTukar={() => aturRute(tujuan, asal)}
      pilihan={pilihan} aktif={Math.min(aktif, Math.max(0, pilihan.length - 1))}
      pref={pref} onPref={(p) => { if (ikuti) berhentiIkuti(); setAktif(0); aturPref(() => p); }}
      rencanaWaktu={rencanaWaktu}
      onRencanaWaktu={(w) => { setAktif(0); setRencanaWaktu(w); }}
      waktuBerangkat={waktuBerangkat}
      onAktif={(i) => { if (ikuti) berhentiIkuti(); setAktif(i); }}
      fokusKe={h.fokusKe}
      ikuti={ikuti} onIkuti={() => (ikuti ? berhentiIkuti() : mulaiIkuti())} galatIkuti={galatIkuti}
      lewat={lewat} dekat={dekat} pengingat={pengingat} onStasiun={(id) => buka({ j: "stasiun", id })}
      onKembali={kembali} onPeta={bukaPetaRute} onSumber={() => buka({ j: "sumber" })}
    />;
  } else if (h.j === "tanya") {
    isi = <Tanya onKembali={kembali} onLihat={(a, t, k) => { aturRute(a, t, k); bukaPetaRute(); }} />;
  } else if (h.j === "jadwal") {
    isi = h.id
      ? <PapanJadwal key={h.id} id={h.id} onKembali={kembali} onDetail={(id) => buka({ j: "stasiun", id })} onSumber={() => buka({ j: "sumber", tab: "jam" })} />
      : <Jadwal onStasiun={(id) => buka({ j: "jadwal", id })} onSumber={() => buka({ j: "sumber", tab: "jam" })} />;
  } else if (h.j === "sumber") {
    isi = <Sumber onKembali={kembali} tabAwal={h.tab} />;
  } else if (h.j === "cuaca") {
    isi = <Cuaca onKembali={kembali} />;
  } else {
    isi = <Simpan onRute={(a, t) => { aturRute(a, t); buka({ j: "rute" }); }} onStasiun={(id) => buka({ j: "stasiun", id })} onJalur={(id) => buka({ j: "jalur", id })}
      onSemuaJalur={() => buka({ j: "semua" })} onCari={() => buka({ j: "rute", fokusKe: true })} />;
  }
  // HP: peta (WebGL + ±1 MB JS + ubin) baru dijalankan saat layar peta pertama kali dibuka, lalu dibiarkan hidup
  const [petaHidup, setPetaHidup] = useState(false);
  if ((desktop || diPeta) && !petaHidup) setPetaHidup(true);
  const navAktif = diPeta ? "peta" : h.j;
  const navBawah = !desktop && (diPeta || h.j === "beranda" || h.j === "simpan" || (h.j === "jadwal" && !h.id));

  return (
    <div className={`aplikasi ${diPeta ? "aplikasi--peta" : ""} ${desktop ? "aplikasi--lebar" : ""} ${navBawah ? "ada-nav" : ""}`}
      style={{ "--kiri-peta": `${kiriPeta}px` } as React.CSSProperties}>
      <div className="area-peta">
        {petaHidup && <Peta
          fokusJalur={petaJalur}
          lapisan={mode === "asli" ? lapisan : "semua"}
          rute={petaRute}
          stasiunPilih={petaStasiun}
          titikAsal={petaRute && asal?.jenis === "tempat" ? koordinatTitik(asal) : null}
          titikTujuan={petaRute && tujuan?.jenis === "tempat" ? koordinatTitik(tujuan) : null}
          posisiku={posisiku ?? lokasiku}
          pusatkanKe={pusat}
          padding={padding}
          onStasiun={ketukStasiun}
          cuaca={cuacaPeta ? dataCuaca : null}
          wilayah={wilayahPeta && mode === "asli" ? dataWilayah : null}
          wilayahPilih={wilayahPilih}
          onWilayah={pilihWilayah}
          gelap={tema === "gelap"}
        />}
        {mode === "skema" && (desktop || diPeta) && (
          <PetaSkema sorot={petaJalur} onSorot={sorotJalur} onStasiun={ketukStasiun}
            sorotStasiun={petaStasiun ? [petaStasiun] : stasiunRute} waspada={stasiunWaspada} />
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
            <button type="button" onClick={gantiTema}><Ikon nama={tema === "gelap" ? "cerah" : "bulan"} ukuran={20} /> {tema === "gelap" ? "Mode terang" : "Mode gelap"}</button>
          </nav>
          <p className="sisi-catatan">
            Data © OpenStreetMap · Sumber cuaca: BMKG.<br />
            <button type="button" className="sisi-tautan" onClick={() => pilihNav({ j: "sumber", tab: "legal" })}>Privasi, Ketentuan & Disclaimer</button>
          </p>
        </aside>
      )}

      <div className="halaman" ref={gulir} aria-hidden={diPeta ? true : undefined}>
        <div className="halaman-isi" key={`${indeksHalaman}-${h.j}`}>{isi}</div>
      </div>

      {(diPeta || desktop) && (
        <LapisPeta
          mode={mode} onMode={gantiMode}
          onKembali={diPeta && tumpuk.length > 2 ? kembali : undefined}
          stasiun={stasiunPeta}
          onBukaStasiun={(id) => buka({ j: "stasiun", id })}
          onTutupStasiun={() => setStasiunPeta(null)}
          rute={petaRute}
          judulRute={tujuan ? `ke ${tujuan.label}` : undefined}
          onDetailRute={() => { if (diPeta) { if (halaman.j === "rute") kembali(); else buka({ j: "rute" }); } }}
          fokusJalur={petaJalur}
          onFokusJalur={sorotJalur}
          lapisan={lapisan}
          onLapisan={setLapisan}
          onLokasi={lokasiSaya}
          lokasiAktif={!!lokasiku}
          cuaca={cuacaPeta}
          onCuaca={() => setCuacaPeta((v) => !v)}
          onBukaCuaca={() => buka({ j: "cuaca" })}
          wilayah={wilayahPeta && mode === "asli"}
          wilayahMemuat={wilayahMemuat}
          wilayahGalat={wilayahGalat}
          daftarKota={daftarKota}
          ringkasWilayah={ringkasWilayahAktif}
          cuacaWilayah={cuacaWilayahAktif}
          onWilayah={sakelarWilayah}
          onPilihWilayah={pilihWilayah}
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
