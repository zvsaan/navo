"use client";
// Hook lokasi pengguna untuk tombol "Lokasi saya" di peta & "Terdekat" di Beranda.
// Menyimpan cache posisi singkat (±60 detik) dalam sesi agar di iOS tidak memicu dialog izin GPS dua kali berturut-turut.
import { useEffect, useRef, useState } from "react";
import { stasiunTerdekat, type Koordinat } from "@/lib/jaringan";
import type { ModePeta } from "@/components/LapisPeta";

const PESAN_LOKASI_MATI = "Lokasi belum bisa dipakai di alamat ini. Pastikan situs dibuka lewat HTTPS.";
const UMUR_CACHE_MS = 60_000;

export function useLokasiPeta(
  mode: ModePeta,
  setMode: (m: ModePeta) => void,
  setPesan: (p: string) => void,
  onBukaStasiun: (id: string) => void,
) {
  const [lokasiku, setLokasiku] = useState<Koordinat | null>(null);
  const [pusat, setPusat] = useState(0);
  const pantauPeta = useRef<number | null>(null);
  const terakhir = useRef<{ titik: Koordinat; waktu: number } | null>(null);

  useEffect(() => () => {
    if (pantauPeta.current !== null) navigator.geolocation.clearWatch(pantauPeta.current);
  }, []);

  const bukaTerdekatDari = (titik: Koordinat) => {
    const [d] = stasiunTerdekat({ lon: titik[0], lat: titik[1] }, 1, 50000);
    setPesan(`${d.s.nama} · ±${d.meter >= 1000 ? `${(d.meter / 1000).toFixed(1)} km` : `${Math.round(d.meter)} m`} dari kamu`);
    onBukaStasiun(d.s.id);
  };

  function terdekat() {
    if (terakhir.current && Date.now() - terakhir.current.waktu < UMUR_CACHE_MS) {
      bukaTerdekatDari(terakhir.current.titik);
      return;
    }
    if (!navigator.geolocation || !window.isSecureContext) {
      setPesan(PESAN_LOKASI_MATI);
      return;
    }
    setPesan("Mencari stasiun terdekat…");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const titik: Koordinat = [p.coords.longitude, p.coords.latitude];
        terakhir.current = { titik, waktu: Date.now() };
        setLokasiku(titik);
        bukaTerdekatDari(titik);
      },
      () => setPesan("Izin lokasi ditolak atau GPS lemah."),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: UMUR_CACHE_MS },
    );
  }

  function lokasiSaya() {
    if (!navigator.geolocation || !window.isSecureContext) {
      setPesan(PESAN_LOKASI_MATI);
      return;
    }
    if (mode === "skema") setMode("asli");
    if (lokasiku) {
      setPusat((n) => n + 1);
      return;
    }
    if (pantauPeta.current !== null) return;
    setPesan("Mencari lokasimu…");
    let pertama = true;
    pantauPeta.current = navigator.geolocation.watchPosition(
      (p) => {
        const titik: Koordinat = [p.coords.longitude, p.coords.latitude];
        terakhir.current = { titik, waktu: Date.now() };
        setLokasiku(titik);
        if (pertama) {
          pertama = false;
          setPusat((n) => n + 1);
          setPesan("");
        }
      },
      () => {
        if (pantauPeta.current !== null) navigator.geolocation.clearWatch(pantauPeta.current);
        pantauPeta.current = null;
        setPesan("Izin lokasi ditolak atau GPS lemah.");
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 },
    );
  }

  return { lokasiku, pusat, lokasiSaya, terdekat };
}
