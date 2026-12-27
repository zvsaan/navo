// Cari tempat (mall, kantor, kampus, alamat) lewat Photon (OpenStreetMap geocoder).
// Untuk trafik komersial besar, arahkan PHOTON_URL di .env ke server Photon mandiri (self-host) atau geocoder berbayar.
// Dipanggil hanya dari server supaya bisa di-cache dan tidak membebani layanan.
import "server-only";

export type Tempat = { nama: string; detail: string; lon: number; lat: number };

// Kotak Jabodetabek + Rangkasbitung (barat) s.d. Cikarang (timur)
const BBOX = "106.15,-6.75,107.25,-5.95";
const cache = new Map<string, { kapan: number; hasil: Tempat[] }>();

type FiturPhoton = {
  geometry: { coordinates: [number, number] };
  properties: { osm_key?: string; name?: string; street?: string; housenumber?: string; district?: string; city?: string; county?: string; state?: string; osm_value?: string };
};

export async function cariTempat(q: string, batas = 6): Promise<Tempat[]> {
  const kunci = q.trim().toLowerCase();
  if (kunci.length < 3) return [];
  const ada = cache.get(kunci);
  if (ada && Date.now() - ada.kapan < 24 * 3600_000) return ada.hasil;

  const base = (process.env.PHOTON_URL || "https://photon.komoot.io/api/").replace(/\?.*$/, "");
  const url = `${base}?q=${encodeURIComponent(q)}&limit=${batas + 4}&bbox=${BBOX}`;
  const res = await fetch(url, { headers: { "User-Agent": "Navo/1.0 (+https://navo.fauzyy.my.id)" }, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`Pencarian tempat gagal (${res.status})`);
  const data = (await res.json()) as { features?: FiturPhoton[] };
  const lihat = new Set<string>();
  const hasil = (data.features ?? [])
    // stasiun & halte sudah ada di data sendiri; cukup tempat lain
    .filter((f) => !["railway", "public_transport"].includes(f.properties.osm_key ?? ""))
    .map((f) => {
      const p = f.properties;
      const nama = p.name || [p.street, p.housenumber].filter(Boolean).join(" ");
      const detail = [p.name ? p.street : null, p.district, p.city || p.county].filter(Boolean).join(", ");
      return { nama, detail, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] };
    })
    .filter((t) => {
      const k = `${t.nama}|${t.detail}`.toLowerCase();
      if (!t.nama || lihat.has(k)) return false;
      lihat.add(k);
      return true;
    });
  const potong = hasil.slice(0, batas);
  if (cache.size > 500) cache.clear();
  cache.set(kunci, { kapan: Date.now(), hasil: potong });
  return potong;
}
