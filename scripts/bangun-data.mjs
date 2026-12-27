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
  const ways = rel.members.filter((m) => m.type === "way" && m.role === "").map((m) => el.get(`way${m.ref}`)).filter(Boolean);
  const titik = (nid) => { const n = el.get(`node${nid}`); return [n.lon, n.lat]; };
  // Halte/stasiun: titik "stop"; kalau tidak bernama, pakai nama "platform" sesudahnya (umum di data bus).
  // Relasi yang hanya punya platform: pakai platformnya (way → titik pertamanya).
  // Beberapa bus Bodetabek (BisKita Depok/Bekasi) menaruh stop_position/bus_stop sebagai node tanpa role.
  const isStopKosong = (m) => {
    if (m.type !== "node" || m.role !== "") return false;
    const t = el.get(`node${m.ref}`)?.tags;
    return !!(t && (t.public_transport === "stop_position" || t.public_transport === "platform" || t.highway === "bus_stop"));
  };
  let anggota = rel.members.filter((m) => m.role.startsWith("stop") || m.role.startsWith("platform"));
  const kosong = rel.members.filter(isStopKosong);
  const posisi = (m) => {
    const e = el.get(`${m.type}${m.ref}`);
    if (!e) return null;
    if (m.type === "node") return { lon: e.lon, lat: e.lat, tags: e.tags ?? {} };
    if (m.type === "way" && e.nodes?.length) { const [lon, lat] = titik(e.nodes[0]); return { lon, lat, tags: e.tags ?? {} }; }
    return null;
  };
  const waysNodes = ways.map((w) => w.nodes);
  if (kosong.length) {
    const masuk = anggota.filter((m) => m.role.includes("entry_only"));
    const keluar = anggota.filter((m) => m.role.includes("exit_only"));
    let tengah = [...anggota.filter((m) => !m.role.includes("entry_only") && !m.role.includes("exit_only")), ...kosong];
    if (masuk.length && keluar.length && waysNodes.length) {
      const pMasuk = posisi(masuk[0]);
      const pKeluar = posisi(keluar[0]);
      const garis = sambung(waysNodes, titik, pMasuk ? [pMasuk.lon, pMasuk.lat] : null).nodes.map(titik);
      if (pMasuk && pKeluar && garis.length > 1 && jarak(garis[0], [pMasuk.lon, pMasuk.lat]) + jarak(garis.at(-1), [pKeluar.lon, pKeluar.lat]) > jarak(garis.at(-1), [pMasuk.lon, pMasuk.lat]) + jarak(garis[0], [pKeluar.lon, pKeluar.lat])) garis.reverse();
      const idxTerdekat = (m) => {
        const p = posisi(m);
        if (!p) return Infinity;
        let bi = 0, bd = Infinity;
        for (let i = 0; i < garis.length; i++) { const d = jarak(garis[i], [p.lon, p.lat]); if (d < bd) { bd = d; bi = i; } }
        return bi;
      };
      tengah = tengah.map((m, i) => ({ m, idx: idxTerdekat(m), i })).sort((a, b) => a.idx - b.idx || a.i - b.i).map((x) => x.m);
    }
    anggota = [...masuk, ...tengah, ...keluar];
  }
  const adaStop = !kosong.length && anggota.some((m) => m.role.startsWith("stop"));
  const stop = [];
  anggota.forEach((m, i) => {
    if (!kosong.length && (adaStop ? !m.role.startsWith("stop") : !m.role.startsWith("platform"))) return;
    const p = posisi(m);
    if (!p) return;
    let nama = p.tags.name;
    if (!nama) for (const n of anggota.slice(i + 1, i + 3)) { if (n.role.startsWith("platform")) { nama = posisi(n)?.tags.name; break; } }
    if (!nama) return;
    nama = nama.replace(/^Halte\s+/i, "").trim();
    if (stop.at(-1)?.tags.name === nama) return; // stop & platform kembar berurutan
    stop.push({ lon: p.lon, lat: p.lat, tags: { ...p.tags, name: nama } });
  });
  return { rel, stop, ways: waysNodes, titik };
}

