// Cuaca & banjir: pengurai data BMKG (prakiraan & peringatan dini CAP) dan Posko Banjir DSDA DKI,
// plus pembantu murni yang dipakai server dan klien. Semua waktu disimpan sebagai epoch ms.
import { jarak, stasiunRel } from "./jaringan";
import { namaPendek } from "./skema-tata";

export type Titik = { lat: number; lon: number };
/** Satu slot prakiraan BMKG (per 3 jam). hujan = curah hujan mm, lembap = %. */
export type Slot = { waktu: number; suhu: number; ket: string; hujan: number; lembap: number };
export type Wilayah = { id: string; nama: string; kota: string; lat: number; lon: number; slot: Slot[] };
export type Peringatan = {
  id: string; judul: string; kejadian: string; mulai: number; sampai: number;
  wilayah: string[]; poligon: [number, number][][]; tautan: string;
};
/** status: 0 normal, 3 Siaga 3 (waspada), 2 Siaga 2, 1 Siaga 1 (paling tinggi), mengikuti istilah DSDA. */
export type PintuAir = {
  nama: string; sungai: string; tinggi: number; siaga: [number, number, number];
  status: 0 | 1 | 2 | 3; arah: "naik" | "turun" | null; waktu: number; lat: number; lon: number;
};
export type DataCuaca = { wilayah: Wilayah[]; peringatan: Peringatan[]; pintuAir: PintuAir[]; diambil: number };

