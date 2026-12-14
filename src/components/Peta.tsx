"use client";
// Peta interaktif (MapLibre GL + ubin gratis OpenFreeMap). Menggambar semua jalur berwarna, stasiun,
// rute terpilih, dan posisi pengguna. Semua update dilakukan imperatif supaya peta tidak dibuat ulang.
import { useEffect, useRef } from "react";
import type { Map as PetaML, GeoJSONSource, LngLatBoundsLike, MapLayerMouseEvent } from "maplibre-gl";
import { jaringan, jalurById, stasiunById, halte, jalurBus, stasiunRel, type Koordinat } from "@/lib/jaringan";
import type { Rute } from "@/lib/rute";
import { kelompok, type Kelompok } from "@/lib/jadwal";
import { geojsonCuaca, type DataCuaca } from "@/lib/cuaca";

export type PropsPeta = {
  fokusJalur: string | null;
  /** Moda yang tampil di peta asli (KRL, MRT, LRT, TJ, KA Bandara) atau semua. */
  lapisan?: Lapisan;
  rute: Rute | null;
  stasiunPilih: string | null;
  titikAsal?: Koordinat | null;
  titikTujuan?: Koordinat | null;
  posisiku?: Koordinat | null;
  /** naikkan angkanya untuk memusatkan peta ke posisiku (tombol "Lokasi saya") */
  pusatkanKe?: number;
  padding: { top: number; bottom: number; left: number; right: number };
  onStasiun: (id: string) => void;
  onSiap?: (peta: PetaML) => void;
  /** Lapisan cuaca (peringatan BMKG, pintu air, cuaca per wilayah); null = tidak tampil. */
  cuaca?: DataCuaca | null;
};

const GAYA = "https://tiles.openfreemap.org/styles/positron";
const PUSAT: Koordinat = [106.83, -6.25];
const kosong = { type: "FeatureCollection" as const, features: [] };

// Data dasar (jalur & stasiun) dibuat sekali.
function geojsonJalur() {
  const lihat = new Set<string>();
  const features = [];
  // KA Bandara digambar paling bawah: relnya berbagi dengan KRL Bogor/Cikarang
  const urut = [...jaringan.jalur].sort((a, b) => Number(b.id === "ka-bandara") - Number(a.id === "ka-bandara"));
  for (const j of urut) for (const l of j.layanan) for (const seg of l.segmen) {
    const k = `${j.id}:${seg[0]}:${seg.at(-1)}`;
    const kb = `${j.id}:${seg.at(-1)}:${seg[0]}`;
    if (lihat.has(k) || lihat.has(kb)) continue;
    lihat.add(k);
    features.push({ type: "Feature" as const, properties: { jalur: j.id, warna: j.warna, jaringan: j.jaringan, kelompok: kelompok(j.id), bus: jalurBus(j) ? 1 : 0 }, geometry: { type: "LineString" as const, coordinates: seg } });
  }
  return { type: "FeatureCollection" as const, features };
}

function geojsonStasiun() {
  const punyaTransit = new Set(jaringan.transit.flatMap((t) => [t.a, t.b]));
  return {
    type: "FeatureCollection" as const,
    features: jaringan.stasiun.map((s) => ({
      type: "Feature" as const,
      properties: {
        id: s.id, nama: s.nama, warna: jalurById(s.jalur[0])!.warna,
        jalurStr: `|${s.jalur.join("|")}|`,
        kelompokStr: `|${[...new Set(s.jalur.map(kelompok))].join("|")}|`,
        bus: halte(s) ? 1 : 0,
        transit: s.jalur.length > 1 || punyaTransit.has(s.id) ? 1 : 0,
      },
      geometry: { type: "Point" as const, coordinates: [s.lon, s.lat] },
    })),
  };
}

function geojsonRute(r: Rute | null) {
  if (!r) return { garis: kosong, titik: kosong };
  const garis = r.langkah.map((l) => ({
    type: "Feature" as const,
    properties: l.jenis === "naik" ? { jenis: "naik", warna: jalurById(l.jalur)!.warna } : { jenis: l.ojek || l.motor ? "ojek" : "jalan", warna: "#5F6B66" },
    geometry: { type: "LineString" as const, coordinates: l.garis },
  }));
  const titik: { type: "Feature"; properties: Record<string, string | number>; geometry: { type: "Point"; coordinates: Koordinat } }[] = [];
  for (const l of r.langkah) {
    if (l.jenis !== "naik") continue;
    const warna = jalurById(l.jalur)!.warna;
    l.stasiun.forEach((id, i) => {
      const s = stasiunById(id)!;
      const ujung = i === 0 || i === l.stasiun.length - 1;
      titik.push({ type: "Feature" as const, properties: { nama: s.nama, warna, ujung: ujung ? 1 : 0, id }, geometry: { type: "Point" as const, coordinates: [s.lon, s.lat] } });
    });
  }
  return { garis: { type: "FeatureCollection" as const, features: garis }, titik: { type: "FeatureCollection" as const, features: titik } };
}

