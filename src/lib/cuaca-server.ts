// Ambil & simpan sementara data cuaca/banjir di server.
// Prakiraan BMKG (per wilayah, 3-jam) diperbarui tiap jam; peringatan dini & tinggi muka air tiap 10 menit.
// Data lama tetap dikirim sambil diperbarui di belakang, jadi permintaan pengguna tidak menunggu BMKG.
import "server-only";
import wilayahCuaca from "@/data/wilayah-cuaca.json";
import { bacaBmkg, bacaCap, bacaPintuAir, bacaRssCap, type DataCuaca, type Peringatan, type PintuAir, type Wilayah } from "./cuaca";

const KEPALA = { "User-Agent": "Navo/1.0 (navo.fauzyy.my.id)" };
const MENIT = 60_000;
/** Kotak kasar Jabodetabek + Rangkasbitung: poligon peringatan di luar ini dibuang. */
const KOTAK = { latMin: -6.8, latMaks: -5.9, lonMin: 106.15, lonMaks: 107.3 };

async function ambil(url: string) {
  const r = await fetch(url, { headers: KEPALA, signal: AbortSignal.timeout(12_000), cache: "no-store" });
  if (!r.ok) throw new Error(`${url} → ${r.status}`);
  return r;
}

/** waktu = terakhir berhasil; gagal = terakhir gagal (dicoba lagi paling cepat 1 menit kemudian). */
type Simpanan<T> = { nilai: T | null; waktu: number; gagal: number; jalan: Promise<T> | null };
const baru = <T,>(): Simpanan<T> => ({ nilai: null, waktu: 0, gagal: 0, jalan: null });

/** Kembalikan nilai tersimpan; kalau sudah basi, perbarui di belakang. Tunggu hanya kalau belum ada sama sekali. */
async function segar<T>(s: Simpanan<T>, umur: number, muat: () => Promise<T>): Promise<T | null> {
  if (Date.now() - s.waktu > umur && Date.now() - s.gagal > MENIT && !s.jalan) {
    s.jalan = muat()
      .then((v) => { s.nilai = v; s.waktu = Date.now(); return v; })
      .catch((e) => { console.error("[cuaca]", String(e)); s.gagal = Date.now(); throw e; })
      .finally(() => { s.jalan = null; });
  }
  if (s.nilai === null && s.jalan) await s.jalan.catch(() => null);
  return s.nilai;
}

const sWilayah = baru<Wilayah[]>();
const sPeringatan = baru<Peringatan[]>();
const sPintu = baru<PintuAir[]>();
const capTersimpan = new Map<string, Peringatan | null>();

async function muatWilayah() {
  const hasil: Wilayah[] = [];
  const daftar = wilayahCuaca.wilayah;
  for (let i = 0; i < daftar.length; i += 5) { // 5 sekaligus; batas BMKG 60 permintaan/menit
    const bagian = await Promise.allSettled(daftar.slice(i, i + 5).map(async (w) => ({
      ...bacaBmkg(await (await ambil(`https://api.bmkg.go.id/publik/prakiraan-cuaca?adm4=${w.kode}`)).json()),
      nama: w.label,
    })));
    for (const b of bagian) if (b.status === "fulfilled") hasil.push(b.value);
  }
  if (!hasil.length) throw new Error("BMKG prakiraan kosong");
  return hasil;
}

const diKotak = ([lat, lon]: [number, number]) => lat >= KOTAK.latMin && lat <= KOTAK.latMaks && lon >= KOTAK.lonMin && lon <= KOTAK.lonMaks;

async function muatPeringatan() {
  const rss = bacaRssCap(await (await ambil("https://cuaca.bmkg.go.id/data/public/cap/feed/id/rss.xml")).text());
  const kini = Date.now();
  const calon = rss.filter((i) => /di (Jakarta|Jawa Barat|Banten)$/.test(i.judul) && kini - i.terbit < 12 * 60 * MENIT);
  const hasil: Peringatan[] = [];
  for (const c of calon) {
    if (!capTersimpan.has(c.tautan)) {
      try { capTersimpan.set(c.tautan, bacaCap(await (await ambil(c.tautan)).text(), c.tautan)); } catch { continue; }
    }
    const p = capTersimpan.get(c.tautan);
    if (!p || p.sampai <= kini) continue;
    const poligon = p.poligon.filter((g) => g.some(diKotak));
    if (poligon.length) hasil.push({ ...p, poligon });
  }
  if (capTersimpan.size > 300) capTersimpan.clear();
  return hasil.sort((a, b) => a.mulai - b.mulai);
}

async function muatPintu() {
  // HTML scraping Posko Banjir DSDA DKI dimatikan secara default demi kesiapan komersial;
  // aktifkan hanya bila sudah ada izin/API resmi lewat AKTIFKAN_POSKO_BANJIR=1 di .env.
  if (process.env.AKTIFKAN_POSKO_BANJIR !== "1") return [];
  const d = bacaPintuAir(await (await ambil("https://poskobanjir.dsdadki.web.id/")).text());
  if (!d.length) throw new Error("Posko Banjir: tabel kosong");
  return d;
}

export async function dataCuaca(): Promise<DataCuaca> {
  const pakaiPintu = process.env.AKTIFKAN_POSKO_BANJIR === "1";
  const [wilayah, peringatan, pintuAir] = await Promise.all([
    segar(sWilayah, 60 * MENIT, muatWilayah),
    segar(sPeringatan, 10 * MENIT, muatPeringatan),
    pakaiPintu ? segar(sPintu, 10 * MENIT, muatPintu) : Promise.resolve([]),
  ]);
  const kini = Date.now();
  return {
    // 24 jam ke depan cukup untuk tampilan; slot yang sudah lewat >3 jam dibuang
    wilayah: (wilayah ?? []).map((w) => ({ ...w, slot: w.slot.filter((s) => s.waktu > kini - 3 * 60 * MENIT && s.waktu < kini + 24 * 60 * MENIT) })),
    peringatan: (peringatan ?? []).filter((p) => p.sampai > kini),
    pintuAir: pintuAir ?? [],
    diambil: Math.max(sWilayah.waktu, sPeringatan.waktu, sPintu.waktu),
  };
}
