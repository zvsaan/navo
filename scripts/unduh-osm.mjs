// Unduh ulang relasi OpenStreetMap tiap jalur ke data-osm/<ID>.json.
// Dipakai lewat `npm run perbarui-data` (bisa dijadwalkan cron mingguan di server).
// Semua relasi diunduh dulu; file lama baru ditimpa kalau semuanya berhasil.
import fs from "node:fs";
import { JALUR } from "./konfigurasi-jalur.mjs";

const API = "https://api.openstreetmap.org/api/0.6/relation";
const FOLDER = new URL("../data-osm/", import.meta.url);
const jeda = (ms) => new Promise((r) => setTimeout(r, ms));

// default: hanya relasi yang belum ada; `--semua` mengunduh ulang semuanya (dipakai perbarui-data)
const semua = process.argv.includes("--semua");
const ids = JALUR.flatMap((j) => j.relasi).filter((id) => semua || !fs.existsSync(new URL(`${id}.json`, FOLDER)));
const hasil = new Map();
for (const id of ids) {
  const res = await fetch(`${API}/${id}/full.json`, { headers: { "User-Agent": "navo-data-updater/1.0" } });
  if (!res.ok) throw new Error(`Relasi ${id}: HTTP ${res.status}`);
  const teks = await res.text();
  const data = JSON.parse(teks);
  if (!data.elements?.some((e) => e.type === "relation" && e.id === id)) throw new Error(`Relasi ${id}: isi tidak sesuai`);
  hasil.set(id, teks);
  console.log(`✓ ${id} (${(teks.length / 1024).toFixed(0)} KB)`);
  await jeda(1000); // sopan ke server OSM
}
for (const [id, teks] of hasil) fs.writeFileSync(new URL(`${id}.json`, FOLDER), teks);
console.log(`${hasil.size} relasi diperbarui. Lanjut: npm run data`);
