"use client";

// Daftarkan service worker (bisa di-install sebagai aplikasi + tetap terbuka saat sinyal jelek).
import { useEffect } from "react";
import { sinkronNotif } from "@/lib/notif-klien";

export default function DaftarSW() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).then(() => sinkronNotif()).catch(() => null);
    }
  }, []);
  return null;
}
