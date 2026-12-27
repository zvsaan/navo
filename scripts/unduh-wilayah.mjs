// Unduh batas administratif Jabodetabek (Kota/Kabupaten & Kecamatan) dari OpenStreetMap (Overpass API),
// susun poligon/multipoligon, sederhanakan dengan Douglas-Peucker, lalu simpan ke public/data/.
// Dipakai lewat: node scripts/unduh-wilayah.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://lz4.overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

// 14 Kota/Kabupaten jangkauan jaringan transportasi Jabodetabek (termasuk ujung KRL Rangkasbitung di Lebak)
const KOTA_META = [
  { rel: 7625977, id: "jakpus", nama: "Jakarta Pusat", singkat: "Jakpus", jenis: "Kota Adm.", warna: "#f59e0b" },
  { rel: 7626002, id: "jakut", nama: "Jakarta Utara", singkat: "Jakut", jenis: "Kota Adm.", warna: "#0ea5e9" },
  { rel: 7626001, id: "jakbar", nama: "Jakarta Barat", singkat: "Jakbar", jenis: "Kota Adm.", warna: "#ec4899" },
  { rel: 5802438, id: "jaksel", nama: "Jakarta Selatan", singkat: "Jaksel", jenis: "Kota Adm.", warna: "#10b981" },
  { rel: 5802441, id: "jaktim", nama: "Jakarta Timur", singkat: "Jaktim", jenis: "Kota Adm.", warna: "#8b5cf6" },
  { rel: 7641583, id: "tangerang", nama: "Kota Tangerang", singkat: "Tangerang", jenis: "Kota", warna: "#f97316" },
  { rel: 7641582, id: "tangsel", nama: "Tangerang Selatan", singkat: "Tangsel", jenis: "Kota", warna: "#14b8a6" },
  { rel: 7641584, id: "kab-tangerang", nama: "Kab. Tangerang", singkat: "Kab. Tangerang", jenis: "Kabupaten", warna: "#eab308" },
  { rel: 14525364, id: "depok", nama: "Kota Depok", singkat: "Depok", jenis: "Kota", warna: "#06b6d4" },
  { rel: 14509733, id: "bekasi", nama: "Kota Bekasi", singkat: "Bekasi", jenis: "Kota", warna: "#f43f5e" },
  { rel: 14765575, id: "kab-bekasi", nama: "Kab. Bekasi", singkat: "Kab. Bekasi", jenis: "Kabupaten", warna: "#84cc16" },
  { rel: 14745927, id: "bogor", nama: "Kota Bogor", singkat: "Kota Bogor", jenis: "Kota", warna: "#6366f1" },
  { rel: 14762112, id: "kab-bogor", nama: "Kab. Bogor", singkat: "Kab. Bogor", jenis: "Kabupaten", warna: "#22c55e" },
  { rel: 7641586, id: "lebak", nama: "Kab. Lebak", singkat: "Kab. Lebak", jenis: "Kabupaten", warna: "#a855f7" },
];

const OUT_DIR = fileURLToPath(new URL("../public/data", import.meta.url));
const jeda = (ms) => new Promise((r) => setTimeout(r, ms));

async function queryOverpass(q) {
  let lastErr;
  for (const url of ENDPOINTS) {
    try {
      const res = await fetch(url, {
        method: "POST",
        body: "data=" + encodeURIComponent(q),
        headers: { "User-Agent": "navo-boundary-builder/1.0" },
        signal: AbortSignal.timeout(90000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      lastErr = e;
      console.warn(`  [retry] ${url}: ${e.message}`);
    }
  }
  throw lastErr;
}

// ---------- Utilitas Geometri ----------
const keyPt = (p) => `${p[0].toFixed(6)},${p[1].toFixed(6)}`;
const roundPt = (p) => [Math.round(p[0] * 1e4) / 1e4, Math.round(p[1] * 1e4) / 1e4];

function ringArea(ring) {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    a += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]);
  }
  return Math.abs(a) * 0.5;
}

