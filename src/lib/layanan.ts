// Memuat & memvalidasi src/data/layanan.json (jam operasi, frekuensi, perubahan GAPEKA, tarif).
// Kalau file JSON diedit dan ada yang salah (format jam, kunci sumber tidak dikenal, dll.),
// aplikasi gagal dimuat dengan pesan yang jelas, bukan diam-diam menampilkan angka keliru.
import { z } from "zod";
import dataLayanan from "@/data/layanan.json";
import dataSumber from "@/data/sumber.json";

export type IdSumber = keyof typeof dataSumber.sumber;

const idSumber = z.enum(Object.keys(dataSumber.sumber) as [IdSumber, ...IdSumber[]]);
const daftarSumber = z.array(idSumber);
const jam = z.string().regex(/^([01]\d|2[0-4]):[0-5]\d$/, "format jam harus HH:MM");
const rentang = z.tuple([jam, jam]);
const rupiah = z.number().int().nonnegative();
const naikTurun = z.object({ lama: z.number().int(), baru: z.number().int() });

export const skemaLayanan = z.object({
  diperiksa: z.string(),
  gapeka: z.object({ nama: z.string(), berlaku: z.string() }),
  perjalananKrl: z.object({ kerja: naikTurun, libur: naikTurun, sumber: daftarSumber }),
  jamSibuk: z.record(z.string(), z.array(rentang)),
  jalur: z.record(z.string(), z.object({
    relasi: z.string(),
    jam: z.object({ mulai: jam, selesai: jam, catatan: z.string(), sumber: daftarSumber }),
    frekuensi: z.object({
      sibuk: z.number().positive(),
      biasa: z.number().positive(),
      perkiraan: z.boolean(),
      jamSibuk: z.string(),
      catatan: z.string().optional(),
      sumber: daftarSumber,
    }),
  })),
  bandaraTerbatas: z.record(z.string(), rentang),
  perubahan: z.array(z.object({ jalur: z.string(), angka: z.string(), judul: z.string(), teks: z.string(), sumber: daftarSumber })),
  tarif: z.object({
    krl: z.object({ dasar: rupiah, kmDasar: z.number().positive(), tambah: rupiah, tiapKm: z.number().positive() }),
    mrt: z.object({ dasar: rupiah, perStasiun: rupiah, maks: rupiah }),
    lrtJakarta: z.object({ flat: rupiah }),
    transjakarta: z.object({
      flat: rupiah,
      mikrotrans: rupiah,
      transjabodetabek: rupiah,
      royaltrans: rupiah,
      jamIntegrasi: z.number().positive(),
    }),
    jaklingko: z.object({
      dasar: rupiah,
      perKm: rupiah,
      maks: rupiah,
      jam: z.number().positive(),
      langgananIntramoda: rupiah,
      langgananAntarmoda: rupiah,
    }),
    bodetabek: z.object({ tayo: rupiah, depok: rupiah, bekasi: rupiah, bogor: rupiah }),
    lrtJabodebek: z.object({ dasar: rupiah, perKm: rupiah, maksSibuk: rupiah, maksBiasa: rupiah }),
    kaBandara: z.object({
      normal: rupiah,
      khusus: z.array(z.object({ stasiun: z.array(z.string()), rp: rupiah, catatan: z.string().optional() })),
    }),
    ringkasan: z.array(z.object({ moda: z.string(), harga: z.string(), rinci: z.string() })),
  }),
}).superRefine((d, ctx) => {
  for (const [id, j] of Object.entries(d.jalur)) {
    if (!d.jamSibuk[j.frekuensi.jamSibuk]) ctx.addIssue({ code: "custom", path: ["jalur", id, "frekuensi", "jamSibuk"], message: `pola jam sibuk "${j.frekuensi.jamSibuk}" tidak ada di jamSibuk` });
  }
});

export const LAYANAN = skemaLayanan.parse(dataLayanan);

/** "05:30" → 330 (menit sejak 00.00). */
export const keMenit = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
