// Langganan notifikasi disimpan di file JSON (data/langganan.json, tidak ikut git/deploy) dan
// diperiksa tiap 5 menit dari proses server (lihat src/instrumentation.ts). Kunci VAPID di .env.
import "server-only";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import webpush from "web-push";
import { dataCuaca } from "./cuaca-server";
import { isiNotif, pilihKiriman, type Langganan } from "./notif";

const BERKAS = join(/*turbopackIgnore: true*/ process.env.NAVO_DATA ?? join(process.cwd(), "data"), "langganan.json");
const MAKS_LANGGANAN = 5000;

let siap: boolean | null = null;
function siapkan() {
  if (siap !== null) return siap;
  const pub = process.env.VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY;
  siap = !!(pub && priv);
  if (siap) webpush.setVapidDetails(process.env.VAPID_SUBJECT || "https://navo.fauzyy.my.id", pub!, priv!);
  return siap;
}
export const kunciPublik = () => (siapkan() ? process.env.VAPID_PUBLIC_KEY! : null);

async function baca(): Promise<Langganan[]> {
  try { return JSON.parse(await readFile(BERKAS, "utf8")) as Langganan[]; } catch { return []; }
}
async function tulis(d: Langganan[]) {
  await mkdir(dirname(BERKAS), { recursive: true });
  const sementara = `${BERKAS}.${process.pid}.tmp`;
  await writeFile(sementara, JSON.stringify(d));
  await rename(sementara, BERKAS);
}
/** Satu perubahan berkas pada satu waktu. */
let antre: Promise<unknown> = Promise.resolve();
function ubah<T>(f: (d: Langganan[]) => Promise<{ d: Langganan[]; hasil: T }> | { d: Langganan[]; hasil: T }): Promise<T> {
  const jalan = antre.then(async () => { const r = await f(await baca()); await tulis(r.d); return r.hasil; });
  antre = jalan.catch(() => null);
  return jalan;
}

export function simpanLangganan(l: Pick<Langganan, "endpoint" | "keys" | "stasiun">) {
  return ubah((d) => {
    const lama = d.find((x) => x.endpoint === l.endpoint);
    if (lama) { Object.assign(lama, { keys: l.keys, stasiun: l.stasiun, diubah: Date.now() }); return { d, hasil: true }; }
    if (d.length >= MAKS_LANGGANAN) return { d, hasil: false };
    return { d: [...d, { ...l, terkirim: [], diubah: Date.now() }], hasil: true };
  });
}
export const hapusLangganan = (endpoint: string) => ubah((d) => ({ d: d.filter((x) => x.endpoint !== endpoint), hasil: true }));

/** Notifikasi uji untuk satu perangkat yang SUDAH berlangganan; paling sering sekali per menit per perangkat. */
const tesTerakhir = new Map<string, number>();
export async function kirimTes(endpoint: string): Promise<"ok" | "tak-ada" | "terlalu-sering" | "gagal"> {
  if (!siapkan()) return "gagal";
  const l = (await baca()).find((x) => x.endpoint === endpoint);
  if (!l) return "tak-ada";
  const kini = Date.now();
  if (kini - (tesTerakhir.get(endpoint) ?? 0) < 60_000) return "terlalu-sering";
  tesTerakhir.set(endpoint, kini);
  if (tesTerakhir.size > 1000) tesTerakhir.clear();
  try {
    await webpush.sendNotification({ endpoint: l.endpoint, keys: l.keys }, JSON.stringify({
      title: "Notifikasi Navo aktif",
      body: `Kamu akan dikabari kalau ada peringatan BMKG dekat ${l.stasiun.length} stasiunmu.`,
      url: "/cuaca", tag: "navo-tes",
    }), { TTL: 600, urgency: "high" });
    return "ok";
  } catch (e) {
    const kode = (e as { statusCode?: number }).statusCode;
    if (kode === 404 || kode === 410) { await hapusLangganan(endpoint); return "tak-ada"; }
    return "gagal";
  }
}

/** Kirim peringatan yang belum terkirim. Langganan kedaluwarsa (404/410) dihapus. */
export async function periksa(): Promise<number> {
  if (!siapkan()) return 0;
  const data = await dataCuaca();
  return ubah(async (d) => {
    const kiriman = pilihKiriman(d, data.peringatan, Date.now());
    const mati = new Set<string>();
    let terkirim = 0;
    for (const k of kiriman) {
      const l = d.find((x) => x.endpoint === k.endpoint)!;
      try {
        await webpush.sendNotification({ endpoint: l.endpoint, keys: l.keys }, JSON.stringify(isiNotif(k)), { TTL: 3600, urgency: "high" });
        terkirim++;
      } catch (e) {
        const kode = (e as { statusCode?: number }).statusCode;
        if (kode === 404 || kode === 410) mati.add(l.endpoint);
        else { console.error("[notif]", kode ?? String(e)); continue; } // gagal sementara: coba lagi pemeriksaan berikutnya
      }
      l.terkirim = [...l.terkirim, k.peringatan.id].slice(-50);
    }
    return { d: d.filter((x) => !mati.has(x.endpoint)), hasil: terkirim };
  });
}

let mulai = false;
export function mulaiPemeriksa() {
  if (mulai || !siapkan()) return;
  mulai = true;
  const jalan = () => periksa().then((n) => { if (n) console.log(`[notif] terkirim ${n}`); }).catch((e) => console.error("[notif]", String(e)));
  setTimeout(jalan, 30_000).unref();
  setInterval(jalan, 5 * 60_000).unref();
}
