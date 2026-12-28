import { buatSesi, passwordBenar, sudahMasuk } from "@/lib/sesi";
import { buatPembatas, ipKlien } from "@/lib/batas-laju";
import { asalSah } from "@/lib/keamanan";

// Proteksi anti brute-force: maks 8 percobaan login per 15 menit per IP + jeda ringan
const batasMasuk = buatPembatas(8, 15 * 60_000);
let gagalTerakhir = 0;

export async function GET() {
  return Response.json({ masuk: await sudahMasuk() });
}

export async function POST(req: Request) {
  if (!asalSah(req)) return Response.json({ galat: "Permintaan ditolak." }, { status: 403 });
  const laju = batasMasuk(ipKlien(req));
  if (!laju.boleh) {
    return Response.json(
      { galat: `Terlalu banyak percobaan. Coba lagi dalam ${Math.ceil(laju.cobaLagiDetik / 60)} menit.` },
      { status: 429, headers: { "Retry-After": String(laju.cobaLagiDetik) } },
    );
  }
  const { password } = (await req.json().catch(() => ({}))) as { password?: unknown };
  if (Date.now() - gagalTerakhir < 1200) await new Promise((r) => setTimeout(r, 1200));
  if (typeof password !== "string" || password.length > 200 || !passwordBenar(password)) {
    gagalTerakhir = Date.now();
    return Response.json({ galat: "Password salah." }, { status: 401 });
  }
  await buatSesi();
  return Response.json({ masuk: true });
}
