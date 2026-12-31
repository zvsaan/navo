// Alur "Tanya rute": AI membaca maksud → program mencari stasiun/tempat & menghitung rute → AI merangkum.
import "server-only";
import { z } from "zod";
import { panggil, tanyaJson, GalatAI, type PesanAI } from "./ai";
import { jalurRel, jaringan, jalurById, jalurBus, jenisBus, INFO_JENIS_BUS, stasiunById, stasiunYakin, cariStasiun, namaUnik, LABEL_JARINGAN } from "./jaringan";
import { pilihanRute, ruteLewat, modaRute, type PilihanRute, type Rute, type Titik } from "./rute";
import { LABEL_KELOMPOK, FREKUENSI } from "./jadwal";
import { cariTempat } from "./tempat";
import { hitungTarif, rupiah, ATURAN_TARIF } from "./tarif";
import { cekJamOperasi, JAM, rentangJam, waktuWib } from "./operasional";
import { dataCuaca } from "./cuaca-server";
import { cuacaRute, jamWib, teksCuaca } from "./cuaca";
import { namaPendek } from "./skema-tata";

const SkemaMaksud = z.object({
  maksud: z.enum(["rute", "info", "cuaca", "lain"]),
  asal: z.string().nullable(),
  tujuan: z.string().nullable(),
  naik: z.enum(["krl", "mrt", "lrt", "tj", "mikrotrans", "bodetabek"]).nullable().optional(),
  eksklusif: z.boolean().nullable().optional(),
});

export type JawabanAsisten = {
  teks: string;
  asal?: Titik & { label: string };
  tujuan?: Titik & { label: string };
  rute?: PilihanRute[];
};

// Fakta untuk mode "info": jam operasi & jarak antar-kereta dari src/data/layanan.json (bersumber), plus aturan tarif.
const jamFrek = (id: string) => {
  const j = JAM[id], f = FREKUENSI[id];
  return [
    j && `jam operasi ${rentangJam(id)}${j.catatan ? ` (${j.catatan})` : ""}`,
    f && `tiap ±${f.sibuk} mnt saat jam sibuk, ±${f.biasa} mnt di luar jam sibuk${f.perkiraan ? " (perkiraan)" : ""}`,
  ].filter(Boolean).join("; ");
};
// Ringkasan jaringan untuk konteks AI: kereta lengkap dengan stasiunnya; bus utama (14 BRT, Transjabodetabek, Bodetabek) disebut lengkap,
// sementara ratusan cabang BRT/Non-BRT/Mikrotrans/Royaltrans diringkas supaya prompt tetap ringan & cepat.
const busUtama = jaringan.jalur.filter((j) => jalurBus(j) && (/^tj-\d+$/.test(j.id) || j.transjabodetabek || jenisBus(j) === "bodetabek"));
const jmlMikro = jaringan.jalur.filter((j) => jenisBus(j) === "mikrotrans").length;
const jmlNonBrt = jaringan.jalur.filter((j) => jenisBus(j) === "nonbrt" && !j.transjabodetabek).length;
const jmlRoyal = jaringan.jalur.filter((j) => jenisBus(j) === "royaltrans").length;
const RINGKAS = [
  "JALUR KERETA (urutan stasiun | jam operasi | jarak antar-kereta):",
  ...jalurRel.map((j) => `${j.nama} (${LABEL_JARINGAN[j.jaringan]}): ${j.urutan.map((id) => stasiunById(id)!.nama).join(" – ")} | ${jamFrek(j.id)}`),
  "BUS UTAMA (14 Koridor BRT, Transjabodetabek & Bus Kota Bodetabek):",
  ...busUtama.map((j) => `${j.nama} | ${jamFrek(j.id)}`),
  `LAYANAN BUS TAMBAHAN (data GTFS resmi PT Transportasi Jakarta): +${jmlNonBrt} rute Non-BRT/Integrasi dalam kota, +${jmlMikro} trayek Mikrotrans (JAK-xx), +${jmlRoyal} rute Royaltrans premium — seluruhnya ikut dihitung otomatis saat pengguna menanyakan rute.`,
  "ATURAN TARIF (Pergub DKI 31/2026 berlaku 2 Jan 2027 — intramoda TJ Rp5.000/3 jam, Mikrotrans Rp2.000/3 jam, Transjabodetabek Rp10.000/3 jam, antarmoda Rp2.500+Rp250/km maks Rp10.000/3 jam, langganan bulanan Rp200rb intramoda / Rp400rb antarmoda, 21 golongan tetap gratis; tarif pagi Rp2.000 dihapus):",
  ...ATURAN_TARIF.map((t) => `${t.moda}: ${t.harga} (${t.rinci})`),
].join("\n");
const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const sekarang = () => { const w = waktuWib(new Date()); return `${HARI[w.hari]} pukul ${String(w.jam).padStart(2, "0")}.${String(w.menit).padStart(2, "0")} WIB`; };

