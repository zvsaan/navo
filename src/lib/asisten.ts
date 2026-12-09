// Alur "Tanya rute": AI membaca maksud → program mencari stasiun/tempat & menghitung rute → AI merangkum.
import "server-only";
import { z } from "zod";
import { panggil, tanyaJson, GalatAI, type PesanAI } from "./ai";
import { jalurRel, jaringan, jalurById, jalurBus, stasiunById, stasiunYakin, cariStasiun, namaUnik, LABEL_JARINGAN } from "./jaringan";
import { pilihanRute, ruteLewat, modaRute, type PilihanRute, type Rute, type Titik } from "./rute";
import { LABEL_KELOMPOK } from "./jadwal";
import { cariTempat } from "./tempat";
import { hitungTarif, rupiah } from "./tarif";
import { cekJamOperasi } from "./operasional";

const SkemaMaksud = z.object({
  maksud: z.enum(["rute", "info", "lain"]),
  asal: z.string().nullable(),
  tujuan: z.string().nullable(),
  naik: z.enum(["krl", "mrt", "lrt", "tj"]).nullable().optional(),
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
  if (!r.langkah.some((l) => l.jenis === "naik")) // tanpa kereta/bus: jangan sampai tertulis "tarif Rp0"
    return `${baris.join("\n")}\nTotal ±${r.menit} menit. Tidak naik kereta/bus; tarif ojek/angkot tidak dihitung (tanyakan/cek di aplikasi ojek).`;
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
      'Kalau pesan terakhir mengulang, mengoreksi, atau memprotes permintaan rute sebelumnya (mis. "masa ga ada Jurangmangu?", "maksudnya yang di Bekasi"), maksud tetap "rute"; ambil asal/tujuan dari percakapan dan pakai koreksinya.',
      "asal & tujuan: tulis nama stasiun/tempat/daerah seperti yang dimaksud (boleh lengkapi dari percakapan sebelumnya). Tambahkan nama kota/daerah kalau disebut. Jabarkan singkatan tempat yang umum (UT = Universitas Terbuka, UI = Universitas Indonesia, Tangsel = Tangerang Selatan, Jaksel = Jakarta Selatan, MKG = Mall Kelapa Gading). Untuk stasiun cukup namanya, tanpa kata \"Stasiun\"/\"KRL\".",
      'naik: "krl"|"mrt"|"lrt"|"tj" kalau ia minta naik moda tertentu (TransJakarta/busway = "tj"), selain itu null.',
      'asal = null kalau ia bilang "dari sini", "lokasi saya", atau tidak menyebut asal.',
      'Jawab HANYA JSON: {"maksud": "rute"|"info"|"lain", "asal": string|null, "tujuan": string|null, "naik": string|null}',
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

    let rute = pilihanRute(asal, tujuan);
    // minta moda tertentu: opsi lewat moda itu ditaruh paling atas, atau dibilang jujur kalau tidak ada
    let catatanMinta = "";
    if (maksud.naik) {
      const k = maksud.naik, nama = LABEL_KELOMPOK[k];
      const ada = rute.find((r) => modaRute(r).includes(k)) ?? ruteLewat(asal, tujuan, k);
      if (ada) rute = [ada, ...rute.filter((r) => r !== ada)].slice(0, 3);
      catatanMinta = ada
        ? `Orang ini minta naik ${nama}: jelaskan opsi pertama di FAKTA (memakai ${nama}). Kalau opsi lain di FAKTA jauh lebih cepat, sebut perbandingan waktunya dalam satu kalimat.`
        : `Orang ini minta naik ${nama}, tapi tidak ada rute masuk akal yang memakai ${nama}. Bilang itu terus terang, lalu tawarkan rute di FAKTA.`;
    }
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
          catatanMinta,
          `FAKTA:\n${fakta}`,
        ].filter(Boolean).join("\n"),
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
        "Jangan menyusun rute perjalanan sendiri. Kalau ia ingin tahu cara ke suatu tempat, minta ia menyebut asal dan tujuan (mis. \"dari UT Pondok Cabe ke Stasiun Jurangmangu\") supaya rute dihitung program.",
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