// Sambung way satu per satu menjadi rantai berurutan; mulai dari way terdekat ke titik awal bila diberikan.
// Jika way berikutnya terputus (urutan relasi OSM acak), cari way tersisa yang berbagi node tepat di ujung.
function sambung(ways, titik, awalTitik = null) {
  if (!ways.length) return { nodes: [], celah: new Set() };
  const sisa = ways.map((w) => [...w]);
  let idxMulai = 0;
  if (awalTitik) {
    let bd = Infinity;
    for (let i = 0; i < sisa.length; i++) {
      const d = Math.min(jarak(awalTitik, titik(sisa[i][0])), jarak(awalTitik, titik(sisa[i].at(-1))));
      if (d < bd) { bd = d; idxMulai = i; }
    }
  }
  const garis = [...sisa.splice(idxMulai, 1)[0]];
  const celah = new Set();
  if (awalTitik && jarak(awalTitik, titik(garis[0])) > jarak(awalTitik, titik(garis.at(-1)))) garis.reverse();
  else if (!awalTitik && sisa[0] && (sisa[0][0] === garis[0] || sisa[0].at(-1) === garis[0]) && sisa[0][0] !== garis.at(-1) && sisa[0].at(-1) !== garis.at(-1)) {
    garis.reverse();
  }
  while (sisa.length) {
    const ujung = garis.at(-1);
    let idx = sisa.findIndex((w) => w[0] === ujung || w.at(-1) === ujung);
    if (idx === -1 && garis.length <= ways[idxMulai].length) {
      const awal = garis[0];
      const idxAwal = sisa.findIndex((w) => w[0] === awal || w.at(-1) === awal);
      if (idxAwal !== -1) { garis.reverse(); idx = idxAwal; }
    }
    if (idx !== -1) {
      const w = sisa.splice(idx, 1)[0];
      const u = garis.at(-1);
      garis.push(...(w[0] === u ? w.slice(1) : [...w].reverse().slice(1)));
      continue;
    }
    // tidak ada way yang berbagi node tepat: pilih ujung terdekat dari sisa way
    const p = titik(ujung);
    let bi = 0, balik = false, bd = Infinity;
    for (let i = 0; i < sisa.length; i++) {
      const d0 = jarak(p, titik(sisa[i][0]));
      const d1 = jarak(p, titik(sisa[i].at(-1)));
      if (d0 < bd) { bd = d0; bi = i; balik = false; }
      if (d1 < bd) { bd = d1; bi = i; balik = true; }
    }
    const w = sisa.splice(bi, 1)[0];
    if (bd > 200) celah.add(garis.length - 1);
    garis.push(...(balik ? [...w].reverse() : w));
  }
  return { nodes: garis, celah };
}

/** Proyeksi ortogonal titik p ke ruas [a, b]; mengembalikan koordinat terdekat & jarak meter. */
function proyeksi(p, a, b) {
  const [x, y] = p, [ax, ay] = a, [bx, by] = b;
  const dx = bx - ax, dy = by - ay;
  const t = dx || dy ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))) : 0;
  const q = [ax + t * dx, ay + t * dy];
  return { q, t, d: jarak(p, q) };
}