function pointInRing(pt, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function pointInPolygonCoords(pt, polyCoords) {
  if (!pointInRing(pt, polyCoords[0])) return false;
  for (let i = 1; i < polyCoords.length; i++) {
    if (pointInRing(pt, polyCoords[i])) return false;
  }
  return true;
}

function pointInGeom(pt, geom) {
  if (geom.type === "Polygon") return pointInPolygonCoords(pt, geom.coordinates);
  if (geom.type === "MultiPolygon") return geom.coordinates.some((c) => pointInPolygonCoords(pt, c));
  return false;
}

/** Sambungkan daftar segmen way OSM yang mungkin acak urutannya menjadi cincin tertutup. */
function stitchWays(segments) {
  const pool = segments
    .map((seg) => seg.filter((p, i) => i === 0 || p[0] !== seg[i - 1][0] || p[1] !== seg[i - 1][1]))
    .filter((s) => s.length >= 2);
  const rings = [];

  while (pool.length) {
    let cur = pool.pop().slice();
    let changed = true;
    while (changed && keyPt(cur[0]) !== keyPt(cur[cur.length - 1])) {
      changed = false;
      const head = keyPt(cur[0]);
      const tail = keyPt(cur[cur.length - 1]);
      for (let i = pool.length - 1; i >= 0; i--) {
        const s = pool[i];
        const sh = keyPt(s[0]);
        const st = keyPt(s[s.length - 1]);
        if (tail === sh) {
          cur.push(...s.slice(1));
          pool.splice(i, 1);
          changed = true;
          break;
        }
        if (tail === st) {
          cur.push(...s.slice(0, -1).reverse());
          pool.splice(i, 1);
          changed = true;
          break;
        }
        if (head === st) {
          cur = [...s.slice(0, -1), ...cur];
          pool.splice(i, 1);
          changed = true;
          break;
        }
        if (head === sh) {
          cur = [...s.slice(1).reverse(), ...cur];
          pool.splice(i, 1);
          changed = true;
          break;
        }
      }
    }
    if (cur.length >= 4) {
      if (keyPt(cur[0]) !== keyPt(cur[cur.length - 1])) cur.push(cur[0]);
      rings.push(cur);
    }
  }
  return rings;
}

function sqSegDist(p, a, b) {
  let x = a[0], y = a[1];
  let dx = b[0] - x, dy = b[1] - y;
  if (dx !== 0 || dy !== 0) {
    const t = ((p[0] - x) * dx + (p[1] - y) * dy) / (dx * dx + dy * dy);
    if (t > 1) { x = b[0]; y = b[1]; }
    else if (t > 0) { x += dx * t; y += dy * t; }
  }
  dx = p[0] - x;
  dy = p[1] - y;
  return dx * dx + dy * dy;
}

function simplifyDP(pts, sqTol) {
  if (pts.length <= 2) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [first, last] = stack.pop();
    let maxDist = 0;
    let index = -1;
    for (let i = first + 1; i < last; i++) {
      const d = sqSegDist(pts[i], pts[first], pts[last]);
      if (d > maxDist) { index = i; maxDist = d; }
    }
    if (maxDist > sqTol && index !== -1) {
      keep[index] = 1;
      stack.push([first, index], [index, last]);
    }
  }
  const out = [];
  for (let i = 0; i < pts.length; i++) if (keep[i]) out.push(pts[i]);
  return out;
}

function simplifyRing(ring, tol) {
  // Split ring di titik terjauh dari titik 0 supaya Douglas-Peucker menjaga bentuk tertutup dengan rapi
  let farIdx = 1, maxD = -1;
  for (let i = 1; i < ring.length - 1; i++) {
    const dx = ring[i][0] - ring[0][0], dy = ring[i][1] - ring[0][1];
    const d = dx * dx + dy * dy;
    if (d > maxD) { maxD = d; farIdx = i; }
  }
  const sqTol = tol * tol;
  const a = simplifyDP(ring.slice(0, farIdx + 1), sqTol);
  const b = simplifyDP(ring.slice(farIdx), sqTol);
  const merged = [...a.slice(0, -1), ...b].map(roundPt);
  // buang titik kembar berurutan
  const clean = [];
  for (const p of merged) {
    if (!clean.length || clean[clean.length - 1][0] !== p[0] || clean[clean.length - 1][1] !== p[1]) {
      clean.push(p);
    }
  }
  if (clean.length < 4) return null;
  if (clean[0][0] !== clean[clean.length - 1][0] || clean[0][1] !== clean[clean.length - 1][1]) {
    clean.push(clean[0]);
  }
  return clean;
}