/** Asal belum disebut: beri contoh waktu & tarif dari ujung jalur, supaya tetap ada jawaban. */
function contohDariUjung(t: Titik): string {
  if (t.jenis !== "stasiun") return "";
  const s = stasiunById(t.id), j = s && jalurById(s.jalur[0]);
  if (!s || !j) return "";
  const ujung = j.urutan[0] === s.id ? j.urutan[j.urutan.length - 1] : j.urutan[0];
  const [r] = pilihanRute({ jenis: "stasiun", id: ujung }, t);
  if (!r || !r.langkah.some((l) => l.jenis === "naik")) return "";
  return `\nContoh dari ${stasiunById(ujung)!.nama}: ±${r.menit} menit, perkiraan tarif ${rupiah(hitungTarif(r).total)}.`;
}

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
    const jb = jenisBus(j);
    const infoBus = jb ? ` [${INFO_JENIS_BUS[jb].singkat}]` : "";
    return `${i + 1}. Naik ${j.nama}${infoBus} dari ${l.dari} arah ${l.arah}, turun di ${l.ke} (${l.stasiun.length - 1} ${jalurBus(j) ? "halte" : "stasiun"}, ±${l.menit} menit)`;
  });
  if (!r.langkah.some((l) => l.jenis === "naik")) // tanpa kereta/bus: jangan sampai tertulis "tarif Rp0"
    return `${baris.join("\n")}\nTotal ±${r.menit} menit. Tidak naik kereta/bus; tarif ojek/angkot tidak dihitung (tanyakan/cek di aplikasi ojek).`;
  const t = hitungTarif(r);
  const tarif = t.rincian.map((x) => `${x.moda} ${x.rp === 0 ? "Rp0" : rupiah(x.rp)}${x.catatan ? ` (${x.catatan})` : ""}`).join(" + ");
  const jak = t.jaklingko
    ? ` Hemat jadi ${rupiah(t.jaklingko.total)} pakai Tarif Integrasi Antarmoda (gabungan ${t.jaklingko.moda.join(" + ")} ±${t.jaklingko.km} km = ${rupiah(t.jaklingko.batas)}, rumus Rp2.500+Rp250/km maks ${rupiah(t.jaklingko.maks)}/3 jam, hemat ${rupiah(t.jaklingko.hemat)}).`
    : " (perkiraan sesuai Pergub DKI 31/2026 & aturan operator).";
  const totalTeks = t.total === 0 ? "Rp0" : rupiah(t.total);
  const jam = cekJamOperasi(r).map((p) => p.pesan).join(" ");
  return `${jam ? `PERINGATAN JAM OPERASI: ${jam}\n` : ""}${baris.join("\n")}\nTotal ±${r.menit} menit termasuk menunggu, ${r.transit}x transit.\nPerkiraan tarif ${totalTeks}: ${tarif}.${jak}`;
}

/** Satu baris CUACA untuk fakta rute: peringatan/hujan di stasiun naik (sekarang) & turun (saat tiba). */
async function cuacaUntukRute(r: Rute): Promise<string> {
  const naik = r.langkah.filter((l) => l.jenis === "naik");
  if (!naik.length) return "";
  try {
    const data = await dataCuaca();
    const kini = Date.now();
    const a = stasiunById(naik[0].stasiun[0]), b = stasiunById(naik[naik.length - 1].stasiun[naik[naik.length - 1].stasiun.length - 1]);
    if (!a || !b) return "";
    const c = cuacaRute([{ ...a, nama: namaPendek(a.nama), waktu: kini, saat: "berangkat" }, { ...b, nama: namaPendek(b.nama), waktu: kini + r.menit * 60_000, saat: "tiba" }], data);
    if (!c) return "";
    return c.jenis === "peringatan"
      ? `\n\nCUACA: peringatan dini BMKG ${c.kejadian.toLowerCase()} di sekitar ${c.tempat} sampai ${jamWib(c.sampai)} WIB.`
      : `\n\nCUACA: prakiraan BMKG ${c.ket.toLowerCase()} di sekitar ${c.tempat} ${c.saatItu ? `saat ${c.saat}` : `sekitar ${jamWib(c.waktu)} WIB`}.`;
  } catch {
    return "";
  }
}

const JAKARTA_PUSAT = { lat: -6.1754, lon: 106.8272 };