function batas(koordinat: Koordinat[]): LngLatBoundsLike | null {
  if (!koordinat.length) return null;
  let [x1, y1] = koordinat[0], [x2, y2] = koordinat[0];
  for (const [x, y] of koordinat) { x1 = Math.min(x1, x); y1 = Math.min(y1, y); x2 = Math.max(x2, x); y2 = Math.max(y2, y); }
  return [[x1, y1], [x2, y2]];
}

export type Lapisan = "semua" | Kelompok;

export default function Peta(props: PropsPeta) {
  const wadah = useRef<HTMLDivElement>(null);
  const peta = useRef<PetaML | null>(null);
  const siap = useRef(false);
  const terbaru = useRef(props);
  terbaru.current = props;

  // buat peta sekali
  useEffect(() => {
    let batal = false;
    (async () => {
      const ml = await import("maplibre-gl");
      if (batal || !wadah.current) return;
      const p = new ml.Map({
        container: wadah.current, style: GAYA, center: PUSAT, zoom: 10.3, minZoom: 8, maxZoom: 18,
        attributionControl: { compact: true }, pitchWithRotate: false, dragRotate: false,
      });
      p.touchZoomRotate.disableRotation();
      peta.current = p;
      p.on("load", () => {
        if (batal) return;
        // redupkan peta dasar sedikit supaya jalur menonjol
        for (const id of ["railway_transit", "railway_transit_dashline", "railway", "railway_dashline"]) if (p.getLayer(id)) p.setLayoutProperty(id, "visibility", "none");

        p.addSource("jalur", { type: "geojson", data: geojsonJalur() });
        p.addSource("stasiun", { type: "geojson", data: geojsonStasiun() });
        p.addSource("rute", { type: "geojson", data: kosong });
        p.addSource("rute-titik", { type: "geojson", data: kosong });
        p.addSource("titik", { type: "geojson", data: kosong });
        for (const id of ["cuaca-area", "cuaca-pintu", "cuaca-wilayah"]) p.addSource(id, { type: "geojson", data: kosong });

        // area peringatan BMKG di bawah garis jalur
        p.addLayer({ id: "cuaca-area-isi", type: "fill", source: "cuaca-area", paint: { "fill-color": "#FF6B8B", "fill-opacity": 0.14 } });
        p.addLayer({ id: "cuaca-area-garis", type: "line", source: "cuaca-area", paint: { "line-color": "#FF6B8B", "line-opacity": 0.6, "line-width": 1.2 } });
        p.addLayer({ id: "cuaca-wilayah-label", type: "symbol", source: "cuaca-wilayah", minzoom: 9,
          layout: { "text-field": ["get", "teks"], "text-font": ["Noto Sans Bold"], "text-size": ["interpolate", ["linear"], ["zoom"], 9, 10, 13, 12], "text-optional": true, "text-allow-overlap": false },
          paint: { "text-color": ["case", ["==", ["get", "hujan"], 1], "#1d6fc9", "#5d6b85"], "text-halo-color": "#fff", "text-halo-width": 1.8 } });

        p.addLayer({ id: "jalur-tepi", type: "line", source: "jalur", layout: { "line-cap": "round", "line-join": "round" },
          paint: { "line-color": "#fff", "line-width": ["interpolate", ["linear"], ["zoom"], 9, ["case", ["==", ["get", "bus"], 1], 2, 3.5], 14, ["case", ["==", ["get", "bus"], 1], 6, 9]] } });
        // bus lebih tipis dari rel, supaya kereta tetap jadi tulang punggung peta
        p.addLayer({ id: "jalur-garis", type: "line", source: "jalur", layout: { "line-cap": "round", "line-join": "round" },
          paint: { "line-color": ["get", "warna"], "line-width": ["interpolate", ["linear"], ["zoom"], 9, ["case", ["==", ["get", "bus"], 1], 1, 2], 14, ["case", ["==", ["get", "bus"], 1], 3.5, 5.5]] } });

        p.addLayer({ id: "rute-tepi", type: "line", source: "rute", filter: ["==", ["get", "jenis"], "naik"], layout: { "line-cap": "round", "line-join": "round" },
          paint: { "line-color": "#fff", "line-width": ["interpolate", ["linear"], ["zoom"], 9, 7, 14, 14] } });
        p.addLayer({ id: "rute-garis", type: "line", source: "rute", filter: ["==", ["get", "jenis"], "naik"], layout: { "line-cap": "round", "line-join": "round" },
          paint: { "line-color": ["get", "warna"], "line-width": ["interpolate", ["linear"], ["zoom"], 9, 4.5, 14, 9] } });
        p.addLayer({ id: "rute-jalan", type: "line", source: "rute", filter: ["==", ["get", "jenis"], "jalan"], layout: { "line-cap": "round" },
          paint: { "line-color": "#1E2B45", "line-width": 3, "line-dasharray": [0.6, 1.8] } });
        // ojek/angkot: garis putus panjang & tipis (perkiraan, bukan lintasan jalan sebenarnya)
        p.addLayer({ id: "rute-ojek", type: "line", source: "rute", filter: ["==", ["get", "jenis"], "ojek"], layout: { "line-cap": "round" },
          paint: { "line-color": "#1E2B45", "line-opacity": 0.55, "line-width": 2.5, "line-dasharray": [2.5, 2] } });

        p.addLayer({ id: "stasiun-titik", type: "circle", source: "stasiun",
          paint: {
            "circle-radius": ["interpolate", ["linear"], ["zoom"], 9, ["case", ["==", ["get", "bus"], 1], 1.2, ["==", ["get", "transit"], 1], 3.5, 2], 14, ["case", ["==", ["get", "bus"], 1], 4.5, ["==", ["get", "transit"], 1], 8, 6]],
            "circle-color": "#fff",
            "circle-stroke-color": ["case", ["==", ["get", "bus"], 1], ["get", "warna"], ["==", ["get", "transit"], 1], "#1E2B45", ["get", "warna"]],
            "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 9, 1.2, 14, 2.5],
          } });
        p.addLayer({ id: "rute-stasiun", type: "circle", source: "rute-titik",
          paint: {
            "circle-radius": ["case", ["==", ["get", "ujung"], 1], 8, 5],
            "circle-color": ["case", ["==", ["get", "ujung"], 1], ["get", "warna"], "#fff"],
            "circle-stroke-color": ["case", ["==", ["get", "ujung"], 1], "#fff", ["get", "warna"]],
            "circle-stroke-width": 3,
          } });
        // pintu air: hijau normal, pink siaga (makin pekat makin tinggi)
        p.addLayer({ id: "cuaca-pintu", type: "circle", source: "cuaca-pintu",
          paint: {
            "circle-radius": ["interpolate", ["linear"], ["zoom"], 9, 3.5, 14, 7],
            "circle-color": ["match", ["get", "status"], 0, "#2fb37f", 3, "#ff9fb4", "#ff4d75"],
            "circle-stroke-color": "#fff", "circle-stroke-width": 2,
          } });
        p.addLayer({ id: "cuaca-pintu-label", type: "symbol", source: "cuaca-pintu", minzoom: 11.5,
          layout: { "text-field": ["concat", ["get", "nama"], "\n", ["to-string", ["get", "tinggi"]], " cm"], "text-font": ["Noto Sans Bold"], "text-size": 11,
            "text-offset": [0, 1.1], "text-anchor": "top", "text-optional": true, "text-max-width": 10 },
          paint: { "text-color": "#5d6b85", "text-halo-color": "#fff", "text-halo-width": 1.6 } });
        p.addLayer({ id: "stasiun-pilih", type: "circle", source: "stasiun", filter: ["==", ["get", "id"], ""],
          paint: { "circle-radius": 12, "circle-color": "rgba(255,107,139,.18)", "circle-stroke-color": "#FF6B8B", "circle-stroke-width": 3 } });

        p.addLayer({ id: "stasiun-label", type: "symbol", source: "stasiun",
          minzoom: 11,
          layout: {
            // nama halte baru muncul saat zoom dekat, supaya tidak menutupi nama stasiun
            "text-field": ["step", ["zoom"], ["case", ["==", ["get", "bus"], 1], "", ["get", "nama"]], 14, ["get", "nama"]], "text-font": ["Noto Sans Bold"],
            "text-size": ["interpolate", ["linear"], ["zoom"], 11, 10, 15, 13],
            "text-offset": [0, 1.1], "text-anchor": "top", "text-optional": true, "text-max-width": 9,
            "symbol-sort-key": ["+", ["-", 1, ["get", "transit"]], ["*", 2, ["get", "bus"]]],
          },
          paint: { "text-color": "#1E2B45", "text-halo-color": "#fff", "text-halo-width": 1.6 } });
        p.addLayer({ id: "rute-label", type: "symbol", source: "rute-titik",
          layout: {
            "text-field": ["get", "nama"], "text-font": ["Noto Sans Bold"], "text-size": 12,
            "text-offset": [0, 1.2], "text-anchor": "top", "text-optional": true, "text-max-width": 9,
            "symbol-sort-key": ["-", 1, ["get", "ujung"]],
          },
          paint: { "text-color": "#1E2B45", "text-halo-color": "#fff", "text-halo-width": 2 } });

        p.addLayer({ id: "titik", type: "circle", source: "titik",
          paint: {
            "circle-radius": ["case", ["==", ["get", "jenis"], "saya"], 8, 9],
            "circle-color": ["match", ["get", "jenis"], "asal", "#4A9FF5", "tujuan", "#FF6B8B", "#4A9FF5"],
            "circle-stroke-color": "#fff", "circle-stroke-width": 3,
          } });

        const klik = (e: MapLayerMouseEvent) => {
          const id = e.features?.[0]?.properties?.id as string | undefined;
          if (id) terbaru.current.onStasiun(id);
        };
        for (const lapis of ["stasiun-titik", "rute-stasiun", "stasiun-label"]) {
          p.on("click", lapis, klik);
          p.on("mouseenter", lapis, () => { p.getCanvas().style.cursor = "pointer"; });
          p.on("mouseleave", lapis, () => { p.getCanvas().style.cursor = ""; });
        }
        siap.current = true;
        terapkan(true);
        terbaru.current.onSiap?.(p);
      });
    })();
    return () => { batal = true; peta.current?.remove(); peta.current = null; siap.current = false; };
  }, []);

  const sebelumnya = useRef<{ fokus: string | null; rute: Rute | null; stasiun: string | null; pusat: number }>({ fokus: null, rute: null, stasiun: null, pusat: 0 });
  const cuacaLalu = useRef<DataCuaca | null | undefined>(undefined);

  function terapkan(awal = false) {
    const p = peta.current;
    if (!p || !siap.current) return;
    const { fokusJalur, rute, stasiunPilih, titikAsal, titikTujuan, posisiku, padding, lapisan = "semua", pusatkanKe = 0 } = terbaru.current;
    const lalu = sebelumnya.current;

    // Moda yang tampil: pilihan pengguna, ditambah jalur/stasiun yang sedang dilihat (dari halaman lain).
    const jf = fokusJalur ? jalurById(fokusJalur) : undefined;
    const sh = stasiunPilih ? stasiunById(stasiunPilih) : undefined;
    const semua = lapisan === "semua" || !!rute;
    const moda = new Set<Kelompok>(semua ? [] : [lapisan]);
    if (jf) moda.add(kelompok(jf.id));
    if (sh && !halte(sh)) for (const j of sh.jalur) moda.add(kelompok(j));
    // halte dipilih saat TJ tidak tampil: cukup rute bus yang lewat halte itu, bukan semua bus
    const jalurHalte = !semua && !moda.has("tj") && sh && halte(sh) ? sh.jalur : [];
    const saringGaris = semua ? null : ["any", ...[...moda].map((k) => ["==", ["get", "kelompok"], k]), ...(jalurHalte.length ? [["in", ["get", "jalur"], ["literal", jalurHalte]]] : [])];
    const saringTitik = semua ? null : ["any", ...[...moda].map((k) => ["in", `|${k}|`, ["get", "kelompokStr"]]), ...jalurHalte.map((j) => ["in", `|${j}|`, ["get", "jalurStr"]])];
    for (const id of ["jalur-tepi", "jalur-garis"]) p.setFilter(id, saringGaris as never);
    for (const id of ["stasiun-titik", "stasiun-label"]) p.setFilter(id, saringTitik as never);

    // redupkan jalur lain saat fokus satu jalur / ada rute
    const opJalur = rute ? 0.18 : fokusJalur ? ["case", ["==", ["get", "jalur"], fokusJalur], 1, 0.12] : 1;
    p.setPaintProperty("jalur-garis", "line-opacity", opJalur);
    p.setPaintProperty("jalur-tepi", "line-opacity", rute ? 0 : 1);
    const opStasiun = rute ? 0.25 : fokusJalur ? ["case", ["in", `|${fokusJalur}|`, ["get", "jalurStr"]], 1, 0.15] : 1;
    p.setPaintProperty("stasiun-titik", "circle-opacity", opStasiun);
    p.setPaintProperty("stasiun-titik", "circle-stroke-opacity", opStasiun);
    p.setLayoutProperty("stasiun-label", "visibility", rute ? "none" : "visible");
    p.setPaintProperty("stasiun-label", "text-opacity", fokusJalur && !rute ? ["case", ["in", `|${fokusJalur}|`, ["get", "jalurStr"]], 1, 0] : 1);
    p.setFilter("stasiun-pilih", ["==", ["get", "id"], stasiunPilih ?? ""]);

    // lapisan cuaca: ganti data hanya kalau datanya berubah (setData memicu pemrosesan ulang ubin)
    const cuaca = terbaru.current.cuaca ?? null;
    if (cuaca !== cuacaLalu.current) {
      const gc = cuaca ? geojsonCuaca(cuaca, Date.now()) : null;
      (p.getSource("cuaca-area") as GeoJSONSource).setData(gc?.area ?? kosong);
      (p.getSource("cuaca-pintu") as GeoJSONSource).setData(gc?.pintu ?? kosong);
      (p.getSource("cuaca-wilayah") as GeoJSONSource).setData(gc?.wilayah ?? kosong);
      cuacaLalu.current = cuaca;
    }

    const g = geojsonRute(rute);
    (p.getSource("rute") as GeoJSONSource).setData(g.garis);
    (p.getSource("rute-titik") as GeoJSONSource).setData(g.titik);
    const titik = [
      titikAsal && { type: "Feature" as const, properties: { jenis: "asal" }, geometry: { type: "Point" as const, coordinates: titikAsal } },
      titikTujuan && { type: "Feature" as const, properties: { jenis: "tujuan" }, geometry: { type: "Point" as const, coordinates: titikTujuan } },
      posisiku && { type: "Feature" as const, properties: { jenis: "saya" }, geometry: { type: "Point" as const, coordinates: posisiku } },
    ].filter(Boolean);
    (p.getSource("titik") as GeoJSONSource).setData({ type: "FeatureCollection", features: titik as never[] });

    // gerakkan kamera hanya kalau pilihan berubah
    const opsiKamera = { padding, duration: awal ? 0 : 700, maxZoom: 15 };
    if (posisiku && pusatkanKe !== lalu.pusat) {
      p.easeTo({ center: posisiku, zoom: Math.max(p.getZoom(), 14), padding, duration: 700 });
    } else if (awal && !rute && !stasiunPilih && !fokusJalur) {
      // tampilan awal: inti jaringan (tanpa ujung jauh Rangkasbitung) tetap terlihat di samping panel
      const b = batas(stasiunRel.filter((s) => s.lon > 106.55).map((s) => [s.lon, s.lat] as Koordinat));
      if (b) p.fitBounds(b, { ...opsiKamera, maxZoom: 12 });
    } else if (rute && rute !== lalu.rute) {
      const b = batas(rute.langkah.flatMap((l) => l.garis));
      if (b) p.fitBounds(b, opsiKamera);
    } else if (stasiunPilih && stasiunPilih !== lalu.stasiun) {
      const s = stasiunById(stasiunPilih);
      if (s) p.easeTo({ center: [s.lon, s.lat], zoom: Math.max(p.getZoom(), 13.5), padding, duration: 700 });
    } else if (fokusJalur && fokusJalur !== lalu.fokus) {
      const j = jalurById(fokusJalur);
      const b = j && batas(j.urutan.map((id) => { const s = stasiunById(id)!; return [s.lon, s.lat] as Koordinat; }));
      if (b) p.fitBounds(b, opsiKamera);
    }
    sebelumnya.current = { fokus: fokusJalur, rute, stasiun: stasiunPilih, pusat: posisiku ? pusatkanKe : lalu.pusat };
  }

  useEffect(() => { terapkan(); });

  return <div ref={wadah} className="peta" role="application" aria-label="Peta jalur KRL, MRT, LRT, dan TransJakarta Jabodetabek" />;
}
