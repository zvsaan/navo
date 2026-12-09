"use client";

// Daftarkan service worker (bisa di-install sebagai aplikasi + tetap terbuka saat sinyal jelek).
import { useEffect } from "react";

export default function DaftarSW() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => null);
    }
  }, []);
  return null;
}
