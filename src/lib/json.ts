// Ambil JSON dari teks balasan model AI (kadang dibungkus ```json ... ``` atau diberi kalimat pengantar).
export class GalatAI extends Error {}

export function ambilJson(teks: string): unknown {
  const bersih = teks.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return JSON.parse(bersih);
  } catch {
    const awal = bersih.indexOf("{"), akhir = bersih.lastIndexOf("}");
    if (awal >= 0 && akhir > awal) {
      try { return JSON.parse(bersih.slice(awal, akhir + 1)); } catch { /* lanjut ke galat */ }
    }
    throw new GalatAI("Balasan AI tidak bisa dibaca. Coba lagi.");
  }
}
