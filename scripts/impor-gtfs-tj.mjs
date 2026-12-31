// Impor data GTFS Statis Resmi PT Transportasi Jakarta (lisensi CC BY 4.0)
// ke src/data/jaringan.json dan src/data/layanan.json, sambil mempertahankan
// seluruh jaringan rel (KRL, MRT, LRT Jakarta, LRT Jabodebek, KA Bandara) dan Bus Kota Bodetabek.
//
// Penggunaan:
//   node scripts/impor-gtfs-tj.mjs <folder-gtfs>
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GTFS_DIR = process.argv[2] || path.join(ROOT, "data-gtfs");
const JARINGAN_PATH = path.join(ROOT, "src/data/jaringan.json");
const LAYANAN_PATH = path.join(ROOT, "src/data/layanan.json");

if (!fs.existsSync(path.join(GTFS_DIR, "routes.txt"))) {
  console.error(`Folder GTFS tidak ditemukan atau belum diekstrak: ${GTFS_DIR}`);
  process.exit(1);
}

// ---------- Utilitas ----------
const R = 6371000;
const rad = (d) => (d * Math.PI) / 180;
function jarak([lon1, lat1], [lon2, lat2]) {
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
const panjangGaris = (pts) => { let t = 0; for (let i = 1; i < pts.length; i++) t += jarak(pts[i - 1], pts[i]); return t; };
const bulat = ([x, y]) => [Math.round(x * 1e5) / 1e5, Math.round(y * 1e5) / 1e5];
const slug = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-");

function bacaCsv(namaFile) {
  const p = path.join(GTFS_DIR, namaFile);
  if (!fs.existsSync(p)) return [];
  const lines = fs.readFileSync(p, "utf8").replace(/^\uFEFF/, "").trim().split(/\r?\n/);
  const hdr = lines[0].split(",").map((h) => h.trim());
  const rows = [];
  for (let li = 1; li < lines.length; li++) {
    const line = lines[li];
    if (!line) continue;
    const cols = [];
    let cur = "", q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') {
        if (q && line[i + 1] === '"') { cur += '"'; i++; }
        else q = !q;
      } else if (c === "," && !q) {
        cols.push(cur);
        cur = "";
      } else {
        cur += c;
      }
    }
    cols.push(cur);
    const obj = {};
    for (let i = 0; i < hdr.length; i++) obj[hdr[i]] = (cols[i] ?? "").trim();
    rows.push(obj);
  }
  return rows;
}

function sederhanakan(pts, tol = 0.0001) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  const sqTol = tol * tol;
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay;
    const denom = dx * dx + dy * dy;
    let maxD = 0, idx = -1;
    for (let i = a + 1; i < b; i++) {
      const [x, y] = pts[i];
      const t = denom ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / denom)) : 0;
      const ddx = x - (ax + t * dx), ddy = y - (ay + t * dy);
      const d = ddx * ddx + ddy * ddy;
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > sqTol && idx !== -1) {
      keep[idx] = 1;
      stack.push([a, idx], [idx, b]);
    }
  }
  const out = [];
  for (let i = 0; i < pts.length; i++) if (keep[i]) out.push(pts[i]);
  return out;
}

function proyeksi(p, a, b) {
  const [x, y] = p, [ax, ay] = a, [bx, by] = b;
  const dx = bx - ax, dy = by - ay;
  const t = dx || dy ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))) : 0;
  const q = [ax + t * dx, ay + t * dy];
  return { q, t, d: jarak(p, q) };
}

