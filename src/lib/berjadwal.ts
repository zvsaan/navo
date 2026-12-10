// Jalur yang punya jadwal per perjalanan (src/data/jadwal-krl.json). Dipisah dari keberangkatan.ts
// supaya komponen bisa mengecek tanpa ikut memuat data jadwal (±170 KB). Dicek sama dengan data di tes.
export const JALUR_BERJADWAL: ReadonlySet<string> = new Set(["krl-bogor", "krl-cikarang", "krl-rangkas", "krl-tangerang", "krl-priok", "ka-bandara"]);
export const berjadwal = (jalur: string) => JALUR_BERJADWAL.has(jalur);
