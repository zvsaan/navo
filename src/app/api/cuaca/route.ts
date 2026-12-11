import { dataCuaca } from "@/lib/cuaca-server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json(await dataCuaca(), { headers: { "Cache-Control": "public, max-age=120" } });
  } catch {
    return Response.json({ wilayah: [], peringatan: [], pintuAir: [], diambil: 0, galat: "Data cuaca sedang tidak tersedia." }, { status: 502 });
  }
}
