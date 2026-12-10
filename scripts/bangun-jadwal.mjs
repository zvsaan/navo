// Ubah PDF jadwal resmi KAI Commuter (GAPEKA) jadi src/data/jadwal-krl.json.
// PDF diunduh manual dari https://www.kci.id/layanan/info-pelanggan/jadwalcommuterline-gapeka2026
// (situsnya diproteksi Cloudflare, jadi tidak diunduh otomatis).
// Pemakaian: npm run jadwal -- <folder-pdf>   (bawaan: ../jadwal-krl)
//
// Tabel dibaca dari koordinat tiap kata (bukan teks layout), jadi jam selalu masuk ke kolom
// stasiun yang benar: kolom = kepala stasiun terdekat secara horizontal, baris = posisi vertikal.
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const akar = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const folder = resolve(process.argv[2] || join(akar, "..", "jadwal-krl"));
const jaringan = JSON.parse(readFileSync(join(akar, "src/data/jaringan.json"), "utf8"));
const adaStasiun = new Set(jaringan.stasiun.map((s) => s.id));

// Kode stasiun di PDF → id stasiun Navo. null = stasiun belum ada di peta Navo (dilewati).
const KODE = {
  NMO: "nambo", CBN: "cibinong", PDRG: null, BOO: "bogor", CLT: "cilebut", BJD: "bojonggede", CTA: "citayam",
  DP: "depok", DPB: "depok-baru", POC: "pondok-cina", UI: "universitas-indonesia", UP: "universitas-pancasila",
  LNA: "lenteng-agung", TNT: "tanjung-barat", PSM: "pasar-minggu", PSMB: "pasar-minggu-baru", DRN: "duren-kalibata",
  CW: "cawang", TEB: "tebet", MRI: "manggarai", CKI: "cikini", GDD: "gondangdia", GMR: null, JUA: "juanda",
  SW: "sawah-besar", MGB: "mangga-besar", JAY: "jayakarta", JAKK: "jakarta-kota",
  CKR: "cikarang", TLM: "metland-telagamurni", CIT: "cibitung", TB: "tambun", BKST: "bekasi-timur", BKS: "bekasi",
  KRI: "kranji", CUK: "cakung", KLDB: "klender-baru", BUA: "buaran", KLD: "klender", JNG: "jatinegara",
  POK: "pondok-jati", KMT: "kramat", GST: "gang-sentiong", PSE: "pasar-senen", KMO: "kemayoran", RJW: "rajawali",
  MTR: "matraman", SUD: "sudirman", SUDB: "bni-city", THB: "tanah-abang", DU: "duri", AK: "angke", KPB: "kampung-bandan",
  RK: "rangkasbitung", CTR: "citeras", MJ: "maja", CKY: null, TGS: "tigaraksa", TEJ: "tenjo", DAR: "daru",
  CJT: "cilejit", PRP: "parungpanjang", JTK: "jatake", CC: "cicayur", CSK: "cisauk", SRP: "serpong", RU: "rawa-buntu",
  SDM: "sudimara", JMU: "jurangmangu", PDJ: "pondok-ranji", KBY: "kebayoran", PLM: "palmerah",
  TNG: "tangerang", THI: "tanah-tinggi", BPR: "batu-ceper", PI: "poris", KDS: "kalideres", RW: "rawa-buaya",
  BOI: "bojong-indah", TKO: "taman-kota", PSG: "pesing", GRG: "grogol",
  AC: "ancol", JIS: null, TPK: "tanjung-priuk",
};
// Tabel KA Bandara memakai nama stasiun, bukan kode.
const NAMA_BANDARA = {
  "BOGOR": "krl-bogor", "DEPOK BARU": "krl-depok-baru", "MANGGARAI": "krl-manggarai", "BNI CITY": "krl-bni-city",
  "DURI": "krl-duri", "RAWA BUAYA": "krl-rawa-buaya", "BATU CEPER": "krl-batu-ceper", "BANDARA": "krl-bandara-soekarno-hatta",
};
for (const [k, v] of Object.entries(KODE)) if (v && !adaStasiun.has(`krl-${v}`)) throw new Error(`Kode ${k} → krl-${v} tidak ada di jaringan.json`);
for (const v of Object.values(NAMA_BANDARA)) if (!adaStasiun.has(v)) throw new Error(`${v} tidak ada di jaringan.json`);