// Graf titik dari semua way relasi. Dipakai kalau garis berurutan gagal (urutan way acak / ada celah):
// cari lintasan terpendek di atas rel antara titik terdekat stasiun A dan B.
function grafRel(ways, titik) {
  const tetangga = new Map();
  const tambah = (a, b) => {
    const m = jarak(titik(a), titik(b));
    if (!tetangga.has(a)) tetangga.set(a, []);
    if (!tetangga.has(b)) tetangga.set(b, []);
    tetangga.get(a).push([b, m]); tetangga.get(b).push([a, m]);
  };
  for (const w of ways) for (let i = 1; i < w.length; i++) tambah(w[i - 1], w[i]);
  // jembatan celah kecil (<250 m) antar-komponen jalan OSM yang tidak tersambung di halte/putar balik
  const ujungWays = [...new Set(ways.flatMap((w) => [w[0], w.at(-1)]))];
  for (let i = 0; i < ujungWays.length; i++) {
    for (let k = i + 1; k < ujungWays.length; k++) {
      const a = ujungWays[i], b = ujungWays[k];
      if (jarak(titik(a), titik(b)) < 250) tambah(a, b);
    }
  }
  const simpul = [...tetangga.keys()];
  const terdekat = (p) => {
    let t = null, dt = Infinity;
    for (const n of simpul) { const d = jarak(titik(n), p); if (d < dt) { dt = d; t = n; } }
    return dt < 800 ? t : null;
  };
  return (pa, pb) => {
    const a = terdekat(pa), b = terdekat(pb);
    if (a == null || b == null || a === b) return null;
    const jarakKe = new Map([[a, 0]]), asal = new Map(), antre = [[0, a]], selesai = new Set();
    while (antre.length) {
      let k = 0;
      for (let i = 1; i < antre.length; i++) if (antre[i][0] < antre[k][0]) k = i;
      const [d, n] = antre.splice(k, 1)[0];
      if (selesai.has(n)) continue;
      selesai.add(n);
      if (n === b) break;
      for (const [x, m] of tetangga.get(n)) {
        if (d + m < (jarakKe.get(x) ?? Infinity)) { jarakKe.set(x, d + m); asal.set(x, n); antre.push([d + m, x]); }
      }
    }
    if (!asal.has(b)) return null;
    const jalan = [b];
    while (jalan.at(-1) !== a) jalan.push(asal.get(jalan.at(-1)));
    return jalan.reverse().map(titik);
  };
}