/** Hitung titik visual yang dijamin berada di dalam poligon (menghindari lubang/enklave). */
function labelPointForGeom(geom) {
  const polys = geom.type === "Polygon" ? [geom.coordinates] : geom.coordinates;
  // pilih poligon terluas
  let bestPoly = polys[0], bestA = -1;
  for (const p of polys) {
    const a = ringArea(p[0]);
    if (a > bestA) { bestA = a; bestPoly = p; }
  }
  const outer = bestPoly[0];
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of outer) {
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  const cx = (minX + maxX) * 0.5, cy = (minY + maxY) * 0.5;
  if (pointInPolygonCoords([cx, cy], bestPoly)) return roundPt([cx, cy]);

  // Grid sampling 9x9 mencari titik terdalam di dalam poligon
  let bestPt = outer[0], bestScore = -1;
  for (let gx = 1; gx <= 9; gx++) {
    for (let gy = 1; gy <= 9; gy++) {
      const pt = [minX + ((maxX - minX) * gx) / 10, minY + ((maxY - minY) * gy) / 10];
      if (!pointInPolygonCoords(pt, bestPoly)) continue;
      // skor = jarak minimum ke tepi outer/inner agar benar-benar di tengah area
      let minEdge = Infinity;
      for (const ring of bestPoly) {
        for (let i = 0; i < ring.length - 1; i++) {
          const d = sqSegDist(pt, ring[i], ring[i + 1]);
          if (d < minEdge) minEdge = d;
        }
      }
      if (minEdge > bestScore) { bestScore = minEdge; bestPt = pt; }
    }
  }
  return roundPt(bestPt);
}

function buildGeometry(rel, tol, minArea) {
  const outerSegs = [];
  const innerSegs = [];
  for (const m of rel.members || []) {
    if (m.type !== "way" || !m.geometry?.length) continue;
    const pts = m.geometry.map((g) => [g.lon, g.lat]);
    if (m.role === "inner") innerSegs.push(pts);
    else outerSegs.push(pts);
  }
  const rawOuters = stitchWays(outerSegs);
  const rawInners = stitchWays(innerSegs);

  const outers = [];
  for (const r of rawOuters) {
    if (ringArea(r) < minArea) continue;
    const sr = simplifyRing(r, tol);
    if (sr && ringArea(sr) >= minArea * 0.5) outers.push(sr);
  }
  if (!outers.length) return null;

  const polys = outers.map((o) => [o]);
  for (const ir of rawInners) {
    if (ringArea(ir) < minArea * 0.5) continue;
    const sir = simplifyRing(ir, tol);
    if (!sir) continue;
    const sample = sir[0];
    // tempatkan lubang ke outer yang mengandungnya
    for (const p of polys) {
      if (pointInRing(sample, p[0])) {
        p.push(sir);
        break;
      }
    }
  }
  return polys.length === 1
    ? { type: "Polygon", coordinates: polys[0] }
    : { type: "MultiPolygon", coordinates: polys };
}

function slug(s) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function rapikanNamaKec(nama) {
  return nama.replace(/^(Kecamatan|Kec\.)\s+/i, "").trim();
}

// ---------- 1. Unduh 14 Kota/Kabupaten ----------
console.log("1/2 Mengunduh batas 14 Kota/Kabupaten Jabodetabek dari Overpass OSM...");
const relIds = KOTA_META.map((k) => k.rel).join(",");
const qKota = `[out:json][timeout:60];relation(id:${relIds});out geom;`;
const rawKota = await queryOverpass(qKota);
const byRel = new Map(rawKota.elements.map((e) => [e.id, e]));

const kotaFeatures = [];
for (const meta of KOTA_META) {
  const el = byRel.get(meta.rel);
  if (!el) {
    console.warn(`  ! Relasi ${meta.rel} (${meta.nama}) tidak ditemukan`);
    continue;
  }
  // Abaikan pulau-pulau sangat kecil (< 0.0001 deg²) supaya garis pantai rapi
  const geom = buildGeometry(el, 0.0007, 0.0001);
  if (!geom) continue;
  const label = labelPointForGeom(geom);
  kotaFeatures.push({
    type: "Feature",
    properties: {
      id: meta.id,
      nama: meta.nama,
      singkat: meta.singkat,
      tingkat: "kota",
      jenis: meta.jenis,
      warna: meta.warna,
      labelLon: label[0],
      labelLat: label[1],
    },
    geometry: geom,
  });
  console.log(`  ✓ ${meta.nama} (${geom.type})`);
}

