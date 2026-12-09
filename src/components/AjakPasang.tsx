"use client";
// Ajakan memasang aplikasi saat pertama dibuka:
// - Android/Chrome (event beforeinstallprompt): tombol "Pasang" memanggil dialog pasang bawaan.
// - iOS (tidak ada event): petunjuk "Bagikan → Tambah ke Layar Utama".
// Tidak muncul kalau sudah terpasang; kalau ditutup, muncul lagi setelah beberapa hari.
import { useEffect, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Ikon from "./Ikon";

type PromptPasang = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
type Mode = "android" | "ios" | null;

const KUNCI = "navo:pasang";
const JEDA_HARI = 3;
const TERPASANG = "terpasang";

let tundaan: PromptPasang | null = null;
const pendengar = new Set<() => void>();
const kabari = () => pendengar.forEach((f) => f());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); tundaan = e as PromptPasang; kabari(); });
  window.addEventListener("appinstalled", () => { tundaan = null; localStorage.setItem(KUNCI, TERPASANG); kabari(); });
}

const langganan = (f: () => void) => { pendengar.add(f); return () => { pendengar.delete(f); }; };

function modeSekarang(): Mode {
  const mandiri = matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (mandiri) return null;
  const tanda = localStorage.getItem(KUNCI);
  if (tanda === TERPASANG || (tanda && Date.now() - Number(tanda) < JEDA_HARI * 86_400_000)) return null;
  if (tundaan) return "android";
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return ios ? "ios" : null;
}

function tutup() {
  localStorage.setItem(KUNCI, String(Date.now()));
  kabari();
}

async function pasang() {
  if (!tundaan) return;
  await tundaan.prompt();
  const { outcome } = await tundaan.userChoice;
  tundaan = null;
  if (outcome === "accepted") { localStorage.setItem(KUNCI, TERPASANG); kabari(); } else tutup();
}

export default function AjakPasang() {
  const mode = useSyncExternalStore(langganan, modeSekarang, () => null);
  const [siap, setSiap] = useState(false); // beri jeda sebentar supaya tidak langsung menutupi layar

  useEffect(() => {
    const t = setTimeout(() => setSiap(true), 1500);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!mode || !siap) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") tutup(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [mode, siap]);

  if (!mode || !siap) return null;
  return (
    <div className="pasang-latar" onClick={tutup}>
      <div className="pasang" role="dialog" aria-modal="true" aria-labelledby="pasang-judul" onClick={(e) => e.stopPropagation()}>
        <div className="pasang-kepala">
          <Image src="/icon-192.png" alt="" width={56} height={56} className="pasang-logo" />
          <div>
            <b id="pasang-judul">Pasang Navo</b>
            <small>Buka langsung dari layar utama, lebih cepat, dan tetap bisa dibuka saat sinyal jelek.</small>
          </div>
        </div>
        {mode === "ios" && (
          <ol className="pasang-langkah">
            <li><span>1</span><p>Ketuk tombol <b>Bagikan</b> <Ikon nama="bagikan" ukuran={16} /> di bar Safari</p></li>
            <li><span>2</span><p>Pilih <b>Tambah ke Layar Utama</b></p></li>
          </ol>
        )}
        <div className="pasang-aksi">
          <button type="button" className="tombol-lunak" onClick={tutup}>{mode === "ios" ? "Mengerti" : "Nanti saja"}</button>
          {mode === "android" && <button type="button" className="tombol-utama" onClick={pasang}>Pasang</button>}
        </div>
      </div>
    </div>
  );
}
