import { buatSesi, passwordBenar, sudahMasuk } from "@/lib/sesi";

// jeda kecil per percobaan gagal supaya tebak-tebakan password lambat
let gagalTerakhir = 0;

export async function GET() {
  return Response.json({ masuk: await sudahMasuk() });
}

export async function POST(req: Request) {
  const { password } = (await req.json().catch(() => ({}))) as { password?: unknown };
  if (Date.now() - gagalTerakhir < 1500) await new Promise((r) => setTimeout(r, 1500));
  if (typeof password !== "string" || !passwordBenar(password)) {
    gagalTerakhir = Date.now();
    return Response.json({ galat: "Password salah." }, { status: 401 });
  }
  await buatSesi();
  return Response.json({ masuk: true });
}
