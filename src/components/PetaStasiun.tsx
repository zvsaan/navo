// Peta kecil sekitar stasiun (SVG dari geometri rel asli, tanpa ubin): dipakai di kartu stasiun pada peta.
import { jaringan, stasiunById, type Koordinat } from "@/lib/jaringan";

type Kotak = [number, number, number, number]; // lon1, lat1, lon2, lat2

function kotakSekitar(lon: number, lat: number, km: number): Kotak {
  const dLat = km / 111, dLon = km / (111 * Math.cos((lat * Math.PI) / 180));
  return [lon - dLon, lat - dLat, lon + dLon, lat + dLat];
}

function proyeksi(k: Kotak, w: number, h: number) {
  const cos = Math.cos((((k[1] + k[3]) / 2) * Math.PI) / 180);
  const skala = Math.min(w / ((k[2] - k[0]) * cos), h / (k[3] - k[1]));
  return ([lon, lat]: Koordinat): [number, number] => [(lon - k[0]) * cos * skala, (k[3] - lat) * skala];
}

const garis = (ruas: Koordinat[][], p: (k: Koordinat) => [number, number]) =>
  ruas.map((seg) => seg.map((c, i) => { const [x, y] = p(c); return `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`; }).join("")).join("");

export default function PetaStasiun({ id, w = 120, h = 120 }: { id: string; w?: number; h?: number }) {
  const s = stasiunById(id)!;
  const kotak = kotakSekitar(s.lon, s.lat, 2.2);
  const p = proyeksi(kotak, w, h);
  const [px, py] = p([s.lon, s.lat]);
  const sekitar = jaringan.stasiun.filter((x) => x.lon >= kotak[0] && x.lon <= kotak[2] && x.lat >= kotak[1] && x.lat <= kotak[3]);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width={w} height={h} fill="#EEF0F4" />
      {jaringan.jalur.map((j) => (
        <path key={j.id} d={garis(j.layanan.flatMap((l) => l.segmen), p)} fill="none" stroke={j.warna} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      ))}
      {sekitar.map((x) => { const [cx, cy] = p([x.lon, x.lat]); return <circle key={x.id} cx={cx} cy={cy} r={3.2} fill="#fff" stroke="#1E2B45" strokeWidth="1.6" />; })}
      <circle cx={px} cy={py} r={18} fill="#3A8DEB" opacity=".22" />
      <circle cx={px} cy={py} r={9} fill="#3A8DEB" stroke="#fff" strokeWidth="3" />
    </svg>
  );
}
