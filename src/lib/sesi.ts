// Kunci sederhana untuk fitur AI (supaya kuota Gemini gratis tidak dipakai orang lain).
// Peta, rute, dan data stasiun tetap terbuka tanpa login. .env: APP_PASSWORD, AUTH_SECRET (≥32 karakter).
import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";

const NAMA_COOKIE = "rute_sesi";
const UMUR_DETIK = 60 * 60 * 24 * 180;

function kunci() {
  const rahasia = process.env.AUTH_SECRET;
  if (!rahasia || rahasia.length < 32) throw new Error("AUTH_SECRET belum diisi (minimal 32 karakter) di .env");
  return new TextEncoder().encode(rahasia);
}

export function passwordBenar(masukan: string): boolean {
  const asli = process.env.APP_PASSWORD;
  if (!asli) return false;
  const a = createHash("sha256").update(masukan).digest();
  const b = createHash("sha256").update(asli).digest();
  return timingSafeEqual(a, b);
}

export async function buatSesi() {
  const token = await new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setSubject("saya")
    .setIssuedAt().setExpirationTime(`${UMUR_DETIK}s`).sign(kunci());
  const h = await headers();
  const https = h.get("x-forwarded-proto")?.split(",")[0]?.trim() === "https";
  (await cookies()).set(NAMA_COOKIE, token, { httpOnly: true, sameSite: "lax", secure: https, path: "/", maxAge: UMUR_DETIK });
}

export async function sudahMasuk(): Promise<boolean> {
  const token = (await cookies()).get(NAMA_COOKIE)?.value;
  if (!token) return false;
  try {
    await jwtVerify(token, kunci(), { algorithms: ["HS256"] });
    return true;
  } catch {
    return false;
  }
}
