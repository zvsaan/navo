import { z } from "zod";
import { stasiunById } from "@/lib/jaringan";
import { MAKS_STASIUN } from "@/lib/notif";
import { hapusLangganan, kirimTes, kunciPublik, simpanLangganan } from "@/lib/notif-server";
import { buatPembatas, ipKlien } from "@/lib/batas-laju";
import { asalSah, endpointPushSah } from "@/lib/keamanan";

export const dynamic = "force-dynamic";

const Endpoint = z.string().url().max(1000).refine(endpointPushSah, "Endpoint push tidak dikenali.");
const Langganan = z.object({
  langganan: z.object({ endpoint: Endpoint, keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(8).max(100) }) }),
  stasiun: z.array(z.string().max(80)).max(MAKS_STASIUN),
});

const batasKelola = buatPembatas(15, 10 * 60_000); // maks 15 ubah langganan / 10 menit per IP
const batasTes = buatPembatas(5, 5 * 60_000);      // maks 5 tes push / 5 menit per IP

function tolakBilaTakSah(req: Request, pembatas: ReturnType<typeof buatPembatas>): Response | null {
  if (!asalSah(req)) return Response.json({ galat: "Permintaan ditolak." }, { status: 403 });
  const laju = pembatas(ipKlien(req));
  if (!laju.boleh) {
    return Response.json(
      { galat: `Terlalu banyak permintaan. Coba lagi dalam ${laju.cobaLagiDetik} detik.` },
      { status: 429, headers: { "Retry-After": String(laju.cobaLagiDetik) } },
    );
  }
  return null;
}

/** Kunci publik VAPID untuk pushManager.subscribe; null = notifikasi belum disiapkan di server. */
export function GET() {
  return Response.json({ kunci: kunciPublik() });
}

export async function POST(req: Request) {
  const tolak = tolakBilaTakSah(req, batasKelola);
  if (tolak) return tolak;
  if (!kunciPublik()) return Response.json({ galat: "Notifikasi belum tersedia." }, { status: 503 });
  const h = Langganan.safeParse(await req.json().catch(() => null));
  if (!h.success) return Response.json({ galat: "Data tidak valid." }, { status: 400 });
  const stasiun = h.data.stasiun.filter((id) => stasiunById(id));
  const ok = await simpanLangganan({ ...h.data.langganan, stasiun });
  return ok ? Response.json({ ok: true, stasiun: stasiun.length }) : Response.json({ galat: "Kuota notifikasi penuh." }, { status: 507 });
}

export async function DELETE(req: Request) {
  const tolak = tolakBilaTakSah(req, batasKelola);
  if (tolak) return tolak;
  const h = z.object({ endpoint: Endpoint }).safeParse(await req.json().catch(() => null));
  if (!h.success) return Response.json({ galat: "Data tidak valid." }, { status: 400 });
  await hapusLangganan(h.data.endpoint);
  return Response.json({ ok: true });
}

/** Kirim notifikasi uji ke perangkat ini (harus sudah berlangganan). */
export async function PUT(req: Request) {
  const tolak = tolakBilaTakSah(req, batasTes);
  if (tolak) return tolak;
  const h = z.object({ endpoint: Endpoint }).safeParse(await req.json().catch(() => null));
  if (!h.success) return Response.json({ galat: "Data tidak valid." }, { status: 400 });
  const r = await kirimTes(h.data.endpoint);
  const galat = { "tak-ada": "Perangkat ini belum terdaftar. Matikan lalu nyalakan lagi.", "terlalu-sering": "Tunggu semenit sebelum tes lagi.", gagal: "Gagal mengirim. Coba lagi nanti." } as const;
  return r === "ok" ? Response.json({ ok: true }) : Response.json({ galat: galat[r] }, { status: r === "terlalu-sering" ? 429 : r === "tak-ada" ? 404 : 502 });
}
