// Batas wilayah administratif Jabodetabek (Kota/Kabupaten & Kecamatan) untuk lapisan GeoJSON peta.
// Data diambil dari /data/wilayah-kota.geojson dan /data/wilayah-kecamatan.geojson secara lazy (saat lapisan dinyalakan).
import { halte, jalurBus, jalurById, jaringan, type Stasiun } from "./jaringan";
import { namaPendek } from "./skema-tata";

export type TingkatWilayah = "kota" | "kecamatan";

export type PropertiWilayah = {
  id: string;
  nama: string;
  singkat: string;
  tingkat: TingkatWilayah;
  jenis: string;
  warna: string;
  induk?: string;
  indukNama?: string;
  labelLon: number;
  labelLat: number;
};

export type GeometriWilayah =
  | { type: "Polygon"; coordinates: [number, number][][] }
  | { type: "MultiPolygon"; coordinates: [number, number][][][] };

export type FiturWilayah = {
  type: "Feature";
  properties: PropertiWilayah;
  geometry: GeometriWilayah;
};

export type KoleksiWilayah = {
  type: "FeatureCollection";
  features: FiturWilayah[];
};

export type DataWilayah = {
  kota: KoleksiWilayah;
  kecamatan: KoleksiWilayah;
};

export type RingkasWilayah = {
  wilayah: PropertiWilayah;
  stasiunRel: number;
  halteBus: number;
  jalur: string[];
  contohStasiun: { id: string; nama: string; bus: boolean }[];
  semuaStasiun: { id: string; nama: string; bus: boolean }[];
  batas: [[number, number], [number, number]];
};

// ---------- Geometri murni ----------

function dalamCincin(lon: number, lat: number, cincin: [number, number][]): boolean {
  let dalam = false;
  for (let i = 0, j = cincin.length - 1; i < cincin.length; j = i++) {
    const [xi, yi] = cincin[i];
    const [xj, yj] = cincin[j];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) {
      dalam = !dalam;
    }
  }
  return dalam;
}

function dalamPoligon(lon: number, lat: number, poligon: [number, number][][]): boolean {
  if (!poligon.length || !dalamCincin(lon, lat, poligon[0])) return false;
  for (let i = 1; i < poligon.length; i++) {
    if (dalamCincin(lon, lat, poligon[i])) return false;
  }
  return true;
}

/** Uji apakah koordinat [lon, lat] berada di dalam Polygon atau MultiPolygon GeoJSON (termasuk pengecualian lubang). */
export function dalamGeometri(lon: number, lat: number, geom: GeometriWilayah): boolean {
  if (geom.type === "Polygon") return dalamPoligon(lon, lat, geom.coordinates);
  return geom.coordinates.some((p) => dalamPoligon(lon, lat, p));
}

/** Kotak pembatas [[minLon, minLat], [maxLon, maxLat]] sebuah geometri wilayah. */
export function batasGeometri(geom: GeometriWilayah): [[number, number], [number, number]] {
  let minLon = Infinity, minLat = Infinity, maxLon = -Infinity, maxLat = -Infinity;
  const cek = (ring: [number, number][]) => {
    for (const [lon, lat] of ring) {
      if (lon < minLon) minLon = lon;
      if (lon > maxLon) maxLon = lon;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
    }
  };
  if (geom.type === "Polygon") cek(geom.coordinates[0]);
  else for (const p of geom.coordinates) cek(p[0]);
  return [[minLon, minLat], [maxLon, maxLat]];
}

/** Ubah koleksi poligon menjadi koleksi titik label di titik tengah visual tiap wilayah (1 label per daerah). */
export function geojsonLabelWilayah(koleksi: KoleksiWilayah) {
  return {
    type: "FeatureCollection" as const,
    features: koleksi.features.map((f) => ({
      type: "Feature" as const,
      properties: {
        id: f.properties.id,
        nama: f.properties.nama,
        singkat: f.properties.singkat,
        tingkat: f.properties.tingkat,
        warna: f.properties.warna,
        indukNama: f.properties.indukNama ?? "",
      },
      geometry: {
        type: "Point" as const,
        coordinates: [f.properties.labelLon, f.properties.labelLat] as [number, number],
      },
    })),
  };
}

