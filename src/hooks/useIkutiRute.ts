"use client";
// Hook mode "Ikuti rute": memantau posisi GPS terhadap stasiun pada rute terpilih,
// menandai stasiun yang dilewati, serta memicu pengingat getar & nada bunyi 1 pemberhentian sebelum turun/transit.
import { useEffect, useMemo, useRef, useState } from "react";
import { jarak, stasiunById, type Koordinat } from "@/lib/jaringan";
import { pengingatTurun, type PilihanRute } from "@/lib/rute";

const PESAN_LOKASI_MATI = "Lokasi belum bisa dipakai di alamat ini. Pastikan situs dibuka lewat HTTPS.";

function bunyikanNadaPengingat() {
  try { navigator.vibrate?.([180, 90, 180]); } catch { /* tidak didukung */ }
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ac = new AC();
    [880, 1175].forEach((freq, i) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = "sine";
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.001, ac.currentTime + i * 0.16);
      g.gain.exponentialRampToValueAtTime(0.14, ac.currentTime + i * 0.16 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + i * 0.16 + 0.28);
      o.connect(g);
      g.connect(ac.destination);
      o.start(ac.currentTime + i * 0.16);
      o.stop(ac.currentTime + i * 0.16 + 0.3);
    });
    setTimeout(() => ac.close().catch(() => {}), 700);
  } catch { /* audio diblokir browser */ }
}

export function useIkutiRute(rute: PilihanRute | null) {
  const [ikuti, setIkuti] = useState(false);
  const [posisiku, setPosisiku] = useState<Koordinat | null>(null);
  const [maju, setMaju] = useState(-1);
  const [dekat, setDekat] = useState<string | null>(null);
  const [galatIkuti, setGalatIkuti] = useState("");
  const pantau = useRef<number | null>(null);
  const pengingatTerakhir = useRef("");

  const urutStasiun = useMemo(() => (rute ? rute.langkah.flatMap((l) => (l.jenis === "naik" ? l.stasiun : [])) : []), [rute]);
  const lewat = useMemo(() => new Set(maju >= 0 ? urutStasiun.slice(0, maju) : []), [urutStasiun, maju]);
  const pengingat = useMemo(() => (ikuti && rute ? pengingatTurun(rute, dekat) : null), [ikuti, rute, dekat]);

  useEffect(() => {
    if (!pengingat) return;
    const kunci = `${pengingat.stasiunId}:${pengingat.tahap}`;
    if (pengingatTerakhir.current === kunci) return;
    pengingatTerakhir.current = kunci;
    bunyikanNadaPengingat();
  }, [pengingat]);

  useEffect(() => () => {
    if (pantau.current !== null) navigator.geolocation.clearWatch(pantau.current);
  }, []);

  function berhentiIkuti() {
    if (pantau.current !== null) navigator.geolocation.clearWatch(pantau.current);
    pantau.current = null;
    pengingatTerakhir.current = "";
    setIkuti(false);
    setPosisiku(null);
    setMaju(-1);
    setDekat(null);
    setGalatIkuti("");
  }

  function mulaiIkuti() {
    if (!navigator.geolocation || !window.isSecureContext) {
      setGalatIkuti(PESAN_LOKASI_MATI);
      return;
    }
    setIkuti(true);
    setGalatIkuti("");
    const urut = urutStasiun;
    pantau.current = navigator.geolocation.watchPosition(
      (p) => {
        const titik = { lon: p.coords.longitude, lat: p.coords.latitude };
        setPosisiku([titik.lon, titik.lat]);
        let terbaik = -1, dTerbaik = Infinity;
        urut.forEach((id, i) => {
          const d = jarak(titik, stasiunById(id)!);
          if (d < dTerbaik) { dTerbaik = d; terbaik = i; }
        });
        if (terbaik >= 0 && dTerbaik < 700) {
          setDekat(urut[terbaik]);
          setMaju((m) => Math.max(m, terbaik));
        } else {
          setDekat(null);
        }
      },
      () => setGalatIkuti("Izin lokasi ditolak atau GPS lemah."),
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 },
    );
  }

  return { ikuti, posisiku, lewat, dekat, pengingat, galatIkuti, mulaiIkuti, berhentiIkuti };
}