async function jawabCuaca(tempat: string | null, lokasi: { lon: number; lat: number } | undefined, terakhir: PesanAI[]): Promise<JawabanAsisten> {
  let data;
  try { data = await dataCuaca(); } catch { data = null; }
  if (!data || (!data.wilayah.length && !data.pintuAir.length)) return { teks: "Data cuaca BMKG sedang tidak bisa diambil. Coba lagi sebentar, atau buka halaman Cuaca di Beranda." };
  const t = tempat ? await selesaikan(tempat) : null;
  const titik = t ? (t.jenis === "stasiun" ? stasiunById(t.id)! : t) : lokasi ?? JAKARTA_PUSAT;
  const nama = t?.label ?? (lokasi ? "lokasimu" : "Jakarta Pusat");
  const fakta = teksCuaca({ lat: titik.lat, lon: titik.lon }, nama, data, Date.now());
  try {
    const teks = await panggil(
      [
        "Kamu asisten transportasi Jabodetabek yang ramah. Pertanyaan ini tentang cuaca/banjir. Jawab dalam bahasa Indonesia santai, singkat (maks 4 kalimat).",
        `Sekarang ${sekarang()}.`,
        "Jawab HANYA dari FAKTA (sumber: BMKG dan Posko Banjir DSDA DKI) dan sebut sumbernya. Sebut jamnya. Kalau ada PERINGATAN DINI di tempat itu, sebut paling awal.",
        "Prakiraan hanya sampai jam terakhir di FAKTA; jangan mengarang di luar itu. Pintu air cukup disebut kalau ditanya banjir/pintu air atau ada yang Siaga.",
        !t && !lokasi ? "Tempat tidak disebut: jawab untuk Jakarta Pusat dan tawarkan tanya untuk stasiun/daerah lain." : "",
        `FAKTA:\n${fakta}`,
      ].filter(Boolean).join("\n"),
      terakhir,
      false,
    );
    return { teks: teks.trim() };
  } catch {
    return { teks: fakta };
  }
}

