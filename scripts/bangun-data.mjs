// Ubah relasi OpenStreetMap (data-osm/*.json, dari api.openstreetmap.org/api/0.6/relation/ID/full.json)
// menjadi src/data/jaringan.json: stasiun, jalur (warna + urutan stasiun + geometri rel per ruas), transit jalan kaki.
// Jalankan: npm run data
import fs from "node:fs";
import { JALUR, TRANSIT_MANUAL } from "./konfigurasi-jalur.mjs";

const SUMBER = new URL("../data-osm/", import.meta.url);
const KELUAR = new URL("../src/data/jaringan.json", import.meta.url);

const R = 6371000;
const rad = (d) => (d * Math.PI) / 180;
export function jarak([lon1, lat1], [lon2, lat2]) {
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function bacaRelasi(id) {
  const j = JSON.parse(fs.readFileSync(new URL(`${id}.json`, SUMBER)));
  const el = new Map(j.elements.map((e) => [`${e.type}${e.id}`, e]));
  const rel = el.get(`relation${id}`);
  const stop = rel.members.filter((m) => m.type === "node" && m.role.startsWith("stop")).map((m) => el.get(`node${m.ref}`));
  const ways = rel.members.filter((m) => m.type === "way" && m.role === "").map((m) => el.get(`way${m.ref}`)).filter(Boolean);
  const titik = (nid) => { const n = el.get(`node${nid}`); return [n.lon, n.lat]; };
  return { rel, stop, ways: ways.map((w) => w.nodes), titik };
}

// Sambung way satu per satu (balik arah kalau perlu) jadi satu garis berurutan.
function sambung(ways) {
  if (!ways.length) return [];
  let garis = [...ways[0]];
  if (ways[1] && (ways[1].includes(garis[0])) && !ways[1].includes(garis.at(-1))) garis.reverse();
  for (const w of ways.slice(1)) {
    const ujung = garis.at(-1);
    if (w[0] === ujung) garis.push(...w.slice(1));
    else if (w.at(-1) === ujung) garis.push(...[...w].reverse().slice(1));
    else if (garis.length === ways[0].length && (w[0] === garis[0] || w.at(-1) === garis[0])) {
      garis.reverse();
      garis.push(...(w[0] === garis.at(-1) ? w.slice(1) : [...w].reverse().slice(1)));
    } else {
      // celah di data: pilih arah yang ujungnya lebih dekat
      garis.push(...w);
    }
  }
  return garis;
}

// Douglas–Peucker sederhana (derajat), cukup untuk tampilan peta.
function sederhanakan(p, tol = 0.00003) {
  if (p.length < 3) return p;
  const [ax, ay] = p[0], [bx, by] = p.at(-1);
  let maks = 0, idx = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const [x, y] = p[i];
    const dx = bx - ax, dy = by - ay;
    const t = dx || dy ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))) : 0;
    const d = Math.hypot(x - (ax + t * dx), y - (ay + t * dy));
    if (d > maks) { maks = d; idx = i; }
  }
  if (maks <= tol) return [p[0], p.at(-1)];
  return [...sederhanakan(p.slice(0, idx + 1), tol).slice(0, -1), ...sederhanakan(p.slice(idx), tol)];
}

const bulat = ([x, y]) => [Math.round(x * 1e5) / 1e5, Math.round(y * 1e5) / 1e5];
const slug = (s) => s.toLowerCase().normalize("NFD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-");

const stasiun = new Map(); // kunci "JARINGAN:Nama" → data
const jalurKeluar = [];

