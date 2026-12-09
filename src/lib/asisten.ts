// Alur "Tanya rute": AI membaca maksud → program mencari stasiun/tempat & menghitung rute → AI merangkum.
import "server-only";
import { z } from "zod";
import { panggil, tanyaJson, GalatAI, type PesanAI } from "./ai";
import { jalurRel, jaringan, jalurById, jalurBus, stasiunById, stasiunYakin, cariStasiun, namaUnik, LABEL_JARINGAN } from "./jaringan";
import { pilihanRute, type PilihanRute, type Rute, type Titik } from "./rute";
import { cariTempat } from "./tempat";
import { hitungTarif, rupiah } from "./tarif";
import { cekJamOperasi } from "./operasional";

const SkemaMaksud = z.object({
  maksud: z.enum(["rute", "info", "lain"]),
  asal: z.string().nullable(),
  tujuan: z.string().nullable(),
});

export type JawabanAsisten = {
  teks: string;
  asal?: Titik & { label: string };
  tujuan?: Titik & { label: string };
  rute?: PilihanRute[];
};

// Ringkasan jaringan untuk konteks AI: kereta lengkap dengan stasiunnya; TransJakarta cukup nama rutenya (halte terlalu banyak).
const RINGKAS = [
  ...jalurRel.map((j) => `${j.nama} (${LABEL_JARINGAN[j.jaringan]}): ${j.urutan.map((id) => stasiunById(id)!.nama).join(" – ")}`),
  `TransJakarta: ${jaringan.jalur.filter(jalurBus).map((j) => j.nama).join("; ")}`,
].join("\n");

async function selesaikan(teks: string): Promise<(Titik & { label: string }) | null> {
  const yakin = stasiunYakin(teks);
  if (yakin) return { jenis: "stasiun", id: yakin.id, label: namaUnik(yakin) };
  try {
    const [t] = await cariTempat(teks, 1);
    if (t) return { jenis: "tempat", nama: t.nama, lon: t.lon, lat: t.lat, label: t.nama };
  } catch { /* geocoder bermasalah: coba tebakan stasiun */ }
  const [s] = cariStasiun(teks, 1);
  return s ? { jenis: "stasiun", id: s.id, label: namaUnik(s) } : null;
}

/** Ringkasan rute dalam teks biasa (dipakai sebagai fakta untuk AI, sekaligus cadangan kalau AI gagal). */
export function teksRute(r: Rute): string {
  const baris = r.langkah.map((l, i) => {
    if (l.jenis === "jalan" && l.ojek) return `${i + 1}. Naik ojek/angkot ${l.dari} → ${l.ke} ±${l.menit} menit (perkiraan, ±${((l.meter ?? 0) / 1000).toFixed(1)} km garis lurus; tarif ojek tidak dihitung)`;
    if (l.jenis === "jalan") return `${i + 1}. Jalan kaki ${l.dari} → ${l.ke} ±${l.menit} menit${l.catatan && !l.catatan.startsWith("Jalan kaki ke") ? ` (${l.catatan})` : ""}`;
    const j = jalurById(l.jalur)!;
    return `${i + 1}. Naik ${j.nama} dari ${l.dari} arah ${l.arah}, turun di ${l.ke} (${l.stasiun.length - 1} ${jalurBus(j) ? "halte" : "stasiun"}, ±${l.menit} menit)`;
  });
  const t = hitungTarif(r);
  const tarif = t.rincian.map((x) => `${x.moda} ${rupiah(x.rp)}${x.catatan ? ` (${x.catatan})` : ""}`).join(" + ");
  const jam = cekJamOperasi(r).map((p) => p.pesan).join(" ");
  return `${jam ? `PERINGATAN JAM OPERASI: ${jam}\n` : ""}${baris.join("\n")}\nTotal ±${r.menit} menit termasuk menunggu kereta, ${r.transit}x ganti kereta.\nPerkiraan tarif ${rupiah(t.total)}: ${tarif} (perkiraan, tiap moda bayar terpisah).`;
}

