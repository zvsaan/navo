// Ikon PWA Navo dari public/logo-navo.svg (sumber tunggal logo).
// Jalankan: npm run ikon  (sharp sudah ikut terpasang bersama Next.js)
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const pub = fileURLToPath(new URL("../public/", import.meta.url));
const svg = readFileSync(join(pub, "logo-navo.svg"));
const UKURAN = [["icon-512.png", 512], ["icon-192.png", 192], ["apple-touch-icon.png", 180], ["favicon-32.png", 32]];

for (const [nama, ukuran] of UKURAN) {
  await sharp(svg, { density: 300 }).resize(ukuran, ukuran).png().toFile(join(pub, nama));
}
console.log("ikon Navo dibuat");