await jeda(2000);

// ---------- 2. Unduh Kecamatan (admin_level=6) di dalam 14 Kota/Kabupaten ----------
console.log("2/2 Mengunduh batas Kecamatan Jabodetabek dari Overpass OSM...");
// Query per batch area agar cepat dan tidak timeout Overpass
const kecFeatures = [];
const seenKec = new Set();

// Bagi 14 kota menjadi 3 batch supaya respon Overpass stabil
const batches = [
  KOTA_META.slice(0, 5),   // 5 Kota DKI Jakarta
  KOTA_META.slice(5, 11),  // Tangerang, Tangsel, Kab. Tangerang, Depok, Kota/Kab. Bekasi
  KOTA_META.slice(11),     // Kota/Kab. Bogor, Kab. Lebak
];

for (let b = 0; b < batches.length; b++) {
  const batch = batches[b];
  const areaQueries = batch
    .map((k) => `area(${3600000000 + k.rel})->.a; relation(area.a)["boundary"="administrative"]["admin_level"="6"];`)
    .join("\n");
  const qKec = `[out:json][timeout:90];(\n${areaQueries}\n);out geom;`;
  console.log(`  Batch ${b + 1}/${batches.length} (${batch.map((x) => x.singkat).join(", ")})...`);
  const rawKec = await queryOverpass(qKec);

  for (const el of rawKec.elements || []) {
    if (el.type !== "relation" || seenKec.has(el.id)) continue;
    const rawNama = el.tags?.name;
    if (!rawNama) continue;
    const geom = buildGeometry(el, 0.00045, 0.00002);
    if (!geom) continue;
    const label = labelPointForGeom(geom);

    // Cari kota induk berdasarkan titik interior kecamatan
    let induk = null;
    for (const kf of kotaFeatures) {
      if (pointInGeom(label, kf.geometry)) {
        induk = kf.properties;
        break;
      }
    }
    // Hanya simpan kecamatan yang benar-benar milik 14 kota/kabupaten Jabodetabek
    if (!induk) continue;
    seenKec.add(el.id);

    const nama = rapikanNamaKec(rawNama);
    kecFeatures.push({
      type: "Feature",
      properties: {
        id: `kec-${induk.id}-${slug(nama)}`,
        nama,
        singkat: nama,
        tingkat: "kecamatan",
        jenis: "Kecamatan",
        induk: induk.id,
        indukNama: induk.nama,
        warna: induk.warna,
        labelLon: label[0],
        labelLat: label[1],
      },
      geometry: geom,
    });
  }
  if (b < batches.length - 1) await jeda(2000);
}

// Urutkan kecamatan rapi berdasarkan kota induk & nama
kecFeatures.sort((a, b) => a.properties.indukNama.localeCompare(b.properties.indukNama, "id") || a.properties.nama.localeCompare(b.properties.nama, "id"));

fs.mkdirSync(OUT_DIR, { recursive: true });
const kotaPath = path.join(OUT_DIR, "wilayah-kota.geojson");
const kecPath = path.join(OUT_DIR, "wilayah-kecamatan.geojson");

const kotaFC = { type: "FeatureCollection", features: kotaFeatures };
const kecFC = { type: "FeatureCollection", features: kecFeatures };

fs.writeFileSync(kotaPath, JSON.stringify(kotaFC));
fs.writeFileSync(kecPath, JSON.stringify(kecFC));

console.log(`\nSelesai!`);
console.log(`- ${kotaPath}: ${kotaFeatures.length} kota/kabupaten (${(fs.statSync(kotaPath).size / 1024).toFixed(1)} KB)`);
console.log(`- ${kecPath}: ${kecFeatures.length} kecamatan (${(fs.statSync(kecPath).size / 1024).toFixed(1)} KB)`);
// Ringkasan jumlah kecamatan per kota
const hitung = new Map();
for (const f of kecFeatures) hitung.set(f.properties.indukNama, (hitung.get(f.properties.indukNama) || 0) + 1);
for (const kf of kotaFeatures) {
  console.log(`  · ${kf.properties.nama}: ${hitung.get(kf.properties.nama) || 0} kecamatan`);
}