function rapikanNamaHalte(nama) {
  return nama
    .replace(/^Halte\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalWarna(hex, kategori) {
  const bersih = (hex || "").replace(/^#/, "").trim();
  if (/^[0-9a-f]{6}$/i.test(bersih)) {
    // Hindari warna kuning terlalu terang (#ffff6d) yang sulit terbaca di latar peta terang
    if (bersih.toLowerCase() === "ffff6d") return "#d97706";
    if (bersih.toLowerCase() === "ffffff") return "#0284c7";
    return `#${bersih.toLowerCase()}`;
  }
  if (kategori === "Mikrotrans") return "#0077b6";
  if (kategori === "Royaltrans") return "#334155";
  if (kategori === "Transjabodetabek") return "#d97706";
  return "#2563eb";
}

function idRuteGtfs(shortName, desc) {
  const sn = shortName.trim();
  if (desc === "Mikrotrans" || /^JAK\.?/i.test(sn)) {
    const num = sn.replace(/^JAK\.?/i, "").replace(/[^a-z0-9]/gi, "").toLowerCase();
    return `jak-${num.padStart(2, "0")}`;
  }
  return `tj-${slug(sn)}`;
}

function formatSingkat(shortName, desc) {
  const sn = shortName.trim();
  if (desc === "Mikrotrans") return sn.toUpperCase();
  if (/^\d+$/.test(sn)) return `TJ ${sn}`;
  return sn.toUpperCase();
}

function formatNamaRute(shortName, longName, desc) {
  const sn = shortName.trim();
  const ln = longName.replace(/\s*-\s*/g, " – ").replace(/\s+/g, " ").trim();
  if (desc === "BRT" && /^\d+$/.test(sn)) return `Koridor ${sn} ${ln}`;
  if (desc === "BRT") return `BRT ${sn} ${ln}`;
  if (desc === "Mikrotrans") return `Mikrotrans ${sn.toUpperCase()} ${ln}`;
  if (desc === "Transjabodetabek") return `Transjabodetabek ${sn} ${ln}`;
  if (desc === "Royaltrans") return `Royaltrans ${sn} ${ln}`;
  return `TransJakarta ${sn} ${ln}`;
}

function hhmm(t) {
  if (!t) return null;
  const m = t.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const h = Math.min(24, Number(m[1]));
  const mn = h === 24 ? 0 : Math.min(59, Number(m[2]));
  return `${String(h).padStart(2, "0")}:${String(mn).padStart(2, "0")}`;
}

// ---------- 1. Baca data lama (pertahankan rel & Bus Kota Bodetabek) ----------
const jaringanLama = JSON.parse(fs.readFileSync(JARINGAN_PATH, "utf8"));
const layananLama = JSON.parse(fs.readFileSync(LAYANAN_PATH, "utf8"));

const isBodetabek = (id) => /^(tayo|depok|bekasi|bogor)-/.test(id);
const jalurPertahankan = jaringanLama.jalur.filter((j) => j.jaringan !== "TJ" || isBodetabek(j.id));
const idJalurPertahankan = new Set(jalurPertahankan.map((j) => j.id));
const relasiLamaById = new Map(jaringanLama.jalur.filter((j) => j.jaringan === "TJ").map((j) => [j.id, j.relasi ?? []]));
const warnaLamaById = new Map(jaringanLama.jalur.filter((j) => j.jaringan === "TJ").map((j) => [j.id, j.warna]));

const stasiunMap = new Map(); // id -> stasiun
const kunciNamaMap = new Map(); // "TJ:nama" -> [stasiun, ...]
for (const s of jaringanLama.stasiun) {
  const jalurSisa = s.jalur.filter((jid) => idJalurPertahankan.has(jid));
  if (!jalurSisa.length) continue;
  const baru = { ...s, jalur: jalurSisa };
  stasiunMap.set(baru.id, baru);
  if (baru.jaringan === "TJ") {
    const k = `TJ:${baru.nama.toLowerCase()}`;
    const arr = kunciNamaMap.get(k) ?? [];
    arr.push(baru);
    kunciNamaMap.set(k, arr);
  }
}

// ---------- 2. Baca GTFS ----------
console.log(`Membaca GTFS dari ${GTFS_DIR}...`);
const routes = bacaCsv("routes.txt");
const stops = bacaCsv("stops.txt");
const trips = bacaCsv("trips.txt");
const stopTimes = bacaCsv("stop_times.txt");
const frequencies = bacaCsv("frequencies.txt");
const shapesRaw = bacaCsv("shapes.txt");

const stopById = new Map(stops.map((s) => [s.stop_id, s]));
const shapeMap = new Map();
for (const r of shapesRaw) {
  const lon = Number(r.shape_pt_lon), lat = Number(r.shape_pt_lat);
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
  const arr = shapeMap.get(r.shape_id) ?? [];
  arr.push([Number(r.shape_pt_sequence), lon, lat]);
  shapeMap.set(r.shape_id, arr);
}
for (const [sid, arr] of shapeMap) {
  arr.sort((a, b) => a[0] - b[0]);
  shapeMap.set(sid, arr.map(([, lon, lat]) => [lon, lat]));
}

const stimesByTrip = new Map();
for (const r of stopTimes) {
  const arr = stimesByTrip.get(r.trip_id) ?? [];
  arr.push([Number(r.stop_sequence), r.stop_id]);
  stimesByTrip.set(r.trip_id, arr);
}
for (const [tid, arr] of stimesByTrip) {
  arr.sort((a, b) => a[0] - b[0]);
  stimesByTrip.set(tid, arr.map(([, sid]) => sid));
}

const freqByTrip = new Map();
for (const f of frequencies) {
  const arr = freqByTrip.get(f.trip_id) ?? [];
  arr.push({
    start: hhmm(f.start_time),
    end: hhmm(f.end_time),
    headway: Number(f.headway_secs) || 0,
  });
  freqByTrip.set(f.trip_id, arr);
}

const activeSvc = new Set(["SH", "HK", "HL", "HM", "HR"]);
const tripsByRoute = new Map();
for (const t of trips) {
  if (!activeSvc.has(t.service_id)) continue;
  const st = stimesByTrip.get(t.trip_id);
  if (!st || st.length < 2) continue;
  const arr = tripsByRoute.get(t.route_id) ?? [];
  arr.push(t);
  tripsByRoute.set(t.route_id, arr);
}

// ---------- 3. Pemilih trip kanonik (1 loop atau 2 arah utama per rute) ----------
function skorTrip(t) {
  const tid = t.trip_id;
  const stopsCount = (stimesByTrip.get(tid) ?? []).length;
  const fs = freqByTrip.get(tid) ?? [];
  const minHeadway = fs.length ? Math.min(...fs.map((x) => x.headway || 9999)) : 3600;
  const isR = /-R\d+$/i.test(tid);
  const isL = /-L\d+$/i.test(tid);
  const isP = /-P\d+$/i.test(tid);
  const isVia = /\bvia\s+(tol|cideng|gerbang)/i.test(t.trip_headsign || "");
  let skor = 0;
  if (isR) skor += 1000;
  else if (isL) skor += 850;
  else if (!isP) skor += 500;
  if (t.service_id === "SH") skor += 300;
  else if (t.service_id === "HK" || t.service_id === "HR") skor += 200;
  if (isVia) skor -= 250;
  // frekuensi lebih rapat lebih utama (maks +200)
  skor += Math.max(0, 200 - Math.round(minHeadway / 15));
  // jumlah halte lebih lengkap sedikit menambah skor
  skor += Math.min(100, stopsCount);
  return skor;
}

function pilihTripUtama(ts) {
  const dir0 = ts.filter((t) => t.direction_id === "0").sort((a, b) => skorTrip(b) - skorTrip(a));
  const dir1 = ts.filter((t) => t.direction_id === "1").sort((a, b) => skorTrip(b) - skorTrip(a));
  const pilih = [];

  // Cek apakah rute ini aslinya rute melingkar (loop -Lxx yang mencakup pulang-pergi)
  const loop0 = dir0.find((t) => /-L\d+$/i.test(t.trip_id));
  const reg0 = dir0.find((t) => /-R\d+$/i.test(t.trip_id));
  const reg1 = dir1.find((t) => /-R\d+$/i.test(t.trip_id));

  if (reg0 && reg1) {
    pilih.push(reg0, reg1);
  } else if (loop0 && (!reg0 || !reg1)) {
    const cLoop = (stimesByTrip.get(loop0.trip_id) ?? []).length;
    const cReg1 = reg1 ? (stimesByTrip.get(reg1.trip_id) ?? []).length : 0;
    // Jika loop sudah jauh lebih lengkap dari satu arah saja, pakai loop saja agar tidak duplikat
    if (cLoop >= cReg1 * 1.4 || !reg1) pilih.push(loop0);
    else pilih.push(loop0, reg1);
  } else {
    if (dir0[0]) pilih.push(dir0[0]);
    if (dir1[0]) pilih.push(dir1[0]);
  }
  return pilih;
}

// ---------- 4. Resolusi halte GTFS -> simpul stasiun Navo ----------
function daftarAtauAmbilHalte(stopId, jalurId) {
  let raw = stopById.get(stopId);
  if (!raw) return null;
  if (raw.parent_station && stopById.has(raw.parent_station)) {
    raw = stopById.get(raw.parent_station);
  }
  const lon = Number(raw.stop_lon), lat = Number(raw.stop_lat);
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;
  const nama = rapikanNamaHalte(raw.stop_name);
  if (!nama) return null;

  const kunciNama = `TJ:${nama.toLowerCase()}`;
  const kandidat = kunciNamaMap.get(kunciNama) ?? [];
  for (const s of kandidat) {
    if (jarak([s.lon, s.lat], [lon, lat]) <= 250) {
      if (!s.jalur.includes(jalurId)) s.jalur.push(jalurId);
      return { st: s, asli: [lon, lat] };
    }
  }
  const dasarId = `tj-${slug(nama) || raw.stop_id.toLowerCase()}`;
  let id = dasarId;
  let ke = 1;
  while (stasiunMap.has(id)) id = `${dasarId}-${++ke}`;
  const baru = {
    id,
    nama,
    jaringan: "TJ",
    lon: bulat([lon, lat])[0],
    lat: bulat([lon, lat])[1],
    jalur: [jalurId],
  };
  stasiunMap.set(id, baru);
  kandidat.push(baru);
  kunciNamaMap.set(kunciNama, kandidat);
  return { st: baru, asli: [lon, lat] };
}

function potongShape(shapePts, sts) {
  const segmen = [];
  const meter = [];
  if (!shapePts || shapePts.length < 2) {
    for (let i = 0; i < sts.length - 1; i++) {
      const ruas = [sts[i].asli, sts[i + 1].asli];
      segmen.push(ruas.map(bulat));
      meter.push(Math.round(jarak(ruas[0], ruas[1])));
    }
    return { segmen, meter };
  }

  // Proyeksikan tiap halte ke shape secara monoton maju
  const snap = [];
  let mulai = 0;
  for (const item of sts) {
    let best = null, bestD = Infinity;
    const batas = Math.min(shapePts.length - 1, mulai + 2500);
    for (let i = mulai; i < batas; i++) {
      const pr = proyeksi(item.asli, shapePts[i], shapePts[i + 1]);
      if (pr.d < bestD) { bestD = pr.d; best = { idx: i, t: pr.t, q: pr.q }; }
    }
    if (best && bestD < 500) {
      snap.push(best);
      mulai = best.idx;
    } else {
      snap.push(null);
    }
  }

  for (let i = 0; i < sts.length - 1; i++) {
    const a = snap[i], b = snap[i + 1];
    const pa = sts[i].asli, pb = sts[i + 1].asli;
    const lurus = jarak(pa, pb);
    let ruas = null;
    if (a && b && (b.idx > a.idx || (b.idx === a.idx && b.t >= a.t))) {
      const r = [a.q];
      for (let k = a.idx + 1; k <= b.idx; k++) r.push(shapePts[k]);
      r.push(b.q);
      if (panjangGaris(r) <= lurus * 6 + 3000) ruas = r;
    }
    if (!ruas) ruas = [pa, pb];
    const m = panjangGaris(ruas);
    // Toleransi 0.0001° ≈ 11 m: mulus di jalan tapi tetap kompak di jaringan.json
    segmen.push(sederhanakan(ruas, 0.0001).map(bulat));
    meter.push(Math.round(m));
  }
  return { segmen, meter };
}

// ---------- 5. Bangun seluruh rute GTFS ----------
const KATEGORI_OK = new Set(["BRT", "Angkutan Umum Integrasi", "Transjabodetabek", "Mikrotrans", "Royaltrans"]);
const urutanKategori = { BRT: 0, Transjabodetabek: 1, "Angkutan Umum Integrasi": 2, Royaltrans: 3, Mikrotrans: 4 };

// Gabungkan Royaltrans berakhiran R (mis. S12R -> S12) jika rute dasarnya ada
const routeByShort = new Map(routes.map((r) => [r.route_short_name.trim(), r]));
const ruteDiproses = routes
  .filter((r) => KATEGORI_OK.has(r.route_desc))
  .filter((r) => !(r.route_desc === "Royaltrans" && /R$/i.test(r.route_short_name) && routeByShort.has(r.route_short_name.slice(0, -1))))
  .sort((a, b) => {
    const ka = urutanKategori[a.route_desc] ?? 9, kb = urutanKategori[b.route_desc] ?? 9;
    if (ka !== kb) return ka - kb;
    return a.route_short_name.localeCompare(b.route_short_name, "id", { numeric: true });
  });

const jalurGtfs = [];
const layananBaru = {};
const seenId = new Set(jalurPertahankan.map((j) => j.id));

for (const r of ruteDiproses) {
  const id = idRuteGtfs(r.route_short_name, r.route_desc);
  if (seenId.has(id)) continue;

  let ts = tripsByRoute.get(r.route_id) ?? [];
  // Jika Royaltrans punya pasangan *R (arah balik), ikutkan trip-nya
  if (r.route_desc === "Royaltrans") {
    const rev = routeByShort.get(`${r.route_short_name}R`);
    if (rev) ts = [...ts, ...(tripsByRoute.get(rev.route_id) ?? [])];
  }
  const dipilih = pilihTripUtama(ts);
  if (!dipilih.length) continue;

  const isBrt = r.route_desc === "BRT";
  const isMikro = r.route_desc === "Mikrotrans";
  const isRoyal = r.route_desc === "Royaltrans";
  const isTransjabo = r.route_desc === "Transjabodetabek";
  const jenisBus = isBrt ? "brt" : isMikro ? "mikrotrans" : isRoyal ? "royaltrans" : "nonbrt";

  // Ambil headway & jam operasi dari frequencies.txt
  const semuaFreq = dipilih.flatMap((t) => freqByTrip.get(t.trip_id) ?? []);
  const headways = semuaFreq.map((f) => f.headway).filter((h) => h > 0);
  const headwayMnt = headways.length ? Math.max(4, Math.min(45, Math.round(Math.min(...headways) / 60))) : (isBrt ? 6 : isMikro ? 8 : 15);
  const mulaiList = semuaFreq.map((f) => f.start).filter(Boolean).sort();
  const selesaiList = semuaFreq.map((f) => f.end).filter(Boolean).sort();
  const is24Jam = mulaiList[0] === "00:00" && (selesaiList.at(-1) === "23:59" || selesaiList.at(-1) === "24:00");
  const jamMulai = is24Jam ? "05:00" : (mulaiList[0] || "05:00");
  const jamSelesai = is24Jam ? "22:00" : (selesaiList.at(-1) === "23:59" ? "23:55" : (selesaiList.at(-1) || "22:00"));

  const layananList = [];
  for (const t of dipilih) {
    const rawStops = stimesByTrip.get(t.trip_id) ?? [];
    const sts = [];
    for (const sid of rawStops) {
      const h = daftarAtauAmbilHalte(sid, id);
      if (!h) continue;
      if (sts.at(-1)?.st.id === h.st.id) continue;
      sts.push(h);
    }
    if (sts.length < 2) continue;
    const shapePts = shapeMap.get(t.shape_id);
    const { segmen, meter } = potongShape(shapePts, sts);
    layananList.push({
      id: t.trip_id,
      nama: `${r.route_short_name} arah ${t.trip_headsign || sts.at(-1).st.nama}`,
      stasiun: sts.map((x) => x.st.id),
      segmen,
      meter,
    });
  }
  if (!layananList.length) continue;

  seenId.add(id);
  const urutan = [...new Set(layananList.flatMap((l) => l.stasiun))];
  const warna = warnaLamaById.get(id) ?? normalWarna(r.route_color, r.route_desc);
  const kmj = isBrt ? 26 : isRoyal ? 30 : isTransjabo ? 24 : isMikro ? 18 : 20;
  const henti = isBrt ? 0.5 : isMikro ? 0.35 : 0.4;
  const tunggu = Math.max(4, Math.min(20, Math.round(headwayMnt * 0.75)));

  const objJalur = {
    id,
    nama: formatNamaRute(r.route_short_name, r.route_long_name, r.route_desc),
    singkat: formatSingkat(r.route_short_name, r.route_desc),
    jaringan: "TJ",
    warna,
    kmj,
    henti,
    tunggu,
    searah: true,
    jenisBus,
    ...(isRoyal ? { premium: true } : {}),
    ...(isTransjabo ? { transjabodetabek: true } : {}),
    relasi: relasiLamaById.get(id) ?? [],
    sumberGtfs: r.route_id,
    urutan,
    layanan: layananList,
  };
  jalurGtfs.push(objJalur);

  // Entri layanan.json resmi dari GTFS
  const catatanJam = is24Jam
    ? "Layanan utama 05.00–22.00; malam hari tersedia layanan AMARI (24 jam)."
    : isRoyal
      ? "Beroperasi hari kerja pada jam sibuk pagi & sore (lihat aplikasi TJ)."
      : isTransjabo
        ? "Jam operasi resmi GTFS TransJakarta (cek aplikasi TJ untuk penyesuaian terbaru)."
        : "Jam operasi resmi GTFS TransJakarta.";

  layananBaru[id] = {
    relasi: r.route_long_name.replace(/\s*-\s*/g, " ⇄ ").replace(/\s+/g, " ").trim(),
    jam: {
      mulai: jamMulai,
      selesai: jamSelesai,
      catatan: catatanJam,
      sumber: ["gtfsTj"],
    },
    frekuensi: {
      sibuk: headwayMnt,
      biasa: Math.min(45, Math.round(headwayMnt * 1.4)),
      perkiraan: headways.length === 0,
      jamSibuk: "umum",
      ...(isRoyal ? { catatan: "Bus premium, beroperasi di jam sibuk hari kerja." } : {}),
      sumber: ["gtfsTj"],
    },
  };
}

// ---------- 6. Bangun transit (grid spasial O(N) + jaminan konektivitas 100%) ----------
const semuaJalur = [...jalurPertahankan, ...jalurGtfs];
const daftarStasiun = [...stasiunMap.values()];

const transitMap = new Map();
const tambahTransit = (a, b, menit, catatan) => {
  if (a.id === b.id) return;
  const k = [a.id, b.id].sort().join("|");
  const ada = transitMap.get(k);
  if (!ada || menit < ada.menit) {
    transitMap.set(k, { a: a.id, b: b.id, menit, catatan });
  }
};

// Pertahankan transit manual & rel↔rel dari jaringan lama (jika kedua stasiun masih ada)
for (const t of jaringanLama.transit) {
  const a = stasiunMap.get(t.a), b = stasiunMap.get(t.b);
  if (a && b && (a.jaringan !== "TJ" || b.jaringan !== "TJ")) {
    tambahTransit(a, b, t.menit, t.catatan);
  }
}

// Indeks grid 0.003° (~330 m)
const CELL = 0.003;
const grid = new Map();
for (const s of daftarStasiun) {
  const gx = Math.floor(s.lon / CELL), gy = Math.floor(s.lat / CELL);
  const k = `${gx},${gy}`;
  const arr = grid.get(k) ?? [];
  arr.push(s);
  grid.set(k, arr);
}
function tetanggaDekat(s, radiusSel = 1) {
  const gx = Math.floor(s.lon / CELL), gy = Math.floor(s.lat / CELL);
  const out = [];
  for (let dx = -radiusSel; dx <= radiusSel; dx++) {
    for (let dy = -radiusSel; dy <= radiusSel; dy++) {
      const arr = grid.get(`${gx + dx},${gy + dy}`);
      if (arr) out.push(...arr);
    }
  }
  return out;
}

const berbagiJalur = (a, b) => a.jalur.some((j) => b.jalur.includes(j));

for (const s of daftarStasiun) {
  const dekat = tetanggaDekat(s, 1);
  if (s.jaringan !== "TJ") {
    // Stasiun rel -> maks 5 halte TJ terdekat dalam 350 m
    const halteDekat = dekat
      .filter((x) => x.jaringan === "TJ")
      .map((x) => ({ x, d: jarak([s.lon, s.lat], [x.lon, x.lat]) }))
      .filter((o) => o.d < 350)
      .sort((a, b) => a.d - b.d)
      .slice(0, 5);
    for (const { x, d } of halteDekat) {
      tambahTransit(s, x, Math.max(3, Math.round((d * 1.4) / 75) + 2), "Jalan kaki halte ↔ stasiun");
    }
  } else {
    // Halte TJ -> maks 4 halte TJ terdekat dalam 180 m yang belum berbagi jalur yang sama
    const tjDekat = dekat
      .filter((x) => x.jaringan === "TJ" && x.id !== s.id && !berbagiJalur(s, x))
      .map((x) => ({ x, d: jarak([s.lon, s.lat], [x.lon, x.lat]) }))
      .filter((o) => o.d < 180)
      .sort((a, b) => a.d - b.d)
      .slice(0, 4);
    for (const { x, d } of tjDekat) {
      tambahTransit(s, x, Math.max(2, Math.round((d * 1.4) / 75) + 1), "Jalan kaki antar-halte");
    }
  }
}

// Cek konektivitas graf berarah (BFS dari stasiun pertama) agar 0 pulau terisolasi
function komponenTercapai(startId) {
  const adj = new Map();
  const add = (a, b) => { const l = adj.get(a); if (l) l.push(b); else adj.set(a, [b]); };
  for (const j of semuaJalur) {
    for (const l of j.layanan) {
      for (let i = 0; i < l.stasiun.length - 1; i++) {
        add(l.stasiun[i], l.stasiun[i + 1]);
        if (!j.searah) add(l.stasiun[i + 1], l.stasiun[i]);
      }
    }
  }
  for (const t of transitMap.values()) { add(t.a, t.b); add(t.b, t.a); }
  const vis = new Set([startId]);
  const q = [startId];
  while (q.length) {
    const cur = q.shift();
    for (const nxt of adj.get(cur) ?? []) {
      if (!vis.has(nxt)) { vis.add(nxt); q.push(nxt); }
    }
  }
  return vis;
}

const asalUtama = daftarStasiun[0].id;
let jembatan = 0;
for (let putaran = 0; putaran < 20; putaran++) {
  const vis = komponenTercapai(asalUtama);
  if (vis.size === daftarStasiun.length) break;
  // Sambungkan stasiun tak tercapai yang paling dekat ke komponen utama
  const utama = daftarStasiun.filter((s) => vis.has(s.id));
  const sisa = daftarStasiun.filter((s) => !vis.has(s.id));
  let bestA = null, bestB = null, bestD = Infinity;
  for (const a of sisa) {
    for (const b of utama) {
      const d = jarak([a.lon, a.lat], [b.lon, b.lat]);
      if (d < bestD) { bestD = d; bestA = a; bestB = b; }
    }
  }
  if (!bestA || !bestB || bestD > 2500) {
    console.warn(`  ! Masih ada ${sisa.length} stasiun terpisah (terdekat ${Math.round(bestD)} m): ${bestA?.nama}`);
    break;
  }
  tambahTransit(bestA, bestB, Math.max(3, Math.round((bestD * 1.4) / 75) + 2), "Jalan kaki antar-halte");
  jembatan++;
}

// ---------- 7. Simpan jaringan.json & layanan.json ----------
const hasilJaringan = {
  dibuat: new Date().toISOString().slice(0, 10),
  sumber: "© OpenStreetMap contributors (ODbL) & PT Transportasi Jakarta GTFS (CC BY 4.0)",
  stasiun: daftarStasiun,
  jalur: semuaJalur,
  transit: [...transitMap.values()],
};

const layananJalurBaru = {};
for (const j of jalurPertahankan) {
  if (layananLama.jalur[j.id]) layananJalurBaru[j.id] = layananLama.jalur[j.id];
}
for (const [id, val] of Object.entries(layananBaru)) {
  layananJalurBaru[id] = val;
}
const hasilLayanan = {
  ...layananLama,
  diperiksa: "31 Desember 2026",
  jalur: layananJalurBaru,
};

fs.writeFileSync(JARINGAN_PATH, JSON.stringify(hasilJaringan));
fs.writeFileSync(LAYANAN_PATH, JSON.stringify(hasilLayanan, null, 2));

const visAkhir = komponenTercapai(asalUtama);
console.log(`\nSelesai impor GTFS resmi TransJakarta!`);
console.log(`- Total jalur: ${semuaJalur.length} (${jalurPertahankan.length} rel/Bodetabek + ${jalurGtfs.length} GTFS TJ)`);
console.log(`- Total stasiun/halte: ${daftarStasiun.length} (terhubung: ${visAkhir.size}/${daftarStasiun.length}, jembatan: ${jembatan})`);
console.log(`- Total transit: ${hasilJaringan.transit.length}`);
console.log(`- Ukuran jaringan.json: ${(fs.statSync(JARINGAN_PATH).size / 1024).toFixed(1)} KB`);
console.log(`- Ukuran layanan.json: ${(fs.statSync(LAYANAN_PATH).size / 1024).toFixed(1)} KB`);
