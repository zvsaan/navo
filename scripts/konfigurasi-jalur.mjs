// Konfigurasi jalur & transit manual, dipakai bangun-data.mjs dan unduh-osm.mjs.
// jaringan: stasiun dengan nama sama di jaringan yang sama = satu stasiun (Manggarai KRL di semua lin).
// kmj = kecepatan rata-rata (km/jam), henti = menit berhenti per stasiun, tunggu = rata-rata menunggu kereta (menit).
export const JALUR = [
  { id: "krl-bogor", nama: "Commuter Line Bogor", singkat: "Bogor", jaringan: "KRL", warna: "#E2231A", kmj: 48, henti: 0.6, tunggu: 4, relasi: [16877210, 16877211] },
  { id: "krl-cikarang", nama: "Commuter Line Cikarang", singkat: "Cikarang", jaringan: "KRL", warna: "#1E73D2", kmj: 48, henti: 0.6, tunggu: 8, relasi: [2922163] },
  { id: "krl-rangkas", nama: "Commuter Line Rangkasbitung", singkat: "Rangkasbitung", jaringan: "KRL", warna: "#18A043", kmj: 50, henti: 0.6, tunggu: 7, relasi: [15094546] },
  { id: "krl-tangerang", nama: "Commuter Line Tangerang", singkat: "Tangerang", jaringan: "KRL", warna: "#8B5A2B", kmj: 45, henti: 0.6, tunggu: 7, relasi: [17193463] },
  { id: "krl-priok", nama: "Commuter Line Tanjung Priuk", singkat: "Tj. Priuk", jaringan: "KRL", warna: "#E5438A", kmj: 40, henti: 0.6, tunggu: 10, relasi: [17193008] },
  { id: "ka-bandara", nama: "KA Bandara Soekarno-Hatta", singkat: "Bandara", jaringan: "KRL", warna: "#2E2F70", kmj: 60, henti: 1, tunggu: 15, relasi: [17675695] },
  { id: "mrt-ns", nama: "MRT Utara-Selatan", singkat: "MRT", jaringan: "MRT", warna: "#C4003A", kmj: 42, henti: 0.5, tunggu: 3, relasi: [9677669] },
  { id: "lrt-jakarta", nama: "LRT Jakarta", singkat: "LRT Jakarta", jaringan: "LRTJ", warna: "#F07F1D", kmj: 32, henti: 0.5, tunggu: 5, relasi: [10693119] },
  { id: "lrt-cibubur", nama: "LRT Jabodebek Cibubur", singkat: "Cibubur", jaringan: "LRTJBD", warna: "#2B4FB0", kmj: 48, henti: 0.5, tunggu: 5, relasi: [16036440] },
  { id: "lrt-bekasi", nama: "LRT Jabodebek Bekasi", singkat: "Bekasi", jaringan: "LRTJBD", warna: "#127A45", kmj: 48, henti: 0.5, tunggu: 5, relasi: [16079479] },
  ...BUS(),
];

