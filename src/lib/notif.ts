// Notifikasi peringatan dini BMKG: logika murni (siapa dikirimi apa). Penyimpanan & pengiriman di notif-server.ts.
import { stasiunById, stasiunRel, halte, jarak } from "./jaringan";
import { namaPendek } from "./skema-tata";
import { jamWib, stasiunIdTerdampak, type Peringatan } from "./cuaca";
import type { RuteTersimpan, TitikLabel } from "./simpanan";

/** Satu perangkat yang berlangganan. terkirim = id peringatan yang sudah dikirim (dibatasi 50 terakhir). */
export type Langganan = {
  endpoint: string; keys: { p256dh: string; auth: string };
  stasiun: string[]; terkirim: string[]; diubah: number;
};
export type Kiriman = { endpoint: string; peringatan: Peringatan; stasiun: string[] };
export const MAKS_STASIUN = 40;
const JAM = 3_600_000;

/** Stasiun rel untuk satu titik: stasiun itu sendiri, atau stasiun rel terdekat (maks. 3 km) dari tempat/halte. */
function stasiunRelUntuk(t: TitikLabel): string | null {
  const titik = t.jenis === "stasiun" ? stasiunById(t.id) : { lat: t.lat, lon: t.lon };
  if (!titik) return null;
  if (t.jenis === "stasiun" && "jaringan" in titik && !halte(titik)) return titik.id;
  let terbaik: string | null = null, m = 3000;
  for (const s of stasiunRel) { const d = jarak(titik, s); if (d < m) { m = d; terbaik = s.id; } }
  return terbaik;
}

/** Stasiun yang dipantau: asal & tujuan rute tersimpan, stasiun tersimpan, dan 3 rute terakhir. */
export function stasiunPantau(rute: RuteTersimpan[], stasiun: string[], riwayat: RuteTersimpan[]): string[] {
  const hasil = new Set<string>();
  for (const r of [...rute, ...riwayat.slice(0, 3)]) for (const t of [r.asal, r.tujuan]) { const id = stasiunRelUntuk(t); if (id) hasil.add(id); }
  for (const id of stasiun) { const s = stasiunById(id); if (s && !halte(s)) hasil.add(id); }
  return [...hasil].slice(0, MAKS_STASIUN);
}

/** Tidak kirim notifikasi pukul 22.00–05.00 WIB. */
export function jamSenyap(kini: number) {
  const h = new Date(kini + 7 * JAM).getUTCHours();
  return h >= 22 || h < 5;
}

/** Peringatan yang berlaku (atau mulai ≤1 jam lagi) dan mengenai stasiun pantauan, belum pernah dikirim ke perangkat itu. */
export function pilihKiriman(daftar: Langganan[], peringatan: Peringatan[], kini: number): Kiriman[] {
  if (jamSenyap(kini)) return [];
  const aktif = peringatan.filter((p) => p.mulai - JAM <= kini && kini < p.sampai);
  const hasil: Kiriman[] = [];
  for (const l of daftar) for (const p of aktif) {
    if (l.terkirim.includes(p.id)) continue;
    const kena = stasiunIdTerdampak(p).filter((id) => l.stasiun.includes(id));
    if (kena.length) hasil.push({ endpoint: l.endpoint, peringatan: p, stasiun: [...new Set(kena.map((id) => namaPendek(stasiunById(id)!.nama)))] });
  }
  return hasil;
}

export function isiNotif(k: Kiriman) {
  const n = k.stasiun;
  const daftar = n.slice(0, 2).join(", ") + (n.length > 2 ? `, +${n.length - 2} lainnya` : "");
  return {
    title: `Peringatan BMKG: ${k.peringatan.kejadian.toLowerCase()}`,
    body: `Dekat stasiun ${daftar} sampai ${jamWib(k.peringatan.sampai)} WIB.`,
    url: "/cuaca",
    tag: k.peringatan.id,
  };
}
