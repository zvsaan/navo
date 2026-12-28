// Utilitas keamanan server: validasi anti-SSRF untuk endpoint Web Push & verifikasi Origin (anti-CSRF).

/** Daftar domain resmi penyedia Web Push browser (FCM, Apple, Mozilla, Windows WNS). */
const DOMAIN_PUSH_RESMI = [
  "fcm.googleapis.com",
  "android.googleapis.com",
  "web.push.apple.com",
  "updates.push.services.mozilla.com",
  "push.services.mozilla.com",
];

const SUFIKS_PUSH_RESMI = [
  ".push.apple.com",
  ".notify.windows.com",
];

/** Pastikan endpoint Web Push adalah URL HTTPS milik penyedia push browser resmi (mencegah SSRF). */
export function endpointPushSah(mentah: string): boolean {
  let u: URL;
  try { u = new URL(mentah); } catch { return false; }
  if (u.protocol !== "https:") return false;
  if (u.username || u.password) return false;
  if (u.port && u.port !== "443") return false;
  const host = u.hostname.toLowerCase();
  if (!host || host === "localhost" || /^\d+(\.\d+){3}$/.test(host) || host.includes(":")) return false;
  if (DOMAIN_PUSH_RESMI.includes(host)) return true;
  return SUFIKS_PUSH_RESMI.some((s) => host.endsWith(s) && host.length > s.length);
}

/** Verifikasi header Origin pada permintaan mutasi (POST/PUT/DELETE) agar cocok dengan host aplikasi (anti-CSRF). */
export function asalSah(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // klien non-browser atau same-origin tertentu tanpa Origin
  let hostAsal: string;
  try { hostAsal = new URL(origin).host.toLowerCase(); } catch { return false; }

  const cocok = new Set<string>();
  for (const h of [req.headers.get("x-forwarded-host"), req.headers.get("host")]) {
    const bersih = h?.split(",")[0]?.trim().toLowerCase();
    if (bersih) cocok.add(bersih);
  }
  const situs = process.env.NEXT_PUBLIC_SITE_URL;
  if (situs) {
    try { cocok.add(new URL(situs).host.toLowerCase()); } catch { /* abaikan env tidak valid */ }
  }
  if (!cocok.size) {
    try { cocok.add(new URL(req.url).host.toLowerCase()); } catch { /* ignore */ }
  }
  return cocok.has(hostAsal);
}
