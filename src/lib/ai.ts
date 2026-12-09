// Asisten rute: Gemini (tier gratis) hanya MEMBACA pertanyaan (asal/tujuan) dan MENJELASKAN hasil.
// Rutenya sendiri dihitung program (lib/rute.ts) supaya tidak ada stasiun/rute karangan.
// .env: GEMINI_API_KEY (wajib), GEMINI_MODEL, GEMINI_MODEL_CADANGAN (opsional).
import "server-only";
import { z } from "zod";
import { ambilJson, GalatAI } from "./json";

export { GalatAI };

export type PesanAI = { peran: "saya" | "ai"; teks: string };

// Kalau model utama baru saja menggantung/penuh, langsung pakai cadangan selama 10 menit.
let utamaBermasalahSampai = 0;

export const aiAktif = () => Boolean(process.env.GEMINI_API_KEY);



export async function panggil(sistem: string, pesan: PesanAI[], json: boolean): Promise<string> {
  const kunci = process.env.GEMINI_API_KEY;
  if (!kunci) throw new GalatAI("AI belum aktif: isi GEMINI_API_KEY di .env server.");
  const utama = process.env.GEMINI_MODEL || "gemini-flash-latest";
  const cadangan = process.env.GEMINI_MODEL_CADANGAN || "gemini-flash-lite-latest";
  const base = (process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com").replace(/\/$/, "");
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: sistem }] },
    contents: pesan.map((p) => ({ role: p.peran === "ai" ? "model" : "user", parts: [{ text: p.teks }] })),
    generationConfig: { temperature: 0.7, maxOutputTokens: 1024, ...(json ? { responseMimeType: "application/json" } : {}) },
  });

  // Model utama sering 503 saat ramai (atau 429 kuotanya habis): coba model cadangan sekali.
  const lewatiUtama = Date.now() < utamaBermasalahSampai;
  const daftar = cadangan && cadangan !== utama ? (lewatiUtama ? [cadangan] : [utama, cadangan]) : [utama];
  // Model utama kadang menggantung tanpa jawaban: batasi waktunya lalu pindah ke cadangan.
  let res: Response | null = null;
  for (const [i, model] of daftar.entries()) {
    const terakhir = i === daftar.length - 1;
    try {
      res = await fetch(`${base}/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": kunci },
        body,
        signal: AbortSignal.timeout(terakhir ? 30_000 : 15_000),
      });
    } catch {
      res = null; // timeout / jaringan: coba model berikutnya
      if (model === utama && !terakhir) utamaBermasalahSampai = Date.now() + 10 * 60_000;
      continue;
    }
    if (res.status !== 429 && res.status < 500) break;
    if (model === utama && !terakhir) utamaBermasalahSampai = Date.now() + 10 * 60_000;
  }

  if (!res) throw new GalatAI("AI sedang lambat atau tidak bisa dihubungi. Coba lagi sebentar lagi.");

  if (res.status === 429) throw new GalatAI("Kuota AI gratis sedang habis. Coba lagi nanti (kuota harian direset tiap hari).");
  if (res.status === 400 || res.status === 401 || res.status === 403) throw new GalatAI("API key Gemini tidak valid atau model tidak tersedia. Cek .env server.");
  if (!res.ok) throw new GalatAI(`AI sedang bermasalah (${res.status}). Coba lagi sebentar lagi.`);

  const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const teks = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  if (!teks) throw new GalatAI("AI tidak memberi jawaban. Coba ulangi dengan kalimat lain.");
  return teks;
}

export async function tanyaJson<T>(sistem: string, pesan: PesanAI[], skema: z.ZodType<T>): Promise<T> {
  const hasil = skema.safeParse(ambilJson(await panggil(sistem, pesan, true)));
  if (!hasil.success) throw new GalatAI("Balasan AI tidak sesuai format. Coba lagi.");
  return hasil.data;
}
