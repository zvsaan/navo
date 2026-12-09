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
];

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
];
