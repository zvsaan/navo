// Notifikasi di perangkat: izin, langganan push, dan kirim daftar stasiun yang dipantau ke server.
import { stasiunPantau } from "./notif";

export type StatusNotif = "memuat" | "tidak-didukung" | "pasang-dulu" | "ditolak" | "mati" | "aktif";
const KUNCI_SIMPAN = "navo:notif-stasiun";

const bacaLS = <T,>(k: string, awal: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : awal; } catch { return awal; } };
/** Stasiun dari rute & stasiun tersimpan + riwayat (kunci localStorage sama dengan lib/simpanan). */
export const stasiunSaatIni = () => stasiunPantau(bacaLS("rute:rute-favorit", []), bacaLS("rute:favorit", []), bacaLS("rute:riwayat", []));
const sidik = (s: string[]) => JSON.stringify([...s].sort());

const ios = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
const terpasang = () => matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
export const didukung = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const langgananKini = async () => (await navigator.serviceWorker.ready).pushManager.getSubscription();

export async function statusNotif(): Promise<StatusNotif> {
  if (!didukung()) return ios() && !terpasang() ? "pasang-dulu" : "tidak-didukung";
  if (Notification.permission === "denied") return "ditolak";
  return (await langgananKini()) ? "aktif" : "mati";
}

async function kirim(sub: PushSubscription, stasiun: string[]) {
  const r = await fetch("/api/notif", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ langganan: sub.toJSON(), stasiun }) });
  if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { galat?: string }).galat ?? "Gagal menyimpan langganan.");
  localStorage.setItem(KUNCI_SIMPAN, sidik(stasiun));
}

function keBiner(b64: string) {
  const s = atob((b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  const hasil = new Uint8Array(new ArrayBuffer(s.length));
  for (let i = 0; i < s.length; i++) hasil[i] = s.charCodeAt(i);
  return hasil;
}

const batasWaktu = <T,>(p: Promise<T>, ms: number, pesan: string) =>
  Promise.race([p, new Promise<never>((_, tolak) => setTimeout(() => tolak(new Error(pesan)), ms))]);

export async function nyalakan(): Promise<StatusNotif> {
  const izin = await Notification.requestPermission();
  if (izin !== "granted") return izin === "denied" ? "ditolak" : "mati";
  const { kunci } = (await (await fetch("/api/notif")).json()) as { kunci: string | null };
  if (!kunci) throw new Error("Notifikasi belum tersedia di server.");
  const reg = await navigator.serviceWorker.ready;
  // kalau pendaftaran selesai setelah batas waktu, sinkronNotif() mengirimnya saat aplikasi dibuka lagi
  const sub = (await reg.pushManager.getSubscription())
    ?? (await batasWaktu(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keBiner(kunci) }), 45_000, "Pendaftaran notifikasi terlalu lama. Coba lagi sebentar."));
  await kirim(sub, stasiunSaatIni());
  return "aktif";
}

export async function matikan(): Promise<StatusNotif> {
  const sub = await langgananKini();
  if (sub) {
    await fetch("/api/notif", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => null);
    await sub.unsubscribe().catch(() => null);
  }
  localStorage.removeItem(KUNCI_SIMPAN);
  return "mati";
}

/** Minta server mengirim satu notifikasi uji ke perangkat ini. Melempar Error berisi pesan untuk pengguna. */
export async function kirimTes() {
  const sub = await langgananKini();
  if (!sub) throw new Error("Perangkat ini belum terdaftar. Matikan lalu nyalakan lagi.");
  const r = await fetch("/api/notif", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
  if (!r.ok) throw new Error(((await r.json().catch(() => null)) as { galat?: string } | null)?.galat || "Gagal mengirim. Coba lagi nanti.");
}

/** Saat aplikasi dibuka: kalau berlangganan dan stasiun pantauan berubah (rute/stasiun baru disimpan), kirim ulang. */
export async function sinkronNotif() {
  if (!didukung() || Notification.permission !== "granted") return;
  const sub = await langgananKini();
  if (!sub) return;
  const s = stasiunSaatIni();
  if (localStorage.getItem(KUNCI_SIMPAN) !== sidik(s)) await kirim(sub, s).catch(() => null);
}
