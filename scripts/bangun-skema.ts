// Hitung tata letak peta rute skematik sekali → src/data/skema.json. Jalankan: npm run skema
import fs from "node:fs";
import { hitungSkema } from "../src/lib/skema-tata";

const t0 = Date.now();
const s = hitungSkema();
fs.writeFileSync(new URL("../src/data/skema.json", import.meta.url), JSON.stringify(s));
console.log(`skema: ${s.stasiun.length} stasiun, ${s.garis.length} garis, ${Date.now() - t0} ms`);
