// Ikon garis sederhana (gaya Lucide), 24×24, warna mengikuti teks.
const JALUR: Record<string, string> = {
  tambah: "M12 5v14M5 12h14",
  kurang: "M5 12h14",
  atas: "M6 15l6-6 6 6",
  bawah: "M6 9l6 6 6-6",
  bagikan: "M12 3v12m0-12-4 4m4-4 4 4M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6",
  lonceng: "M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16Zm4 4a2 2 0 0 0 4 0",
  titik3: "M12 5.5h.01M12 12h.01M12 18.5h.01",
  rumah: "M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1v-8.5Z",
  kompas: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm3.5-12.5-2 5-5 2 2-5 5-2Z",
  profil: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9a7 7 0 0 1 14 0",
  atur: "M4 7h10m4 0h2M4 17h2m4 0h10M16 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM8 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  hati: "M12 20s-7.5-4.6-9.2-9.3C1.7 7.5 3.8 4.5 7 4.5c2 0 3.3 1.1 5 3 1.7-1.9 3-3 5-3 3.2 0 5.3 3 4.2 6.2C19.5 15.4 12 20 12 20Z",
  pesawat: "M21 15.5 13.5 11V5.5a1.5 1.5 0 0 0-3 0V11L3 15.5v2l7.5-2.3V19L8 20.5V22l4-1 4 1v-1.5L13.5 19v-3.8L21 17.5v-2Z",
  sekitar: "M12 2v4m0 12v4M2 12h4m12 0h4M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
  peta: "M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Zm0 0v14m6-12v14",
  rute: "M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm12-10a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM6 15V9a4 4 0 0 1 4-4h2m6 4v6a4 4 0 0 1-4 4h-2",
  kereta: "M8 3h8a4 4 0 0 1 4 4v7a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a4 4 0 0 1 4-4Zm-4 8h16M8 21l2-4m6 4-2-4M8.5 14h.01M15.5 14h.01",
  tanya: "M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3Zm7 11 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14Z",
  simpan: "M6 3h12v18l-6-4-6 4V3Z",
  cari: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm9 3-4.3-4.3",
  tukar: "M7 4v16m0 0-3-3m3 3 3-3M17 20V4m0 0-3 3m3-3 3 3",
  lokasi: "M12 21s-7-6.1-7-11.5a7 7 0 0 1 14 0C19 14.9 12 21 12 21Zm0-9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
  arahku: "M3 11 21 3l-8 18-2-8-8-2Z",
  tutup: "M6 6l12 12M18 6 6 18",
  kembali: "M15 18l-6-6 6-6",
  maju: "M9 18l6-6-6-6",
  luar: "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
  kamera: "M15 10l5-3v10l-5-3M4 7h11v10H4z",
  putar: "M8 5.5v13l10.5-6.5L8 5.5Z",
  buku: "M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5v-13ZM13 4h5.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H13V4Z",
  bus: "M6 3h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm-2 8h16M4 7h16M7 18v3m10-3v3M7.5 14.5h.01m8.99 0h.01",
  motor: "M5.5 20a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm13 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM5.5 17h6l3-6h-4M14 5h2l2.5 12M8 11h3",
  jalan: "M13 4a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm-3 17 2-6 3 3v3m-6-9 2-3 4 1 2 3 3 1m-9-2-3 2v3",
  bintang: "M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9L12 3Z",
  kirim: "M5 12h14m-6-6 6 6-6 6",
  jam: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13v4l3 2",
  pindah: "M4 7h13m0 0-3-3m3 3-3 3M20 17H7m0 0 3-3m-3 3 3 3",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-5v-4m0-4h.01",
  hapus: "M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13",
  lapis: "M12 3 2 8l10 5 10-5-10-5Zm-10 9 10 5 10-5M2 16l10 5 10-5",
  naviga: "M12 2v3m0 14v3M2 12h3m14 0h3M12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12Zm0-3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  // cuaca
  cerah: "M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9ZM12 2.5v2m0 15v2M4.6 4.6 6 6m12 12 1.4 1.4M2.5 12h2m15 0h2M4.6 19.4 6 18M18 6l1.4-1.4",
  berawan: "M8 3v1.5M3.8 4.8l1 1M2.5 9H4m7.2-4.2-1 1M5.7 11.6A3.5 3.5 0 1 1 11.6 8M9 20h8a3.5 3.5 0 0 0 .3-7A5 5 0 0 0 7.9 13.6 3.2 3.2 0 0 0 9 20Z",
  awan: "M7.5 19h9.5a4 4 0 0 0 .4-8A6 6 0 0 0 6 10.5 4.3 4.3 0 0 0 7.5 19Z",
  hujan: "M7.5 15h9.5a4 4 0 0 0 .4-8A6 6 0 0 0 6 6.5 4.3 4.3 0 0 0 7.5 15ZM8.5 18l-1 2.5m5-2.5-1 2.5m5-2.5-1 2.5",
  petir: "M7.5 14h9.5a4 4 0 0 0 .4-8A6 6 0 0 0 6 5.5 4.3 4.3 0 0 0 7.5 14Zm5.5 0-2.5 4h3L11 22",
  bulan: "M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10Z",
  kabut: "M7.5 13h9.5a4 4 0 0 0 .4-8A6 6 0 0 0 6 4.5 4.3 4.3 0 0 0 7.5 13ZM4 17h16M7 20.5h10",
  air: "M2 8c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0M2 13c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0M2 18c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0",
  waspada: "M12 4 2.5 20h19L12 4Zm0 6v4.5m0 2.5h.01",
};

export type NamaIkon = keyof typeof JALUR;

export default function Ikon({ nama, ukuran = 22, isi = false, className }: { nama: NamaIkon; ukuran?: number; isi?: boolean; className?: string }) {
  return (
    <svg width={ukuran} height={ukuran} viewBox="0 0 24 24" fill={isi ? "currentColor" : "none"} stroke="currentColor"
      strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d={JALUR[nama]} />
    </svg>
  );
}
