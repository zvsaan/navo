// Panduan peron, lantai & akses pindah moda di 8 simpul transit terbesar Jabodetabek.
// Ditampilkan di detail stasiun dan langsung di langkah transit pada timeline rute.

export type BarisPeron = {
  jalur?: string[];
  label: string;
  lokasi: string;
  catatan?: string;
};

export type TipPindah = {
  /** Cocok bila asal atau tujuan transfer mencakup jalur/stasiun ini. */
  dari?: string[];
  ke?: string[];
  teks: string;
};

export type PanduanHub = {
  id: string;
  judul: string;
  ringkas: string;
  stasiun: string[];
  peron: BarisPeron[];
  pindah: TipPindah[];
  tips: string;
};

export const PANDUAN_HUB: PanduanHub[] = [
  {
    id: "manggarai",
    judul: "Panduan Stasiun Manggarai",
    ringkas: "Stasiun transit utama 2 tingkat: KRL Bogor di lantai 2 (layang), KRL Cikarang & KA Bandara di lantai dasar.",
    stasiun: ["krl-manggarai", "lrtj-manggarai", "tj-manggarai-1", "tj-st-manggarai", "tj-plaza-st-manggarai"],
    peron: [
      { jalur: ["krl-bogor"], label: "KRL Bogor / Jakarta Kota", lokasi: "Lantai 2 (layang) · Peron 10–13", catatan: "Peron 10–11 arah Jakarta Kota, peron 12–13 arah Depok/Bogor/Nambo" },
      { jalur: ["krl-cikarang"], label: "KRL Lingkar Cikarang", lokasi: "Lantai dasar · Peron 6–7", catatan: "Cek layar arah: via Tanah Abang/Angke atau via Jatinegara/Bekasi/Cikarang" },
      { jalur: ["ka-bandara"], label: "KA Bandara Soetta", lokasi: "Lantai dasar · Peron 9", catatan: "Tap di gerbang khusus KA Bandara dekat pintu barat" },
      { jalur: ["lrt-jakarta"], label: "LRT Jakarta", lokasi: "Stasiun LRTJ Manggarai (±8 mnt)", catatan: "Keluar gerbang KRL sisi barat/utara, ikuti papan penunjuk menuju LRT Jakarta" },
      { jalur: ["tj-4"], label: "Halte TransJakarta Manggarai", lokasi: "Terminal Manggarai (±5–6 mnt)", catatan: "Koridor 4 (Pulo Gadung – Galunggung)" },
    ],
    pindah: [
      { dari: ["krl-bogor"], ke: ["krl-cikarang"], teks: "Dari lantai 2 (Peron 10–13) turun eskalator/tangga ke lantai dasar menuju Peron 6–7 untuk KRL Cikarang." },
      { dari: ["krl-cikarang"], ke: ["krl-bogor"], teks: "Dari lantai dasar (Peron 6–7) naik eskalator/tangga ke lantai 2 (Peron 10–13) untuk KRL Bogor/Jakarta Kota." },
      { dari: ["krl-bogor", "krl-cikarang"], ke: ["ka-bandara"], teks: "Menuju lantai dasar Peron 9 (gerbang terpisah khusus KA Bandara di sisi barat)." },
      { dari: ["krl-bogor", "krl-cikarang", "ka-bandara"], ke: ["lrt-jakarta"], teks: "Tap keluar KRL ke arah pintu barat/utara, lalu ikuti papan penunjuk menuju Stasiun LRT Jakarta Manggarai." },
      { dari: ["lrt-jakarta"], ke: ["krl-bogor", "krl-cikarang"], teks: "Ikuti penunjuk ke Stasiun KRL Manggarai: lantai dasar Peron 6–7 (Cikarang) atau naik lantai 2 Peron 10–13 (Bogor)." },
    ],
    tips: "Saat jam sibuk, gunakan eskalator tengah/lift prioritas jika membawa koper atau stroller; cek selalu papan LED peron karena jalur bisa disesuaikan petugas.",
  },
  {
    id: "tanah-abang",
    judul: "Panduan Stasiun Tanah Abang",
    ringkas: "Pertemuan KRL Rangkasbitung dan KRL Lingkar Cikarang, tersambung ke JPM Skybridge untuk Mikrotrans & TransJakarta.",
    stasiun: [
      "krl-tanah-abang",
      "tj-transjakarta-tanah-abang-1",
      "tj-tanah-abang-blok-g",
      "tj-bongkaran-tanah-abang",
      "tj-jak-lingko-tanah-abang-3",
      "tj-tanah-abang-2",
      "tj-transjakarta-tanah-abang-2",
      "tj-explorer-tanah-abang",
    ],
    peron: [
      { jalur: ["krl-rangkas"], label: "KRL Rangkasbitung (Serpong / Parung Panjang)", lokasi: "Peron 5–6", catatan: "Peron ujung barat; antrean sore menuju Serpong/Rangkasbitung cukup padat" },
      { jalur: ["krl-cikarang"], label: "KRL Lingkar Cikarang", lokasi: "Peron 2–3", catatan: "Arah Sudirman/Manggarai/Bekasi dan arah Duri/Angke/Kampung Bandan" },
      { jalur: ["jak-07", "jak-08", "jak-10", "jak-11", "jak-14"], label: "Mikrotrans JakLingko & TJ", lokasi: "JPM Skybridge / Jatibaru", catatan: "Keluar gerbang selatan/JPM menuju halte pengumpan JAK-07, 08, 10, 11, 14" },
    ],
    pindah: [
      { dari: ["krl-rangkas"], ke: ["krl-cikarang"], teks: "Dari Peron 5–6 naik lewat jembatan penyeberangan/concourse menuju Peron 2–3 untuk KRL Cikarang." },
      { dari: ["krl-cikarang"], ke: ["krl-rangkas"], teks: "Dari Peron 2–3 menyeberang lewat concourse atas menuju Peron 5–6 untuk KRL Rangkasbitung/Serpong." },
      { dari: ["krl-rangkas", "krl-cikarang"], ke: ["jak-07", "jak-08", "jak-10", "jak-11", "jak-14"], teks: "Tap keluar KRL lalu ikuti petunjuk ke JPM (Skybridge) Tanah Abang menuju plang Mikrotrans/TJ." },
    ],
    tips: "Jika membawa barang besar di jam pulang kerja, hindari pintu keluar pasar dan pilih jalur concourse atas menuju JPM.",
  },
  {
    id: "dukuh-atas",
    judul: "Panduan Kawasan TOD Dukuh Atas",
    ringkas: "Kawasan transit 5 moda (MRT, KRL, LRT Jabodebek, KA Bandara, TransJakarta) yang dihubungkan Terowongan Kendal & JPM.",
    stasiun: [
      "mrt-dukuh-atas-bni",
      "krl-sudirman",
      "krl-bni-city",
      "lrtjbd-dukuh-atas-bank-syariah-indonesia",
      "tj-dukuh-atas",
      "tj-dukuh-atas-4",
      "tj-transport-hub-dukuh-atas",
      "tj-st-sudirman-2",
    ],
    peron: [
      { jalur: ["mrt-ns"], label: "MRT Dukuh Atas BNI", lokasi: "Stasiun bawah tanah (Jl. Sudirman)", catatan: "Keluar pintu utara/Jl. Kendal untuk ke KRL Sudirman & BNI City" },
      { jalur: ["krl-cikarang"], label: "KRL Sudirman", lokasi: "Terhubung lewat Terowongan Kendal", catatan: "±5–6 mnt jalan kaki teduh dari MRT Dukuh Atas" },
      { jalur: ["lrt-cibubur", "lrt-bekasi"], label: "LRT Jabodebek Dukuh Atas", lokasi: "Sisi selatan Waduk Setiabudi (via JPM)", catatan: "Akses tercepat lewat Jembatan Penyeberangan Multiguna (JPM) dari KRL Sudirman" },
      { jalur: ["ka-bandara"], label: "KA Bandara BNI City", lokasi: "Sebelah barat KRL Sudirman (±5 mnt)", catatan: "Tersambung trotoar & JPM Dukuh Atas" },
      { jalur: ["tj-1", "tj-1p", "tj-4c"], label: "Halte TJ Dukuh Atas / Galunggung", lokasi: "Koridor 1 Jl. Sudirman & Koridor 4", catatan: "Terhubung langsung ke JPM dan akses pedestrian Sudirman" },
    ],
    pindah: [
      { dari: ["mrt-ns"], ke: ["krl-cikarang"], teks: "Keluar MRT pintu utara, lalu jalan kaki lewat Terowongan Kendal (±5–6 mnt, teduh) menuju Stasiun KRL Sudirman." },
      { dari: ["krl-cikarang"], ke: ["mrt-ns"], teks: "Keluar KRL Sudirman ke arah Jl. Kendal, lalu lewati Terowongan Kendal menuju pintu masuk MRT Dukuh Atas BNI." },
      { dari: ["krl-cikarang", "mrt-ns", "ka-bandara"], ke: ["lrt-cibubur", "lrt-bekasi"], teks: "Ikuti papan penunjuk menuju JPM (Jembatan Penyeberangan Multiguna) Dukuh Atas langsung ke Stasiun LRT Jabodebek." },
      { dari: ["lrt-cibubur", "lrt-bekasi"], ke: ["krl-cikarang", "mrt-ns", "ka-bandara"], teks: "Keluar LRT lewat JPM Dukuh Atas: lurus terhubung ke KRL Sudirman & BNI City, lanjut Terowongan Kendal ke MRT." },
    ],
    tips: "Semua moda di Dukuh Atas memakai gerbang tap terpisah — pastikan saldo kartu cukup sebelum pindah moda (gunakan JakLingko untuk hemat gabungan MRT + TJ).",
  },
  {
    id: "csw-asean",
    judul: "Panduan Simpul Integrasi CSW – ASEAN",
    ringkas: "Jembatan langit 5 lantai penghubung MRT ASEAN, TransJakarta Koridor 1 (lantai dasar), dan Koridor 13 (lantai teratas).",
    stasiun: ["mrt-asean-headquarters", "tj-csw-1", "tj-csw-2", "tj-asean", "tj-kejaksaan-agung"],
    peron: [
      { jalur: ["tj-1", "tj-6n", "tj-s21"], label: "TJ Koridor 1 / Non-BRT ASEAN", lokasi: "Lantai 1 (dasar)", catatan: "Halte ASEAN & Kejaksaan Agung di permukaan jalan" },
      { jalur: ["mrt-ns"], label: "Stasiun MRT ASEAN", lokasi: "Lantai 2–3 (akses penghubung)", catatan: "Terhubung langsung lewat selasar dalam gedung CSW" },
      { jalur: ["tj-13"], label: "TJ Koridor 13 (Ciledug – Tegal Mampang)", lokasi: "Lantai 5 (teratas / jalan layang)", catatan: "Sangat tinggi — manfaatkan lift atau eskalator di dalam gedung CSW" },
    ],
    pindah: [
      { dari: ["mrt-ns"], ke: ["tj-13"], teks: "Dari MRT ASEAN masuk selasar CSW lantai 2 lalu naik lift/eskalator sampai Lantai 5 (teratas) untuk TJ Koridor 13." },
      { dari: ["tj-13"], ke: ["mrt-ns"], teks: "Dari Halte CSW Lantai 5 turun lift/eskalator ke Lantai 2–3 mengikuti papan penunjuk langsung ke MRT ASEAN." },
      { dari: ["tj-1"], ke: ["tj-13"], teks: "Dari Halte ASEAN/Kejaksaan Agung lantai dasar naik ke Lantai 5 gedung CSW (pakai eskalator/lift) untuk Koridor 13." },
      { dari: ["tj-13"], ke: ["tj-1"], teks: "Dari Halte CSW Lantai 5 turun ke Lantai 1 untuk Halte ASEAN / Kejaksaan Agung (Koridor 1)." },
    ],
    tips: "Koridor 13 di CSW berada di lantai 5 setara ±23 meter; pakai lift/eskalator agar hemat tenaga.",
  },
  {
    id: "duri",
    judul: "Panduan Stasiun Duri",
    ringkas: "Stasiun transit KRL Tangerang, KRL Lingkar Cikarang, dan KA Bandara Soekarno-Hatta.",
    stasiun: ["krl-duri"],
    peron: [
      { jalur: ["krl-tangerang"], label: "KRL Tangerang (Rawa Buaya – Tangerang)", lokasi: "Peron 5", catatan: "Peron paling ujung; pastikan tidak tertukar dengan kereta Cikarang" },
      { jalur: ["krl-cikarang"], label: "KRL Lingkar Cikarang", lokasi: "Peron 1–4", catatan: "Arah Tanah Abang/Manggarai dan arah Angke/Kampung Bandan" },
      { jalur: ["ka-bandara"], label: "KA Bandara Soekarno-Hatta", lokasi: "Peron 3–4 (jalur khusus)", catatan: "Tap di gerbang khusus KA Bandara" },
    ],
    pindah: [
      { dari: ["krl-cikarang"], ke: ["krl-tangerang"], teks: "Naik jembatan penyeberangan antar-peron menuju Peron 5 (ujung) untuk KRL arah Tangerang." },
      { dari: ["krl-tangerang"], ke: ["krl-cikarang"], teks: "Dari Peron 5 menyeberang ke Peron 1–4 untuk KRL Cikarang (cek papan arah Tanah Abang vs Kampung Bandan)." },
    ],
    tips: "Sore hari antrean naik KRL Tangerang di Peron 5 cukup ramai — siapkan posisi dekat pintu gerbong belakang/depan yang lebih longgar.",
  },
  {
    id: "cawang-cikoko",
    judul: "Panduan Transit KRL Cawang – LRT Cikoko",
    ringkas: "Terhubung langsung lewat JPO terintegrasi tanpa menyeberang jalan raya MT Haryono.",
    stasiun: ["krl-cawang", "lrtjbd-cikoko", "tj-cikoko-arah-timur", "tj-cikoko-arah-barat"],
    peron: [
      { jalur: ["krl-bogor"], label: "Stasiun KRL Cawang", lokasi: "Akses JPO sisi timur/utara", catatan: "Terhubung ke LRT Cikoko & Halte TJ Cikoko (bukan LRT Cawang!)" },
      { jalur: ["lrt-cibubur", "lrt-bekasi"], label: "Stasiun LRT Jabodebek Cikoko", lokasi: "Terhubung JPO ±4–5 mnt", catatan: "Ikuti papan penunjuk LRT Cikoko / Halte TJ Cikoko dari pintu keluar KRL" },
      { jalur: ["tj-9"], label: "Halte TransJakarta Cikoko", lokasi: "Tersambung di tengah JPO", catatan: "Koridor 9 (Pinang Ranti – Pluit)" },
    ],
    pindah: [
      { dari: ["krl-bogor"], ke: ["lrt-cibubur", "lrt-bekasi"], teks: "Tap keluar KRL Cawang lalu jalan lewat JPO terintegrasi (±4–5 mnt) langsung ke Stasiun LRT Cikoko." },
      { dari: ["lrt-cibubur", "lrt-bekasi"], ke: ["krl-bogor"], teks: "Keluar Stasiun LRT Cikoko lewat JPO langsung menuju gerbang Stasiun KRL Cawang." },
    ],
    tips: "Jangan tertukar nama: Stasiun KRL Cawang tersambung ke LRT Cikoko, sedangkan Stasiun LRT Cawang berada lebih timur di simpang Cawang Sentral.",
  },
  {
    id: "kampung-bandan",
    judul: "Panduan Stasiun Kampung Bandan",
    ringkas: "Stasiun dua tingkat: peron atas (layang) untuk KRL Lingkar Cikarang dan peron bawah untuk KRL Tanjung Priok.",
    stasiun: ["krl-kampung-bandan"],
    peron: [
      { jalur: ["krl-cikarang"], label: "KRL Lingkar Cikarang", lokasi: "Peron atas (layang)", catatan: "Arah Kemayoran/Pasar Senen/Jatinegara dan arah Angke/Duri" },
      { jalur: ["krl-priok"], label: "KRL Tanjung Priok", lokasi: "Peron bawah", catatan: "Lintas Jakarta Kota ⇄ Tanjung Priok" },
    ],
    pindah: [
      { dari: ["krl-cikarang"], ke: ["krl-priok"], teks: "Dari peron atas (layang) turun tangga/eskalator ke peron bawah untuk KRL Tanjung Priok / Jakarta Kota." },
      { dari: ["krl-priok"], ke: ["krl-cikarang"], teks: "Dari peron bawah naik ke peron atas (layang) untuk KRL Lingkar Cikarang." },
    ],
    tips: "Di Stasiun Kampung Bandan banyak kereta Lingkar Cikarang berbalik arah — dengarkan pengumuman masinis/papan LED sebelum naik.",
  },
  {
    id: "jatinegara",
    judul: "Panduan Stasiun Jatinegara",
    ringkas: "Titik percabangan KRL Lingkar Cikarang (jalur langsung Manggarai vs jalur memutar Pasar Senen) & Halte TJ Koridor 11.",
    stasiun: ["krl-jatinegara", "tj-stasiun-jatinegara", "tj-jatinegara"],
    peron: [
      { jalur: ["krl-cikarang"], label: "KRL Cikarang via Manggarai", lokasi: "Cek layar tujuan: Tanah Abang / Kampung Bandan via Manggarai", catatan: "Lebih cepat menuju Sudirman & Tanah Abang" },
      { jalur: ["krl-cikarang"], label: "KRL Cikarang via Pasar Senen", lokasi: "Cek layar tujuan: Kampung Bandan via Pasar Senen", catatan: "Melewati Kramat, Gang Sentiong, Pasar Senen, Kemayoran" },
      { jalur: ["tj-11", "tj-5"], label: "Halte TJ Stasiun Jatinegara", lokasi: "Depan pintu keluar stasiun (±3 mnt)", catatan: "Koridor 11 (Pulogebang – Kampung Melayu)" },
    ],
    pindah: [
      { dari: ["krl-cikarang"], ke: ["krl-cikarang"], teks: "Perhatikan papan LED: pastikan memilih kereta arah tujuan yang benar (via Manggarai atau via Pasar Senen)." },
      { dari: ["krl-cikarang"], ke: ["tj-11", "tj-5"], teks: "Keluar gerbang utama Stasiun Jatinegara menuju Halte TJ tepat di depan stasiun." },
    ],
    tips: "Dari arah Bekasi/Cikarang menuju Sudirman atau Manggarai, pastikan tidak salah naik kereta rute via Pasar Senen (atau transit di Jatinegara ini).",
  },
];