function jalurDariJudul(judul) {
  if (/Bandara/.test(judul)) return "ka-bandara";
  if (/Bogor|Nambo/.test(judul)) return "krl-bogor";
  if (/Bekasi|Cikarang/.test(judul)) return "krl-cikarang";
  if (/Rangkasbitung/.test(judul)) return "krl-rangkas";
  if (/Tanjung Priok/.test(judul)) return "krl-priok";
  if (/Tangerang/.test(judul)) return "krl-tangerang";
  throw new Error(`Judul tabel tidak dikenal: ${judul}`);
}

const JAM = /^\d{2}:\d{2}$/;
const tengah = (k) => k.x + k.w / 2;

async function bacaPdf(file) {
  const doc = await getDocument({ data: new Uint8Array(readFileSync(file)), verbosity: 0 }).promise;
  const hasil = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tinggi = page.getViewport({ scale: 1 }).height;
    const kata = (await page.getTextContent()).items
      .filter((i) => i.str.trim())
      .map((i) => ({ s: i.str.trim(), x: i.transform[4], y: tinggi - i.transform[5], w: i.width }));
    hasil.push(...bacaHalaman(kata, `${file.split(/[\\/]/).pop()} hlm ${p}`));
  }
  return hasil;
}

/** Kelompokkan kata per baris (y berdekatan). */
function perBaris(kata, toleransi = 2.5) {
  const urut = [...kata].sort((a, b) => a.y - b.y || a.x - b.x);
  const baris = [];
  for (const k of urut) {
    const b = baris.at(-1);
    if (b && Math.abs(b.y - k.y) <= toleransi) b.kata.push(k); else baris.push({ y: k.y, kata: [k] });
  }
  for (const b of baris) b.kata.sort((a, c) => a.x - c.x);
  return baris;
}