// TransJakarta: bus jalan searah (tiap arah relasi sendiri, haltenya bisa beda). Kecepatan & tunggu = perkiraan.
// BRT ±18 km/jam (jalur khusus, banyak halte); Non-BRT/Transjabodetabek ±20–22 km/jam; Mikrotrans ±14 km/jam (masuk jalan lingkungan).
function BUS() {
  const brt = (no, nama, warna, relasi) => ({ id: `tj-${no}`, nama: `Koridor ${no} ${nama}`, singkat: `TJ ${no}`, jaringan: "TJ", jenisBus: "brt", warna, kmj: 18, henti: 0.4, tunggu: 5, searah: true, relasi });
  const jb = (kode, nama, warna, relasi, lain = {}) => ({ id: `tj-${kode.toLowerCase()}`, nama, singkat: kode, jaringan: "TJ", jenisBus: lain.premium ? "royaltrans" : "nonbrt", warna, kmj: 22, henti: 0.4, tunggu: 15, searah: true, relasi, ...lain });
  const jak = (no, nama, warna, relasi) => ({ id: `jak-${no}`, nama: `Mikrotrans JAK.${no} ${nama}`, singkat: `JAK.${no}`, jaringan: "TJ", jenisBus: "mikrotrans", warna, kmj: 14, henti: 0.35, tunggu: 8, searah: true, relasi });
  const kota = (id, singkat, nama, warna, relasi, lain = {}) => ({ id, nama, singkat, jaringan: "TJ", jenisBus: "bodetabek", warna, kmj: 18, henti: 0.4, tunggu: 10, searah: true, relasi, ...lain });
  return [
    brt(1, "Blok M – Kali Besar", "#FF0000", [16738414, 16739341]),
    brt(2, "Pulo Gadung – Monas", "#264598", [2922061, 6783310]),
    brt(3, "Kalideres – Monas", "#FBC715", [6194223, 17020066]),
    brt(4, "Pulo Gadung – Galunggung", "#562A62", [6194224, 14717456]),
    brt(5, "Ancol – Kampung Melayu", "#BC581A", [6194225, 16868145]),
    brt(6, "Ragunan – Galunggung", "#2EA43F", [6197528, 16935748]),
    brt(7, "Kampung Rambutan – Kampung Melayu", "#E1245A", [2932283, 16035085]),
    brt(8, "Lebak Bulus – Pasar Baru", "#CC2790", [6198078, 17019301]),
    brt(9, "Pinang Ranti – Pluit", "#409592", [6198079, 10042521]),
    brt(10, "PGC – Tanjung Priok", "#8E181E", [6198075, 16871501]),
    brt(11, "Pulogebang – Kampung Melayu", "#2D4CA4", [6198076, 17003390]),
    brt(12, "Pluit – Tanjung Priok", "#62BB72", [6198077, 16871385]),
    brt(13, "Ciledug – Tegal Mampang", "#802B7C", [13251858, 13251859]),
    brt(14, "Senen – Jakarta International Stadium", "#F15A24", [16732068, 16732069]),
    // Non-BRT dalam kota (Metrotrans / pengumpan populer)
    jb("1P", "Metrotrans 1P Senen – Blok M", "#D94F3D", [17218696, 17237387], { kmj: 17, tunggu: 10 }),
    jb("4C", "Metrotrans 4C Pemuda Merdeka – Bundaran Senayan", "#7D4E8D", [17218712, 17218719], { kmj: 17, tunggu: 12 }),
    jb("6H", "TransJakarta 6H Senen – Lebak Bulus", "#2F8F6B", [17248985, 17248993], { kmj: 18, tunggu: 12 }),
    jb("6N", "Metrotrans 6N Blok M – Ragunan", "#4B9B4B", [17268244, 17268245], { kmj: 17, tunggu: 12 }),
    // S11 arah balik (18472029) & B41 arah balik belum lengkap di OSM: pakai satu arah yang lengkap, dianggap dua arah
    jb("S11", "Transjabodetabek S11 BSD – Jelambar", "#4A6FA5", [18471870], { searah: false }),
    jb("S21", "Transjabodetabek S21 Ciputat – Kejaksaan Agung", "#3E8E7E", [17795916, 17795917]),
    jb("S22", "Transjabodetabek S22 Ciputat – Kampung Rambutan", "#7A6BB0", [17791983, 17791984]),
    jb("D11", "Metrotrans D11 Depok – Cawang Sentral", "#B5651D", [17295491, 17295744]),
    jb("D21", "Metrotrans D21 UI – Lebak Bulus", "#2F7DB0", [17261857, 17261858]),
    jb("B11", "Transjabodetabek B11 Summarecon Bekasi – Cawang", "#8A9A2B", [17306608, 17310018]),
    jb("B21", "Transjabodetabek B21 Bekasi Timur – Cawang", "#C0507A", [17306610, 17310041]),
    jb("B41", "Transjabodetabek B41 Cawang Sentral – Vida Bekasi", "#5B7F95", [19146903], { searah: false }),
    jb("S12", "Royaltrans S12 BSD – Fatmawati", "#1F2A44", [15053674, 15053675], { kmj: 28, tunggu: 20, premium: true }),
    jb("B13", "Royaltrans B13 Bekasi Barat – Blok M", "#1F2A44", [14302678, 17306606], { kmj: 28, tunggu: 20, premium: true }),
    // Mikrotrans (angkot AC JakLingko, Rp0 dengan tap kartu) — 11 trayek ramai yang terhubung ke KRL/MRT/LRT/TJ
    jak("02", "Duren Sawit – Kampung Melayu", "#0087B8", [17667968, 17667969]),
    jak("07", "Tanah Abang – Grogol", "#0087B8", [17672596, 17672926]),
    jak("08", "Roxy – Bendungan Hilir", "#0087B8", [17678725, 17678917]),
    jak("10", "Tanah Abang – Kota", "#0087B8", [17746114, 17746375]),
    jak("11", "Tanah Abang – Kebayoran Lama", "#0087B8", [17748081, 17748082]),
    jak("14", "Tanah Abang – Meruya", "#0087B8", [17869121, 17869282]),
    jak("28", "LRT Harjamukti – Kampung Rambutan", "#0087B8", [17331451, 17331452]),
    jak("88", "Tanjung Priok – Ancol Barat", "#0087B8", [19959805, 19959806]),
    jak("95", "Pasar Minggu – Lebak Bulus", "#0087B8", [17884536, 17884628]),
    jak("102", "Blok M – Lebak Bulus", "#0087B8", [17838857, 17839222]),
    jak("105", "Stasiun Tebet – Cipinang Muara", "#0087B8", [17840333, 17840334]),
    // Bus kota penyangga Bodetabek (Tayo Tangerang, BisKita Trans Depok, Trans Wibawa Mukti Bekasi, Trans Pakuan Bogor)
    kota("tayo-k1", "Tayo K1", "Bus Tayo K1 Poris Plawad – Jatake", "#E67E22", [17772209, 17772230]),
    kota("tayo-k2", "Tayo K2", "Bus Tayo K2 Poris Plawad – Alun-alun Cibodas", "#D35400", [17776265, 17776488]),
    kota("tayo-k3", "Tayo K3", "Bus Tayo K3 Tangcity – CBD Ciledug", "#F39C12", [17770414, 17770465]),
    kota("tayo-k4", "Tayo K4", "Bus Tayo K4 Bandara Soetta – Periuk", "#CA6F1E", [17777595, 17777726]),
    kota("depok-k1", "Depok K1", "Trans Depok K1 Terminal Depok – LRT Harjamukti", "#0EA5E9", [18350459, 18350573]),
    kota("depok-d10a", "Depok D10A", "Trans Depok D10A Terminal Depok – Jatijajar", "#0284C7", [18792283, 18792327]),
    kota("bekasi-k1", "Bekasi K1", "Trans Wibawa Mukti K1 LRT Jati Mulya – Stasiun Cikarang", "#7C3AED", [18793470, 18793609]),
    kota("bogor-k1", "Bogor K1", "Trans Pakuan K1 Bubulak – Cidangiang", "#15803D", [20237323], { searah: false }),
  ];
}