export async function tanyaAsisten(riwayat: PesanAI[], lokasi?: { lon: number; lat: number }): Promise<JawabanAsisten> {
  const terakhir = riwayat.slice(-8);
  const maksud = await tanyaJson(
    [
      "Kamu membaca pertanyaan orang tentang KRL, MRT, LRT, KA Bandara, dan bus TransJakarta di Jabodetabek.",
      'maksud: "rute" kalau ia ingin pergi dari satu tempat ke tempat lain; "info" kalau bertanya tentang jalur/stasiun/transportasi; "lain" kalau di luar itu.',
      "asal & tujuan: tulis nama stasiun/tempat/daerah PERSIS seperti yang dimaksud (boleh lengkapi dari percakapan sebelumnya). Tambahkan nama kota/daerah kalau disebut.",
      'asal = null kalau ia bilang "dari sini", "lokasi saya", atau tidak menyebut asal.',
      'Jawab HANYA JSON: {"maksud": "rute"|"info"|"lain", "asal": string|null, "tujuan": string|null}',
    ].join("\n"),
    terakhir,
    SkemaMaksud,
  );

  if (maksud.maksud === "rute" && maksud.tujuan) {
    const tujuan = await selesaikan(maksud.tujuan);
    let asal: (Titik & { label: string }) | null = null;
    if (maksud.asal) asal = await selesaikan(maksud.asal);
    else if (lokasi) asal = { jenis: "tempat", nama: "Lokasimu", lon: lokasi.lon, lat: lokasi.lat, label: "Lokasimu" };

    if (!tujuan) return { teks: `Aku belum menemukan "${maksud.tujuan}". Coba tulis nama stasiun atau tempat yang lebih lengkap, ya.` };
    if (!asal) return { teks: `Mau berangkat dari mana ke ${tujuan.label}? Sebutkan stasiun/tempat asal, atau nyalakan lokasi.`, tujuan };

    const rute = pilihanRute(asal, tujuan);
    if (!rute.length) return { teks: "Maaf, aku tidak menemukan rute kereta untuk perjalanan itu.", asal, tujuan };

    const fakta = rute.slice(0, 2).map((r) => `[${r.label}]\n${teksRute(r)}`).join("\n\n");
    let teks: string;
    try {
      teks = await panggil(
        [
          "Kamu asisten rute kereta & TransJakarta Jabodetabek yang ramah. Jawab dalam bahasa Indonesia santai, singkat (maks 5 kalimat, boleh pakai daftar bernomor pendek).",
          "Gunakan HANYA rute di FAKTA. Jangan menambah stasiun, jalur, tarif, atau jadwal yang tidak ada di fakta.",
          "Sebut naik apa, turun di mana, pindah di mana, dan perkiraan tarif total dari FAKTA (bilang itu perkiraan). Kalau ada PERINGATAN JAM OPERASI, sebut paling awal. Beri satu tips praktis singkat kalau relevan (mis. ikuti petunjuk transit).",
          `Asal: ${asal.label}${asal.jenis === "tempat" ? " (tempat)" : ""}. Tujuan: ${tujuan.label}${tujuan.jenis === "tempat" ? " (tempat)" : ""}.`,
          `FAKTA:\n${fakta}`,
        ].join("\n"),
        terakhir,
        false,
      );
    } catch {
      teks = teksRute(rute[0]);
    }
    return { teks: teks.trim(), asal, tujuan, rute };
  }

  if (maksud.maksud === "rute") return { teks: "Mau ke mana? Sebutkan tujuanmu, misalnya “dari Lebak Bulus ke Summarecon Mall Kelapa Gading”." };

  try {
    const teks = await panggil(
      [
        "Kamu asisten transportasi rel Jabodetabek yang ramah. Jawab dalam bahasa Indonesia santai dan singkat (maks 6 kalimat).",
        "Untuk urutan stasiun & jalur, gunakan HANYA DATA berikut. Kalau tidak tahu (tarif, jadwal persis), bilang terus terang.",
        maksud.maksud === "lain" ? "Kalau pertanyaannya di luar transportasi, arahkan dengan sopan ke pertanyaan rute." : "",
        `DATA:\n${RINGKAS}`,
      ].filter(Boolean).join("\n"),
      terakhir,
      false,
    );
    return { teks: teks.trim() };
  } catch (e) {
    if (e instanceof GalatAI) throw e;
    throw new GalatAI("AI sedang bermasalah. Coba lagi sebentar lagi.");
  }
}