function bacaHalaman(kata, asal) {
  const judul = kata.filter((k) => /^Jadwal Commuter Line/.test(k.s)).sort((a, b) => a.x - b.x);
  if (!judul.length) return [];
  const jalur = jalurDariJudul(judul[0].s);
  const baris = perBaris(kata);

  // Kepala kolom: baris dengan >= 5 kode stasiun; satu baris bisa memuat 2 tabel berdampingan.
  let kepala = [];
  if (jalur === "ka-bandara") {
    const kol = [];
    for (const k of kata) {
      const id = NAMA_BANDARA[k.s];
      if (id && !kol.some((c) => c.id === id)) kol.push({ id, x: tengah(k), y: k.y });
    }
    kepala = [{ y: Math.min(...kol.map((c) => c.y)), kol, xMin: -Infinity, xMax: Infinity }];
  } else {
    for (const b of baris) {
      const kode = b.kata.filter((k) => k.s in KODE);
      if (kode.length < 5) continue;
      // pisah tabel berdampingan: jarak antar-kolom yang jauh lebih besar dari biasanya
      const grup = [[kode[0]]];
      for (let i = 1; i < kode.length; i++) {
        if (kode[i].x - kode[i - 1].x > 120) grup.push([]);
        grup.at(-1).push(kode[i]);
      }
      grup.forEach((g, i) => kepala.push({
        y: b.y,
        kol: g.map((k) => ({ id: KODE[k.s] && `krl-${KODE[k.s]}`, x: tengah(k), kode: k.s })),
        // batas tabel: kolom NO./NOMOR KA tabel kanan ada ±100pt di kiri kolom stasiun pertamanya
        xMin: i === 0 ? -Infinity : g[0].x - 110,
        xMax: i === grup.length - 1 ? Infinity : grup[i + 1][0].x - 110,
      }));
    }
  }
  if (!kepala.length) throw new Error(`${asal}: kepala kolom tidak ditemukan`);

  const perjalanan = [];
  for (const kp of kepala) {
    const jarakKol = Math.min(...kp.kol.slice(1).map((c, i) => Math.abs(c.x - kp.kol[i].x)));
    const kolPertama = Math.min(...kp.kol.map((c) => c.x));
    const kolTerakhir = Math.max(...kp.kol.map((c) => c.x));
    for (const b of baris) {
      if (b.y <= kp.y) continue;
      // kepala lain yang lebih dekat di atas baris ini (tabel kedua di halaman yang sama)
      const kpTerdekat = kepala.filter((k) => k.y < b.y && k.xMin === kp.xMin).sort((a, c) => c.y - a.y)[0];
      if (kpTerdekat !== kp) continue;
      const isi = b.kata.filter((k) => tengah(k) > kp.xMin && tengah(k) < kp.xMax);
      const jam = isi.filter((k) => JAM.test(k.s) || k.s === "Ls");
      if (jam.filter((k) => JAM.test(k.s)).length < 2) continue;
      // NO. lalu NOMOR KA: angka di kiri kolom stasiun pertama
      const angka = isi.filter((k) => tengah(k) < kolPertama - jarakKol / 2 && /^\d{1,4}[A-Z]?( - \d{1,4}[A-Z]?)?$/.test(k.s));
      if (angka.length < 2) throw new Error(`${asal}: baris y=${b.y.toFixed(0)} tanpa nomor KA`);
      const ka = angka[1].s.replace(" - ", "/");
      const relasi = isi.filter((k) => tengah(k) < kolPertama - jarakKol / 2 && !/^\d/.test(k.s)).map((k) => k.s).join(" ");
      const henti = [];
      for (const k of jam) {
        if (k.s === "Ls") continue; // langsung, tidak berhenti
        const kol = kp.kol.reduce((a, c) => (Math.abs(c.x - tengah(k)) < Math.abs(a.x - tengah(k)) ? c : a));
        if (Math.abs(kol.x - tengah(k)) > jarakKol * 0.6) throw new Error(`${asal}: jam ${k.s} KA ${ka} tidak pas di kolom mana pun`);
        if (!kol.id) continue; // stasiun belum ada di Navo
        const [h, m] = k.s.split(":").map(Number);
        henti.push({ id: kol.id, x: kol.x, menit: h * 60 + m, kode: kol.kode });
      }
      // keterangan: teks di kanan kolom terakhir, pada baris ini atau tepat di atas/bawahnya
      const ket = kata.filter((k) => k.x > kolTerakhir + jarakKol * 0.6 && tengah(k) < kp.xMax && Math.abs(k.y - b.y) <= (jalur === "ka-bandara" ? 8 : 2.5) && !JAM.test(k.s)).map((k) => k.s).join(" ");
      perjalanan.push({ ka, jalur, relasi, henti, ket, asal, y: b.y });
    }
  }
  return perjalanan;
}

// ---- jalankan ----
const pdf = readdirSync(folder).filter((f) => f.toLowerCase().endsWith(".pdf")).sort();
const wajib = ["Jabodetabek"];
for (const w of wajib) if (!pdf.some((f) => f.includes(w))) throw new Error(`PDF "${w}" tidak ada di ${folder}`);
const semua = [];
for (const f of pdf) {
  if (!/Jabodetabek|Nambo|Basoetta/i.test(f)) { console.log(`lewati ${f}`); continue; }
  const p = await bacaPdf(join(folder, f));
  console.log(`${f}: ${p.length} perjalanan`);
  semua.push(...p.map((x) => ({ ...x, file: f })));
}