const entitas: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", "#39": "'" };
const urai = (s: string) => s.replace(/&(amp|lt|gt|quot|apos|#39);/g, (_, k: string) => entitas[k]);
const tag = (x: string, nama: string) => urai(x.match(new RegExp(`<${nama}>([\\s\\S]*?)</${nama}>`))?.[1]?.trim() ?? "");
const wibKe = (lokal: string) => Date.parse(`${lokal.replace(" ", "T")}+07:00`);

/** "BOJONG GEDE" → "Bojong Gede" */
const judulKata = (s: string) => s.toLowerCase().replace(/(^|[\s(-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase());

function namaKota(kotkab: string) {
  if (kotkab.startsWith("Kota Adm. ")) return kotkab.slice(10);
  return kotkab.startsWith("Kota ") ? kotkab : `Kab. ${kotkab}`;
}

type JsonBmkg = {
  lokasi: { adm4: string; kecamatan: string; kotkab: string; lat: number; lon: number };
  data: { cuaca: { local_datetime: string; t: number; weather_desc: string; tp: number; hu: number }[][] }[];
};

export function bacaBmkg(j: JsonBmkg): Wilayah {
  const l = j.lokasi;
  const slot = j.data[0].cuaca.flat()
    .map((c) => ({ waktu: wibKe(c.local_datetime), suhu: c.t, ket: c.weather_desc, hujan: c.tp, lembap: c.hu }))
    .sort((a, b) => a.waktu - b.waktu);
  return { id: l.adm4, nama: l.kecamatan, kota: namaKota(l.kotkab), lat: +l.lat, lon: +l.lon, slot };
}

export function bacaRssCap(xml: string) {
  return xml.split("<item>").slice(1).map((i) => ({
    judul: tag(i, "title"), tautan: tag(i, "link"), terbit: Date.parse(tag(i, "pubDate")),
  }));
}

export function bacaCap(xml: string, tautan: string): Peringatan | null {
  const info = xml.match(/<info>([\s\S]*?)<\/info>/)?.[1];
  if (!info) return null;
  const desk = tag(info, "description");
  const daftar = desk.match(/khususnya di ([^.]+)\./)?.[1] ?? "";
  const poligon = [...info.matchAll(/<polygon>([^<]+)<\/polygon>/g)].map((m) =>
    m[1].trim().split(/\s+/).map((p) => p.split(",").map(Number) as [number, number]));
  return {
    id: tag(xml, "identifier"), judul: tag(info, "headline"), kejadian: tag(info, "event"),
    mulai: Date.parse(tag(info, "effective")), sampai: Date.parse(tag(info, "expires")),
    wilayah: [...new Set(daftar.split(",").map((s) => judulKata(s.trim())).filter(Boolean))],
    poligon, tautan,
  };
}

/** Uji titik dalam poligon (ray casting). Poligon berisi [lat, lon]. */
export function dalamPoligon(t: Titik, poli: [number, number][]) {
  let dalam = false;
  for (let i = 0, j = poli.length - 1; i < poli.length; j = i++) {
    const [ai, oi] = poli[i], [aj, oj] = poli[j];
    if ((ai > t.lat) !== (aj > t.lat) && t.lon < ((oj - oi) * (t.lat - ai)) / (aj - ai) + oi) dalam = !dalam;
  }
  return dalam;
}

/** Peringatan yang sedang/akan berlaku (belum lewat) dan mencakup titik ini. */
export function peringatanDi(t: Titik, daftar: Peringatan[], kini: number): Peringatan | null {
  return daftar.find((p) => p.sampai > kini && p.poligon.some((g) => dalamPoligon(t, g))) ?? null;
}

/** Baris tabel Posko Banjir DSDA. Tinggi di tabel dalam cm; angka di ShowPopup dalam mm. */
export function bacaPintuAir(html: string): PintuAir[] {
  const hasil: PintuAir[] = [];
  for (const baris of urai(html).split(/<tr[\s>]/).slice(1)) {
    const pop = baris.match(/ShowPopup\('([^']*)','(-?\d+)','(-?\d+)','(-?\d+)','(-?\d+)','([^']*)'/);
    if (!pop) continue;
    const sel = [...baris.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1]);
    const teks = sel.map((s) => s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
    const [lat, lon] = pop[6].split(",").map(Number);
    const status = pop[6].match(/Status : Siaga (\d)/)?.[1];
    const [d, b, y] = (teks[5] ?? "").split("/");
    const tinggi = Number(teks[3]);
    if (!Number.isFinite(tinggi) || !y) continue;
    hasil.push({
      nama: pop[1].replace(/\s\d+(?=\s*(\(|$))/, "").trim(),
      sungai: teks[2],
      tinggi,
      siaga: [+pop[3] / 10, +pop[4] / 10, +pop[5] / 10],
      status: (status ? +status : 0) as PintuAir["status"],
      arah: /up\.png/.test(sel[4] ?? "") ? "naik" : /down\.png/.test(sel[4] ?? "") ? "turun" : null,
      waktu: wibKe(`${y}-${b}-${d} ${teks[6]}:00`),
      lat, lon,
    });
  }
  return hasil;
}

export type JenisCuaca = "cerah" | "berawan" | "hujan" | "lebat" | "petir" | "kabut";

export function jenisCuaca(ket: string): JenisCuaca {
  const k = ket.toLowerCase();
  if (k.includes("petir")) return "petir";
  if (k.includes("hujan")) return k.includes("lebat") ? "lebat" : "hujan";
  if (/kabut|kabur|asap/.test(k)) return "kabut";
  return k === "cerah" ? "cerah" : "berawan";
}

const JAM = 3_600_000;
const hujan = (s: Slot) => ["hujan", "lebat", "petir"].includes(jenisCuaca(s.ket));

/** Slot yang sedang berjalan: slot terdekat dari sekarang, maksimal selisih 1,5 jam. */
export function slotKini(w: Wilayah, kini: number): Slot | null {
  let terbaik: Slot | null = null;
  for (const s of w.slot) if (Math.abs(s.waktu - kini) <= 1.5 * JAM && (!terbaik || Math.abs(s.waktu - kini) < Math.abs(terbaik.waktu - kini))) terbaik = s;
  return terbaik;
}

/** Slot hujan pertama dari slot yang sedang berjalan sampai `jam` jam ke depan. */
export function hujanBerikut(w: Wilayah, kini: number, jam: number): Slot | null {
  return w.slot.find((s) => s.waktu > kini - 1.5 * JAM && s.waktu <= kini + jam * JAM && hujan(s)) ?? null;
}

export function wilayahTerdekat(t: Titik, daftar: Wilayah[]): Wilayah | null {
  let terbaik: Wilayah | null = null, m = Infinity;
  for (const w of daftar) { const d = jarak(t, w); if (d < m) { m = d; terbaik = w; } }
  return terbaik;
}

export type CuacaRute =
  | { jenis: "peringatan"; tempat: string; judul: string; kejadian: string; sampai: number }
  | { jenis: "hujan"; tempat: string; ket: string; waktu: number; /** slot hujan mencakup jam titik itu */ saatItu: boolean; saat?: string };

/** Info cuaca untuk satu perjalanan: titik = stasiun naik (jam berangkat) & stasiun turun (jam tiba).
 *  Peringatan dini BMKG yang berlaku (atau mulai ≤1 jam lagi) didahulukan; kalau tidak ada,
 *  prakiraan hujan 2 jam ke depan dari wilayah BMKG terdekat (maks. 15 km). */
export function cuacaRute(titik: (Titik & { nama: string; waktu: number; saat?: string })[], data: Pick<DataCuaca, "wilayah" | "peringatan">): CuacaRute | null {
  for (const t of titik) {
    const p = data.peringatan.find((x) => x.mulai - JAM <= t.waktu && t.waktu < x.sampai && x.poligon.some((g) => dalamPoligon(t, g)));
    if (p) return { jenis: "peringatan", tempat: t.nama, judul: p.judul, kejadian: p.kejadian, sampai: p.sampai };
  }
  for (const t of titik) {
    const w = wilayahTerdekat(t, data.wilayah);
    const s = w && jarak(t, w) <= 15_000 ? hujanBerikut(w, t.waktu, 2) : null;
    if (s) return { jenis: "hujan", tempat: t.nama, ket: s.ket, waktu: s.waktu, saatItu: Math.abs(s.waktu - t.waktu) <= 1.5 * JAM, saat: t.saat };
  }
  return null;
}

export function urutTerdekat<T extends Titik>(t: Titik, daftar: T[]): T[] {
  return daftar.map((w) => ({ w, d: jarak(t, w) })).sort((a, b) => a.d - b.d).map((x) => x.w);
}

export type CuacaTitik = { wilayah: Wilayah | null; kini: Slot | null; hujan: Slot | null; peringatan: Peringatan | null };

/** Cuaca untuk satu titik (mis. stasiun): wilayah BMKG terdekat (maks. 15 km), slot sekarang,
 *  hujan pertama 6 jam ke depan, dan peringatan dini yang berlaku / mulai ≤1 jam lagi di titik itu. */
export function cuacaDi(t: Titik, data: Pick<DataCuaca, "wilayah" | "peringatan">, kini: number): CuacaTitik | null {
  const terdekat = wilayahTerdekat(t, data.wilayah);
  const wilayah = terdekat && jarak(t, terdekat) <= 15_000 ? terdekat : null;
  const peringatan = data.peringatan.find((p) => p.mulai - JAM <= kini && kini < p.sampai && p.poligon.some((g) => dalamPoligon(t, g))) ?? null;
  if (!wilayah && !peringatan) return null;
  return { wilayah, kini: wilayah && slotKini(wilayah, kini), hujan: wilayah && hujanBerikut(wilayah, kini, 6), peringatan };
}

// ---------- pembantu tampilan & teks (dipakai UI dan asisten) ----------

const dua = (n: number) => String(n).padStart(2, "0");
/** epoch ms → "16.00" (WIB) */
export function jamWib(ms: number) {
  const w = new Date(ms + 7 * JAM);
  return `${dua(w.getUTCHours())}.${dua(w.getUTCMinutes())}`;
}

export const LABEL_SIAGA = ["Normal", "Siaga 1", "Siaga 2", "Siaga 3"] as const;

/** Pintu air utama Ciliwung (hulu → hilir), yang paling sering dipantau warga. */
const UTAMA = ["Katulampa", "Depok", "Manggarai"];
export const pintuUtama = (d: PintuAir[]) => UTAMA.map((n) => d.find((p) => p.nama.includes(n))).filter((p): p is PintuAir => !!p);

/** Id stasiun KRL/MRT/LRT di dalam poligon peringatan (disimpan per peringatan; poligonnya tidak berubah). */
const terdampak = new Map<string, string[]>();
export function stasiunIdTerdampak(p: Peringatan) {
  let id = terdampak.get(p.id);
  if (!id) {
    id = stasiunRel.filter((s) => p.poligon.some((g) => dalamPoligon(s, g))).map((s) => s.id);
    terdampak.set(p.id, id);
  }
  return id;
}
/** Nama pendek stasiun di area peringatan, tanpa kembar (stasiun KRL & MRT bernama sama dihitung satu). */
export function stasiunTerdampak(p: Peringatan) {
  return [...new Set(stasiunIdTerdampak(p).map((id) => namaPendek(stasiunRel.find((s) => s.id === id)!.nama)))];
}
/** "Hujan Lebat disertai Petir di Banten" → "Banten" */
export const daerahPeringatan = (p: Peringatan) => p.judul.match(/ di (.+)$/)?.[1] ?? "";

/** Fakta cuaca & banjir dalam teks biasa untuk asisten Tanya (juga cadangan kalau AI gagal). */
export function teksCuaca(t: Titik, nama: string, data: DataCuaca, kini: number): string {
  const c = cuacaDi(t, data, kini);
  const baris: string[] = [];
  if (c?.peringatan) baris.push(`PERINGATAN DINI BMKG di ${nama}: ${c.peringatan.kejadian}, sampai ${jamWib(c.peringatan.sampai)} WIB.`);
  if (c?.wilayah) {
    const slot = c.wilayah.slot.filter((s) => s.waktu > kini - 1.5 * JAM).slice(0, 6);
    baris.push(`Prakiraan BMKG per 3 jam untuk wilayah ${c.wilayah.nama} (terdekat dari ${nama}): ${slot.map((s) => `${jamWib(s.waktu)} ${s.ket} ${s.suhu}°C`).join("; ")}.`);
  } else {
    baris.push(`Tidak ada wilayah prakiraan BMKG dalam 15 km dari ${nama}.`);
  }
  const lain = data.peringatan.filter((p) => p.sampai > kini && p !== c?.peringatan && stasiunTerdampak(p).length);
  if (lain.length) baris.push(`Peringatan dini lain: ${lain.map((p) => `${p.kejadian} dekat stasiun ${stasiunTerdampak(p).slice(0, 6).join(", ")} sampai ${jamWib(p.sampai)} WIB`).join("; ")}.`);
  const pintu = [...pintuUtama(data.pintuAir), ...data.pintuAir.filter((p) => p.status > 0 && !pintuUtama(data.pintuAir).includes(p))];
  if (pintu.length) baris.push(`Tinggi muka air (Posko Banjir DSDA DKI): ${pintu.map((p) => `${p.nama} ${p.tinggi} cm (${LABEL_SIAGA[p.status]}, ${jamWib(p.waktu)})`).join("; ")}. Siaga 3 = waspada, Siaga 1 = tertinggi.`);
  return baris.join("\n");
}

// ---------- peta ----------

type Fitur<G, P> = { type: "Feature"; properties: P; geometry: G };
const koleksi = <T,>(features: T[]) => ({ type: "FeatureCollection" as const, features });

/** GeoJSON untuk lapisan cuaca di peta asli: area peringatan, titik pintu air, label cuaca per wilayah. */
export function geojsonCuaca(data: DataCuaca, kini: number) {
  const area = data.peringatan.filter((p) => p.sampai > kini).flatMap((p) => p.poligon.map((g): Fitur<{ type: "Polygon"; coordinates: [number, number][][] }, { id: string }> => {
    const cincin = g.map(([lat, lon]) => [lon, lat] as [number, number]);
    const [a, z] = [cincin[0], cincin[cincin.length - 1]];
    if (a[0] !== z[0] || a[1] !== z[1]) cincin.push(a);
    return { type: "Feature", properties: { id: p.id }, geometry: { type: "Polygon", coordinates: [cincin] } };
  }));
  const pintu = data.pintuAir.map((p): Fitur<{ type: "Point"; coordinates: [number, number] }, { nama: string; tinggi: number; status: number }> =>
    ({ type: "Feature", properties: { nama: p.nama, tinggi: p.tinggi, status: p.status }, geometry: { type: "Point", coordinates: [p.lon, p.lat] } }));
  const wilayah = data.wilayah.flatMap((w): Fitur<{ type: "Point"; coordinates: [number, number] }, { teks: string; hujan: number }>[] => {
    const s = slotKini(w, kini);
    return s ? [{ type: "Feature", properties: { teks: `${s.suhu}° ${s.ket}`, hujan: hujan(s) ? 1 : 0 }, geometry: { type: "Point", coordinates: [w.lon, w.lat] } }] : [];
  });
  return { area: koleksi(area), pintu: koleksi(pintu), wilayah: koleksi(wilayah) };
}