const HUB_BY_STASIUN = new Map<string, PanduanHub>();
for (const h of PANDUAN_HUB) for (const s of h.stasiun) HUB_BY_STASIUN.set(s, h);

/** Panduan peron & transit untuk stasiun/halte tertentu, atau null kalau bukan simpul utama. */
export function panduanStasiun(stasiunId: string): PanduanHub | null {
  return HUB_BY_STASIUN.get(stasiunId) ?? null;
}

export type TipTransitLangkah = {
  hubId: string;
  judul: string;
  teks: string;
};

/** Tips singkat & spesifik pada langkah transit di timeline rute (berdasarkan stasiun & jalur asal → tujuan). */
export function panduanPindah(
  dariStasiunId: string,
  keStasiunId: string,
  dariJalurId?: string,
  keJalurId?: string,
): TipTransitLangkah | null {
  const hub = HUB_BY_STASIUN.get(keStasiunId) ?? HUB_BY_STASIUN.get(dariStasiunId);
  if (!hub) return null;
  if (dariJalurId && keJalurId) {
    const cocok = hub.pindah.find(
      (p) => (!p.dari || p.dari.includes(dariJalurId)) && (!p.ke || p.ke.includes(keJalurId)),
    );
    if (cocok) return { hubId: hub.id, judul: hub.judul, teks: cocok.teks };
  }
  if (keJalurId) {
    const peron = hub.peron.find((p) => p.jalur?.includes(keJalurId));
    if (peron) {
      return {
        hubId: hub.id,
        judul: hub.judul,
        teks: `${peron.label}: ${peron.lokasi}${peron.catatan ? ` — ${peron.catatan}` : ""}.`,
      };
    }
  }
  return { hubId: hub.id, judul: hub.judul, teks: hub.ringkas };
}
