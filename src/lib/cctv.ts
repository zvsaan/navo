// Kamera publik dekat stasiun: kamera stasiun Kemenhub (hanya bisa dibuka di situs mereka)
// dan kamera jalan Pemprov DKI (Bali Tower, boleh di-embed). Daftar disusun manual.
import data from "@/data/cctv.json";

export type KameraJalan = { nama: string; url: string };
export type CctvStasiun = { kemenhub: string[]; jalan: KameraJalan[] };

const daftar = data as Record<string, { kemenhub?: string[]; jalan?: KameraJalan[] }>;

export function cctvStasiun(id: string): CctvStasiun | null {
  const e = daftar[id];
  if (!e) return null;
  const hasil = { kemenhub: e.kemenhub ?? [], jalan: e.jalan ?? [] };
  return hasil.kemenhub.length || hasil.jalan.length ? hasil : null;
}

export const urlKemenhub = (kode: string) => `https://cctv-stasiun.kemenhub.go.id/stream.html?src=${encodeURIComponent(kode)}`;
export const urlSnapshot = (url: string, t: number) => `${url}/preview.jpg?t=${t}`;
export const urlEmbed = (url: string) => `${url}/embed.html`;