for (const j of JALUR) {
  const layanan = [];
  for (const id of j.relasi) {
    const { rel, stop, ways, titik } = bacaRelasi(id);
    const garis = sambung(ways).map(titik);
    const ids = [];
    const idxGaris = [];
    let mulai = 0;
    for (const s of stop) {
      const nama = s.tags.name;
      const kunci = `${j.jaringan}:${nama}`;
      if (!stasiun.has(kunci)) {
        stasiun.set(kunci, { id: `${j.jaringan.toLowerCase()}-${slug(nama)}`, nama, jaringan: j.jaringan, lon: s.lon, lat: s.lat, jalur: [], kode: s.tags.ref });
      }
      const st = stasiun.get(kunci);
      if (!st.jalur.includes(j.id)) st.jalur.push(j.id);
      ids.push(st.id);
      // titik garis terdekat, maju terus dari stasiun sebelumnya (aman untuk lin melingkar)
      let terbaik = mulai, dTerbaik = Infinity;
      const batas = Math.min(garis.length, mulai + 4000);
      for (let i = mulai; i < batas; i++) {
        const d = jarak(garis[i], [s.lon, s.lat]);
        if (d < dTerbaik) { dTerbaik = d; terbaik = i; }
      }
      idxGaris.push(dTerbaik < 800 ? terbaik : -1);
      if (dTerbaik < 800) mulai = terbaik;
    }
    const segmen = [];
    const meter = [];
    for (let i = 0; i < ids.length - 1; i++) {
      const a = idxGaris[i], b = idxGaris[i + 1];
      const sa = stasiun.get(`${j.jaringan}:${stop[i].tags.name}`), sb = stasiun.get(`${j.jaringan}:${stop[i + 1].tags.name}`);
      let ruas = a >= 0 && b > a ? garis.slice(a, b + 1) : [[sa.lon, sa.lat], [sb.lon, sb.lat]];
      let m = 0;
      for (let k = 1; k < ruas.length; k++) m += jarak(ruas[k - 1], ruas[k]);
      const lurus = jarak([sa.lon, sa.lat], [sb.lon, sb.lat]);
      if (m > lurus * 2.5 + 500) { ruas = [[sa.lon, sa.lat], [sb.lon, sb.lat]]; m = lurus * 1.15; console.warn(`  ! ruas aneh ${j.id} ${sa.nama}→${sb.nama}, pakai garis lurus`); }
      ruas = [[sa.lon, sa.lat], ...ruas.slice(1, -1), [sb.lon, sb.lat]];
      segmen.push(sederhanakan(ruas).map(bulat));
      meter.push(Math.round(m));
    }
    layanan.push({ id: String(id), nama: rel.tags.name, stasiun: ids, segmen, meter });
  }
  // urutan tampilan: stasiun unik sesuai urutan pertama muncul
  const urutan = [...new Set(layanan.flatMap((l) => l.stasiun))];
  jalurKeluar.push({ ...j, urutan, layanan });
}

// Transit: otomatis untuk stasiun beda jaringan yang berdekatan (< 350 m), plus daftar manual.
const daftar = [...stasiun.values()];
const transit = new Map();
const tambahTransit = (a, b, menit, catatan) => {
  if (a.id === b.id) return;
  const k = [a.id, b.id].sort().join("|");
  if (!transit.has(k) || catatan) transit.set(k, { a: a.id, b: b.id, menit, catatan: catatan || "Jalan kaki antar-stasiun" });
};
for (let i = 0; i < daftar.length; i++) for (let k = i + 1; k < daftar.length; k++) {
  const a = daftar[i], b = daftar[k];
  if (a.jaringan === b.jaringan) continue;
  const d = jarak([a.lon, a.lat], [b.lon, b.lat]);
  if (d < 350) tambahTransit(a, b, Math.max(3, Math.round((d * 1.4) / 75) + 2));
}
for (const [ka, kb, menit, catatan] of TRANSIT_MANUAL) {
  const a = stasiun.get(ka), b = stasiun.get(kb);
  if (!a || !b) { if (ka !== kb) console.warn(`  ! transit manual tidak ketemu: ${ka} / ${kb}`); continue; }
  tambahTransit(a, b, menit, catatan);
}

const hasil = {
  dibuat: new Date().toISOString().slice(0, 10),
  sumber: "© OpenStreetMap contributors (ODbL)",
  stasiun: daftar.map(({ id, nama, jaringan, lon, lat, jalur, kode }) => ({ id, nama, jaringan, lon: bulat([lon, lat])[0], lat: bulat([lon, lat])[1], jalur, ...(kode ? { kode } : {}) })),
  jalur: jalurKeluar,
  transit: [...transit.values()],
};
fs.mkdirSync(new URL("./", KELUAR), { recursive: true });
fs.writeFileSync(KELUAR, JSON.stringify(hasil));
console.log(`stasiun ${hasil.stasiun.length}, jalur ${hasil.jalur.length}, transit ${hasil.transit.length}, ${(fs.statSync(KELUAR).size / 1024).toFixed(0)} KB`);
for (const t of hasil.transit) console.log(`  ⇄ ${t.a} — ${t.b} (${t.menit} mnt) ${t.catatan}`);
