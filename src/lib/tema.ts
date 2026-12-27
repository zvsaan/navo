"use client";
// Manajemen mode gelap / terang. Default mengikuti preferensi OS; sekali ditekan pengguna,
// disimpan di localStorage ("navo-tema") dan langsung mengubah data-tema + warna status bar HP.
import { useEffect, useState } from "react";

export type Tema = "terang" | "gelap";
export const KUNCI_TEMA = "navo-tema";

function temaBrowser(): Tema {
  if (typeof document === "undefined") return "terang";
  if (document.documentElement.dataset.tema === "gelap") return "gelap";
  if (document.documentElement.dataset.tema === "terang") return "terang";
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "gelap" : "terang";
}

function terapkanDom(t: Tema) {
  document.documentElement.dataset.tema = t;
  document.documentElement.style.colorScheme = t;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.content = t === "gelap" ? "#0F172A" : "#F5F8FC";
}

export function useTema(): [Tema, () => void] {
  const [tema, setTema] = useState<Tema>("terang");

  useEffect(() => {
    const awal = temaBrowser();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTema(awal);
    terapkanDom(awal);
    // jika pengguna belum memilih manual, ikut perubahan tema OS
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!mq) return;
    const ubah = (e: MediaQueryListEvent) => {
      try { if (localStorage.getItem(KUNCI_TEMA)) return; } catch { /* ignore */ }
      const baru: Tema = e.matches ? "gelap" : "terang";
      setTema(baru);
      terapkanDom(baru);
    };
    mq.addEventListener?.("change", ubah);
    return () => mq.removeEventListener?.("change", ubah);
  }, []);

  const ganti = () => {
    setTema((lama) => {
      const baru: Tema = lama === "gelap" ? "terang" : "gelap";
      try { localStorage.setItem(KUNCI_TEMA, baru); } catch { /* ignore */ }
      terapkanDom(baru);
      return baru;
    });
  };

  return [tema, ganti];
}
