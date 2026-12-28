"use client";
// Hook lapisan batas wilayah GeoJSON (kota/kabupaten + kecamatan saat zoom) beserta ringkasan stasiun & cuaca BMKG lokal.
import { useMemo, useState } from "react";
import { cuacaDi, type DataCuaca } from "@/lib/cuaca";
import { cariFiturWilayah, muatWilayah, ringkasWilayah, wilayahSudahSiap, type DataWilayah } from "@/lib/wilayah";
import type { ModePeta } from "@/components/LapisPeta";

export function useWilayahPeta(
  mode: ModePeta,
  setMode: (m: ModePeta) => void,
  onResetStasiun: () => void,
  dataCuaca: DataCuaca | null,
  kiniCuaca: number,
) {
  const [wilayahPeta, setWilayahPeta] = useState(false);
  const [dataWilayah, setDataWilayah] = useState<DataWilayah | null>(() => wilayahSudahSiap());
  const [wilayahMemuat, setWilayahMemuat] = useState(false);
  const [wilayahGalat, setWilayahGalat] = useState(false);
  const [wilayahPilih, setWilayahPilih] = useState<string | null>(null);

  const ringkasWilayahAktif = useMemo(() => {
    if (!wilayahPeta || !dataWilayah || !wilayahPilih) return null;
    const f = cariFiturWilayah(dataWilayah, wilayahPilih);
    return f ? ringkasWilayah(f) : null;
  }, [wilayahPeta, dataWilayah, wilayahPilih]);

  const cuacaWilayahAktif = useMemo(() => {
    if (!ringkasWilayahAktif || !dataCuaca || !kiniCuaca) return null;
    return cuacaDi({ lat: ringkasWilayahAktif.wilayah.labelLat, lon: ringkasWilayahAktif.wilayah.labelLon }, dataCuaca, kiniCuaca);
  }, [ringkasWilayahAktif, dataCuaca, kiniCuaca]);

  const daftarKota = useMemo(() => dataWilayah?.kota.features.map((f) => f.properties) ?? [], [dataWilayah]);

  const matikanWilayah = () => {
    setWilayahPeta(false);
    setWilayahPilih(null);
  };

  const sakelarWilayah = () => {
    if (wilayahPeta) { matikanWilayah(); return; }
    if (mode === "skema") setMode("asli");
    onResetStasiun();
    setWilayahPeta(true);
    if (!dataWilayah && !wilayahMemuat) {
      setWilayahMemuat(true);
      setWilayahGalat(false);
      muatWilayah()
        .then((d) => setDataWilayah(d))
        .catch(() => setWilayahGalat(true))
        .finally(() => setWilayahMemuat(false));
    }
  };

  const pilihWilayah = (id: string | null) => {
    if (id) onResetStasiun();
    setWilayahPilih(id);
  };

  return {
    wilayahPeta,
    dataWilayah,
    wilayahMemuat,
    wilayahGalat,
    wilayahPilih,
    setWilayahPilih,
    ringkasWilayahAktif,
    cuacaWilayahAktif,
    daftarKota,
    sakelarWilayah,
    pilihWilayah,
    matikanWilayah,
  };
}