// Douglas–Peucker presisi tinggi (derajat; 0.000012° ≈ 1,3 m supaya tikungan jalan tetap mulus saat di-zoom).
function sederhanakan(p, tol = 0.000012) {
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
const panjangGaris = (r) => { let x = 0; for (let k = 1; k < r.length; k++) x += jarak(r[k - 1], r[k]); return x; };

const stasiun = new Map(); // kunci "JARINGAN:Nama" → data
const jalurKeluar = [];

for (const j of JALUR) {
  const layanan = [];
  const batasGabung = j.jaringan === "TJ" ? 250 : 600;
  for (const id of j.relasi) {
    const { rel, stop, ways, titik } = bacaRelasi(id);
    const { nodes: garisNode, celah } = sambung(ways, titik, stop[0] ? [stop[0].lon, stop[0].lat] : null);
    const garis = garisNode.map(titik);
    // jika arah garis terbalik terhadap urutan pemberhentian pertama→terakhir, balikkan garis & indeks celah
    if (garis.length > 1 && stop.length >= 2) {
      const p0 = [stop[0].lon, stop[0].lat], pN = [stop.at(-1).lon, stop.at(-1).lat];
      if (jarak(garis[0], p0) + jarak(garis.at(-1), pN) > jarak(garis.at(-1), p0) + jarak(garis[0], pN) + 200) {
        garis.reverse();
        const baru = new Set();
        for (const c of celah) baru.add(garis.length - 2 - c);
        celah.clear();
        for (const c of baru) celah.add(c);
      }
    }
    let graf = null; // dibuat kalau perlu
    const ids = [];
    const snap = []; // { idx, t, q } proyeksi tiap pemberhentian ke ruas garis OSM
    let mulai = 0;
    const sts = [];
    for (const s of stop) {
      const nama = s.tags.name;
      let kunci = `${j.jaringan}:${nama}`, ke = 1;
      // nama sama tapi beda tempat (bus >250 m, rel >600 m): pisahkan supaya garis tidak tertarik keluar jalan
      while (stasiun.has(kunci) && jarak([stasiun.get(kunci).lon, stasiun.get(kunci).lat], [s.lon, s.lat]) > batasGabung) kunci = `${j.jaringan}:${nama}#${++ke}`;
      if (!stasiun.has(kunci)) {
        stasiun.set(kunci, { id: `${j.jaringan.toLowerCase()}-${slug(nama)}${ke > 1 ? `-${ke}` : ""}`, nama, jaringan: j.jaringan, lon: s.lon, lat: s.lat, jalur: [], kode: s.tags.ref });
      }
      const st = stasiun.get(kunci);
      sts.push({ st, asli: [s.lon, s.lat] });
      if (!st.jalur.includes(j.id)) st.jalur.push(j.id);
      ids.push(st.id);
      // proyeksikan koordinat asli pemberhentian ke segmen garis terdekat, maju terus dari pemberhentian sebelumnya
      let terbaik = null, dTerbaik = Infinity;
      const batas = Math.min(garis.length - 1, mulai + 4000);
      for (let i = mulai; i < batas; i++) {
        if (celah.has(i)) continue;
        const pr = proyeksi([s.lon, s.lat], garis[i], garis[i + 1]);
        if (pr.d < dTerbaik) { dTerbaik = pr.d; terbaik = { idx: i, t: pr.t, q: pr.q }; }
      }
      if (terbaik && dTerbaik < 800) { snap.push(terbaik); mulai = terbaik.idx; }
      else snap.push(null);
    }
    const segmen = [];
    const meter = [];
    for (let i = 0; i < ids.length - 1; i++) {
      const a = snap[i], b = snap[i + 1];
      const pa = sts[i].asli, pb = sts[i + 1].asli;
      const lurus = jarak(pa, pb);
      let ruas = null;
      let adaCelah = false;
      if (a && b && (b.idx > a.idx || (b.idx === a.idx && b.t >= a.t))) {
        for (let k = a.idx; k < b.idx; k++) if (celah.has(k)) { adaCelah = true; break; }
        const r = [a.q];
        for (let k = a.idx + 1; k <= b.idx; k++) r.push(garis[k]);
        r.push(b.q);
        // terima langsung bila tidak melompati celah dan tidak melingkar berlebih
        if (!adaCelah && panjangGaris(r) <= lurus * 8 + 4000) ruas = r;
      }
      if (!ruas) {
        graf ??= grafRel(ways, titik);
        const lintas = graf(pa, pb);
        if (lintas && panjangGaris(lintas) <= lurus * 8 + 4000) ruas = lintas;
      }
      if (!ruas) {
        ruas = [pa, pb];
        console.warn(`  ! ruas aneh ${j.id} ${sts[i].st.nama}→${sts[i + 1].st.nama}, pakai garis lurus`);
      }
      const m = panjangGaris(ruas);
      segmen.push(sederhanakan(ruas, 0.000012).map(bulat));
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
  const d = jarak([a.lon, a.lat], [b.lon, b.lat]);
  // beda jaringan (halte ↔ stasiun) < 350 m; antar-halte TJ yang namanya beda < 200 m
  const batas = a.jaringan !== b.jaringan ? 350 : a.jaringan === "TJ" ? 200 : 0;
  if (d < batas) tambahTransit(a, b, Math.max(3, Math.round((d * 1.4) / 75) + 2), a.jaringan === b.jaringan ? "Jalan kaki antar-halte" : a.jaringan === "TJ" || b.jaringan === "TJ" ? "Jalan kaki halte ↔ stasiun" : "");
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
for (const j of hasil.jalur) for (const l of j.layanan) if (l.stasiun.length < 2) console.warn(`  ! layanan kosong ${j.id} ${l.nama}`);
console.log(`stasiun ${hasil.stasiun.length}, jalur ${hasil.jalur.length}, transit ${hasil.transit.length}, ${(fs.statSync(KELUAR).size / 1024).toFixed(0)} KB`);
if (process.argv.includes("--rinci")) for (const t of hasil.transit) console.log(`  ⇄ ${t.a} — ${t.b} (${t.menit} mnt) ${t.catatan}`);