// Rapikan tiap perjalanan: urut sesuai waktu, lewat tengah malam (+1440), keterangan khusus.
const galat = [];
const bersih = [];
for (const p of semua) {
  // urutan kolom di tabel = urutan perjalanan; jam yang mundur jauh berarti lewat tengah malam
  const kiriKeKanan = [...p.henti].sort((a, b) => a.x - b.x);
  let tambah = 0;
  for (let i = 1; i < kiriKeKanan.length; i++) {
    if (kiriKeKanan[i].menit + tambah < kiriKeKanan[i - 1].menit - 600) tambah += 1440;
    kiriKeKanan[i].menit += tambah;
  }
  let henti = [...kiriKeKanan].sort((a, b) => a.menit - b.menit);
  const mulaiDari = /Mulai melayani pengguna dari St\. ([A-Za-z ]+)/.exec(p.ket)?.[1];
  if (mulaiDari) {
    const i = henti.findIndex((h) => h.id === `krl-${mulaiDari.trim().toLowerCase().replace(/ /g, "-")}`);
    if (i < 0) galat.push(`${p.ka}: stasiun "${mulaiDari}" di keterangan tidak ketemu`); else henti = henti.slice(i);
  }
  for (let i = 1; i < henti.length; i++) if (henti[i].menit - henti[i - 1].menit > 90) galat.push(`${p.ka} (${p.asal}): jeda ${henti[i - 1].id}→${henti[i].id} ${henti[i].menit - henti[i - 1].menit} mnt`);
  if (henti.length < 2) { galat.push(`${p.ka} (${p.asal}): kurang dari 2 pemberhentian`); continue; }
  bersih.push({ ka: p.ka, jalur: p.jalur, batalLibur: /Sabtu.*Minggu/.test(p.ket) && /Batal/i.test(p.ket), henti: henti.map((h) => [h.id, h.menit]), file: p.file });
}

// PDF Nambo mengulang perjalanan yang juga ada di PDF Jabodetabek: harus identik, simpan sekali.
const unik = new Map();
for (const p of bersih) {
  const kunci = `${p.ka}|${p.henti[0][1]}`;
  const ada = unik.get(kunci);
  if (!ada) { unik.set(kunci, p); continue; }
  const sama = (a, b) => JSON.stringify(a.henti.filter(([id]) => b.henti.some(([x]) => x === id))) === JSON.stringify(b.henti.filter(([id]) => a.henti.some(([x]) => x === id)));
  if (!sama(ada, p)) galat.push(`KA ${p.ka}: beda antara ${ada.file} dan ${p.file}`);
  if (p.henti.length > ada.henti.length) unik.set(kunci, { ...p, batalLibur: p.batalLibur || ada.batalLibur });
}
if (galat.length) { console.error("GALAT:\n" + galat.join("\n")); process.exit(1); }

const daftar = [...unik.values()].sort((a, b) => a.jalur.localeCompare(b.jalur) || a.henti[0][1] - b.henti[0][1]);
const stasiun = [...new Set(daftar.flatMap((p) => p.henti.map(([id]) => id)))].sort();
const indeks = new Map(stasiun.map((s, i) => [s, i]));
const keluar = {
  $catatan: "Dibuat oleh scripts/bangun-jadwal.mjs dari PDF jadwal resmi KAI Commuter. Jangan diubah manual.",
  sumber: "jadwalKci2026",
  berlaku: "2026-12-01",
  pembaruan: pdf.find((f) => f.includes("Jabodetabek"))?.match(/Update Tanggal ([^.]+)\./)?.[1] ?? null,
  stasiun,
  // tiap perjalanan: [nomor KA, jalur, batal Sabtu/Minggu/libur (1/0), stasiun0, menit0, stasiun1, menit1, ...]
  perjalanan: daftar.map((p) => [p.ka, p.jalur, p.batalLibur ? 1 : 0, ...p.henti.flatMap(([id, m]) => [indeks.get(id), m])]),
};
writeFileSync(join(akar, "src/data/jadwal-krl.json"), JSON.stringify(keluar) + "\n");
const perJalur = Object.groupBy(daftar, (p) => p.jalur);
console.log(Object.entries(perJalur).map(([j, l]) => `${j}: ${l.length}`).join(", "));
console.log(`total ${daftar.length} perjalanan, ${stasiun.length} stasiun → src/data/jadwal-krl.json`);
