import { cariTempat } from "@/lib/tempat";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.slice(0, 120) ?? "";
  try {
    return Response.json({ tempat: await cariTempat(q) });
  } catch {
    return Response.json({ tempat: [], galat: "Pencarian tempat sedang bermasalah." }, { status: 502 });
  }
}
