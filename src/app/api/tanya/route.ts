import { z } from "zod";
import { tanyaAsisten } from "@/lib/asisten";
import { GalatAI } from "@/lib/ai";
import { sudahMasuk } from "@/lib/sesi";
import { buatPembatas, ipKlien } from "@/lib/batas-laju";
import { asalSah } from "@/lib/keamanan";

const Masukan = z.object({
  riwayat: z.array(z.object({ peran: z.enum(["saya", "ai"]), teks: z.string().max(1500) })).min(1).max(30),
  lokasi: z.object({ lon: z.number(), lat: z.number() }).optional(),
});

const MAKS_AI = Math.max(3, Number(process.env.AI_RATE_LIMIT) || 20);
const batasAi = buatPembatas(MAKS_AI, 10 * 60_000); // default 20 pertanyaan / 10 menit per IP

export async function POST(req: Request) {
  if (!asalSah(req)) return Response.json({ galat: "Permintaan ditolak." }, { status: 403 });
  if (process.env.AI_PUBLIK !== "1" && !(await sudahMasuk())) {
    return Response.json({ galat: "Masuk dulu untuk memakai AI." }, { status: 401 });
  }
  const laju = batasAi(ipKlien(req));
  if (!laju.boleh) {
    return Response.json(
      { galat: `Terlalu banyak pertanyaan AI. Coba lagi dalam ${laju.cobaLagiDetik} detik.` },
      { status: 429, headers: { "Retry-After": String(laju.cobaLagiDetik) } },
    );
  }
  const hasil = Masukan.safeParse(await req.json().catch(() => null));
  if (!hasil.success) return Response.json({ galat: "Pesan tidak valid." }, { status: 400 });
  try {
    return Response.json(await tanyaAsisten(hasil.data.riwayat, hasil.data.lokasi));
  } catch (e) {
    const pesan = e instanceof GalatAI ? e.message : "Terjadi kesalahan. Coba lagi.";
    if (!(e instanceof GalatAI)) console.error(e);
    return Response.json({ galat: pesan }, { status: 500 });
  }
}