// Transit antar-jaringan yang tidak sedekat itu atau perlu jalan lewat JPO/terowongan (menit jalan kaki).
export const TRANSIT_MANUAL = [
  ["MRT:Dukuh Atas BNI", "KRL:Sudirman", 6, "Lewat terowongan Kendal / jalan di Dukuh Atas"],
  ["MRT:Dukuh Atas BNI", "KRL:BNI City", 7, "Jalan kaki di kawasan Dukuh Atas"],
  ["MRT:Dukuh Atas BNI", "LRTJBD:Dukuh Atas Bank Syariah Indonesia", 6, "Jalan kaki di kawasan Dukuh Atas"],
  ["KRL:Sudirman", "LRTJBD:Dukuh Atas Bank Syariah Indonesia", 5, "Jembatan penghubung Dukuh Atas"],
  ["KRL:BNI City", "LRTJBD:Dukuh Atas Bank Syariah Indonesia", 6, "Jalan kaki di kawasan Dukuh Atas"],
  ["KRL:Sudirman", "KRL:BNI City", 5, "Jalan kaki antar-stasiun"],
  ["KRL:Manggarai", "LRTJ:Manggarai", 8, "Ikuti petunjuk ke LRT Jakarta"],
  ["KRL:Cawang", "LRTJBD:Cikoko", 5, "Jalan kaki/JPO ke Stasiun LRT Cikoko"],
  ["MRT:Setiabudi Astra", "LRTJBD:Setiabudi", 12, "Jalan kaki lewat Jl. Sudirman–Setiabudi"],
  ["TJ:Pecenongan 1", "TJ:Pecenongan", 4, "Jalan kaki ke Halte BRT Pecenongan"],
  ["TJ:Jalan Kejaksaan Pondok Bambu", "TJ:Simpang Pondok Bambu Batas 2", 6, "Jalan kaki antar-plang Mikrotrans JAK.02"],
  ["KRL:Bogor", "TJ:Kebun Raya", 18, "Jalan kaki/angkot ke Halte Kebun Raya (Trans Pakuan)"],
];
