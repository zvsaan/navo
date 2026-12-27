import { cariTempat } from "@/lib/tempat";
import { buatPembatas, ipKlien } from "@/lib/batas-laju";

const batasTempat = buatPembatas(40, 60_000); // maks 40 pencarian tempat / menit per IP

export async function GET(req: Request) {
  const laju = batasTempat(ipKlien(req));
  if (!laju.boleh) {
    return Response.json(
      { tempat: [], galat: "Terlalu banyak pencarian. Tunggu sebentar ya." },
      { status: 429, headers: { "Retry-After": String(laju.cobaLagiDetik) } },
    );
  }
  const q = new URL(req.url).searchParams.get("q")?.slice(0, 120) ?? "";
  try {
    return Response.json({ tempat: await cariTempat(q) });
  } catch {
    return Response.json({ tempat: [], galat: "Pencarian tempat sedang bermasalah." }, { status: 502 });
  }
}