export async function tanyaAsisten(riwayat: PesanAI[], lokasi?: { lon: number; lat: number }): Promise<JawabanAsisten> {
  const terakhir = riwayat.slice(-8);
  const maksud = await tanyaJson(
    [
      "Kamu membaca pertanyaan orang tentang KRL, MRT, LRT, KA Bandara, TransJakarta (BRT/Non-BRT), Mikrotrans (JakLingko JAK-xx), dan Bus Kota Bodetabek (Bus Tayo Tangerang, BisKita Trans Depok, Trans Wibawa Mukti Bekasi, Trans Pakuan Bogor) di Jabodetabek.",
      'maksud: "rute" kalau ia ingin pergi dari satu tempat ke tempat lain; "info" kalau bertanya tentang jalur/stasiun/transportasi; "lain" kalau di luar itu.',
      'Pertanyaan tarif/ongkos/lama perjalanan ke suatu tempat ("tarif ke Rangkasbitung", "berapa lama ke Bogor") juga "rute" (asal null kalau tidak disebut). Pertanyaan jam operasi, jadwal, kereta pertama/terakhir, atau seberapa sering kereta datang = "info".',
      'maksud: "cuaca" kalau bertanya cuaca, hujan, panas, banjir, genangan, atau pintu air/tinggi air (mis. "hujan nggak di Bogor?", "Katulampa siaga?", "perlu bawa payung ke Depok?"). Untuk "cuaca", tulis tempat yang ditanya di "tujuan" (null kalau tidak disebut) dan asal null.',
      'Kalau pesan terakhir mengulang, mengoreksi, atau memprotes permintaan rute sebelumnya (mis. "masa ga ada Jurangmangu?", "maksudnya yang di Bekasi"), maksud tetap "rute"; ambil asal/tujuan dari percakapan dan pakai koreksinya.',
      "asal & tujuan: tulis nama stasiun/tempat/daerah seperti yang dimaksud (boleh lengkapi dari percakapan sebelumnya). Tambahkan nama kota/daerah kalau disebut. Jabarkan singkatan tempat yang umum (UT = Universitas Terbuka, UI = Universitas Indonesia, Tangsel = Tangerang Selatan, Jaksel = Jakarta Selatan, MKG = Mall Kelapa Gading). Untuk stasiun cukup namanya, tanpa kata \"Stasiun\"/\"KRL\".",
      'naik: "krl"|"mrt"|"lrt"|"tj"|"mikrotrans"|"bodetabek" kalau ia minta naik moda tertentu (TransJakarta/busway = "tj", Mikrotrans/angkot JakLingko/JAK = "mikrotrans", Bus Tayo/Trans Depok/BisKita Bekasi/Trans Pakuan Bogor = "bodetabek"), selain itu null.',
      'eksklusif: true kalau ia tegas minta HANYA/FULL/CUMA naik moda itu saja tanpa dicampur moda lain (mis. "full transjakarta", "cuma KRL", "naik MRT saja"), selain itu false.',
      'asal = null kalau ia bilang "dari sini", "lokasi saya", atau tidak menyebut asal.',
      'Jawab HANYA JSON: {"maksud": "rute"|"info"|"cuaca"|"lain", "asal": string|null, "tujuan": string|null, "naik": string|null, "eksklusif": boolean}',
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
    if (!asal) return { teks: `Mau berangkat dari mana ke ${tujuan.label}? Sebutkan stasiun/tempat asal, atau ketuk tombol lokasi di kiri bawah.${contohDariUjung(tujuan)}`, tujuan };

    let rute = pilihanRute(asal, tujuan);
    // minta moda tertentu: opsi lewat moda itu ditaruh paling atas, atau dibilang jujur kalau tidak ada
    let catatanMinta = "";
    if (maksud.naik) {
      const k = maksud.naik, nama = LABEL_KELOMPOK[k];
      const hanyaModa = Boolean(maksud.eksklusif);
      const cocok = (r: PilihanRute) => {
        const m = modaRute(r);
        return hanyaModa ? m.length > 0 && m.every((x) => x === k) : m.includes(k);
      };
      const ada = rute.find(cocok) ?? ruteLewat(asal, tujuan, k, hanyaModa) ?? (hanyaModa ? ruteLewat(asal, tujuan, k, false) : null);
      if (ada) rute = [ada, ...rute.filter((r) => r !== ada)].slice(0, 3);
      const murni = Boolean(ada && modaRute(ada).every((x) => x === k));
      catatanMinta = ada
        ? hanyaModa && !murni
          ? `Orang ini minta FULL ${nama}, tapi tidak ada rute murni ${nama} saja — jadi jelaskan opsi pertama di FAKTA yang paling banyak memakai ${nama} dan sampaikan jujur bahwa tetap perlu disambung moda lain.`
          : `Orang ini minta naik ${hanyaModa ? `full ${nama}` : nama}: jelaskan opsi pertama di FAKTA (memakai ${nama}). Kalau opsi lain di FAKTA jauh lebih cepat, sebut perbandingan waktunya dalam satu kalimat.`
        : `Orang ini minta naik ${nama}, tapi tidak ada rute masuk akal yang memakai ${nama}. Bilang itu terus terang, lalu tawarkan rute di FAKTA.`;
    }
    if (!rute.length) return { teks: "Maaf, aku tidak menemukan rute kereta untuk perjalanan itu.", asal, tujuan };

    const fakta = rute.slice(0, 2).map((r) => `[${r.label}]\n${teksRute(r)}`).join("\n\n") + await cuacaUntukRute(rute[0]);
    let teks: string;
    try {
      teks = await panggil(
        [
          "Kamu asisten rute kereta & TransJakarta Jabodetabek yang ramah. Jawab dalam bahasa Indonesia santai, singkat (maks 5 kalimat, boleh pakai daftar bernomor pendek).",
          "Gunakan HANYA rute di FAKTA. Jangan menambah stasiun, jalur, tarif, atau jadwal yang tidak ada di fakta.",
          "Sebut naik apa, turun di mana, pindah di mana, dan perkiraan tarif total dari FAKTA (bilang itu perkiraan sesuai tarif baru 2 Jan 2027; kalau FAKTA menyebut hemat Tarif Integrasi Antarmoda atau bebas pindah intramoda 3 jam, ikut sebutkan). Kalau ada PERINGATAN JAM OPERASI, sebut paling awal. Beri satu tips praktis singkat kalau relevan (mis. ikuti petunjuk transit atau tap kartu yang sama).",
          "Kalau FAKTA memuat CUACA, tutup jawaban dengan satu kalimat pendek tentang itu (menurut BMKG, mis. bawa payung). Jangan buka jawaban dengan cuaca.",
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

  if (maksud.maksud === "cuaca") return jawabCuaca(maksud.tujuan, lokasi, terakhir);

  if (maksud.maksud === "rute") return { teks: "Mau ke mana? Sebutkan tujuanmu, misalnya “dari Lebak Bulus ke Summarecon Mall Kelapa Gading”." };

  try {
    const teks = await panggil(
      [
        "Kamu asisten KRL, MRT, LRT, dan TransJakarta Jabodetabek yang ramah. Jawab dalam bahasa Indonesia santai dan singkat (maks 6 kalimat).",
        `Sekarang ${sekarang()}.`,
        "Jawab dari DATA berikut: urutan stasiun, jam operasi, jarak antar-kereta, dan aturan tarif ada di sana. Jangan bilang tidak tahu kalau jawabannya ada di DATA. Kalau angka di DATA ditandai perkiraan/belum terkonfirmasi, sebut begitu.",
        "Jadwal keberangkatan per menit di tiap stasiun TIDAK ada di DATA: untuk pertanyaan jadwal, sebut jam operasi (kereta pertama/terakhir) dan jarak antar-kereta, lalu sarankan cek aplikasi resmi operator untuk jam persis.",
        "Kalau ditanya tarif tanpa asal, jelaskan aturan tarifnya lalu minta asal supaya dihitung pasti.",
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