// ---------- Ringkasan stasiun & jalur per wilayah ----------

const cacheRingkas = new Map<string, RingkasWilayah>();

/** Hitung jumlah stasiun rel, halte TJ, dan jalur yang melintasi poligon wilayah ini. */
export function ringkasWilayah(fitur: FiturWilayah, daftarStasiun: Stasiun[] = jaringan.stasiun): RingkasWilayah {
  if (daftarStasiun === jaringan.stasiun) {
    const ada = cacheRingkas.get(fitur.properties.id);
    if (ada) return ada;
  }

  const batas = batasGeometri(fitur.geometry);
  const [[minLon, minLat], [maxLon, maxLat]] = batas;
  const rel: Stasiun[] = [];
  const bus: Stasiun[] = [];
  const setJalur = new Set<string>();

  for (const s of daftarStasiun) {
    // Saring cepat pakai bounding box sebelum uji poligon
    if (s.lon < minLon || s.lon > maxLon || s.lat < minLat || s.lat > maxLat) continue;
    if (!dalamGeometri(s.lon, s.lat, fitur.geometry)) continue;
    if (halte(s)) bus.push(s);
    else rel.push(s);
    for (const j of s.jalur) setJalur.add(j);
  }

  // Urutkan jalur: kereta dulu (KRL/MRT/LRT/KA Bandara), lalu TransJakarta
  const jalur = [...setJalur].sort((a, b) => {
    const ja = jalurById(a), jb = jalurById(b);
    const ba = ja && jalurBus(ja) ? 1 : 0;
    const bb = jb && jalurBus(jb) ? 1 : 0;
    return ba - bb || a.localeCompare(b, "id");
  });

  // Daftar stasiun: utamakan stasiun transit/kereta dulu, baru halte
  const urutRel = [...rel].sort((a, b) => b.jalur.length - a.jalur.length || a.nama.localeCompare(b.nama, "id"));
  const urutBus = [...bus].sort((a, b) => b.jalur.length - a.jalur.length || a.nama.localeCompare(b.nama, "id"));
  const semuaStasiun = [
    ...urutRel.map((s) => ({ id: s.id, nama: namaPendek(s.nama), bus: false })),
    ...urutBus.map((s) => ({ id: s.id, nama: namaPendek(s.nama), bus: true })),
  ];
  const contohStasiun = semuaStasiun.slice(0, 6);

  const hasil: RingkasWilayah = {
    wilayah: fitur.properties,
    stasiunRel: rel.length,
    halteBus: bus.length,
    jalur,
    contohStasiun,
    semuaStasiun,
    batas,
  };
  if (daftarStasiun === jaringan.stasiun) cacheRingkas.set(fitur.properties.id, hasil);
  return hasil;
}

export function cariFiturWilayah(data: DataWilayah, id: string): FiturWilayah | null {
  return data.kota.features.find((f) => f.properties.id === id)
    ?? data.kecamatan.features.find((f) => f.properties.id === id)
    ?? null;
}

// ---------- Pemuatan lazy di browser ----------

let janjiMuat: Promise<DataWilayah> | null = null;
let dataCache: DataWilayah | null = null;

export function wilayahSudahSiap(): DataWilayah | null {
  return dataCache;
}

export function muatWilayah(): Promise<DataWilayah> {
  if (dataCache) return Promise.resolve(dataCache);
  if (janjiMuat) return janjiMuat;
  janjiMuat = Promise.all([
    fetch("/data/wilayah-kota.geojson").then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<KoleksiWilayah>;
    }),
    fetch("/data/wilayah-kecamatan.geojson").then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<KoleksiWilayah>;
    }),
  ]).then(([kota, kecamatan]) => {
    dataCache = { kota, kecamatan };
    return dataCache;
  }).catch((err) => {
    janjiMuat = null;
    throw err;
  });
  return janjiMuat;
}
