import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  batasGeometri,
  cariFiturWilayah,
  dalamGeometri,
  geojsonLabelWilayah,
  ringkasWilayah,
  type DataWilayah,
  type GeometriWilayah,
  type KoleksiWilayah,
} from "./wilayah";

const bacaGeojson = (nama: string): KoleksiWilayah =>
  JSON.parse(fs.readFileSync(path.resolve("public/data", nama), "utf8"));

describe("geometri wilayah", () => {
  const kotakBerlubang: GeometriWilayah = {
    type: "Polygon",
    coordinates: [
      [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]],
      [[3, 3], [7, 3], [7, 7], [3, 7], [3, 3]],
    ],
  };

  it("mendeteksi titik di dalam poligon dan mengecualikan lubang/enklave", () => {
    assert.equal(dalamGeometri(1, 1, kotakBerlubang), true);
    assert.equal(dalamGeometri(5, 5, kotakBerlubang), false);
    assert.equal(dalamGeometri(12, 5, kotakBerlubang), false);
  });

  it("menghitung batas geometri dengan tepat", () => {
    assert.deepEqual(batasGeometri(kotakBerlubang), [[0, 0], [10, 10]]);
  });
});

describe("data GeoJSON batas wilayah Jabodetabek", () => {
  const data: DataWilayah = {
    kota: bacaGeojson("wilayah-kota.geojson"),
    kecamatan: bacaGeojson("wilayah-kecamatan.geojson"),
  };

  it("memuat 14 kota/kabupaten inti termasuk 5 kota DKI & kota penyangga", () => {
    assert.equal(data.kota.features.length, 14);
    const ids = new Set(data.kota.features.map((f) => f.properties.id));
    for (const wajib of ["jakpus", "jakut", "jakbar", "jaksel", "jaktim", "tangerang", "tangsel", "depok", "bekasi", "bogor"]) {
      assert.ok(ids.has(wajib), `Wilayah ${wajib} harus ada`);
    }
  });

  it("memuat lebih dari 100 kecamatan dengan kota induk & titik label yang valid", () => {
    assert.ok(data.kecamatan.features.length >= 140);
    for (const f of [...data.kota.features, ...data.kecamatan.features]) {
      assert.ok(f.properties.nama.length > 0);
      assert.ok(f.properties.warna.startsWith("#"));
      assert.ok(Number.isFinite(f.properties.labelLon) && Number.isFinite(f.properties.labelLat));
    }
  });

  it("menghasilkan koleksi titik label satu per wilayah", () => {
    const label = geojsonLabelWilayah(data.kota);
    assert.equal(label.features.length, data.kota.features.length);
    assert.equal(label.features[0].geometry.type, "Point");
  });

  it("menghitung stasiun dan jalur nyata di Jakarta Utara, Jakarta Timur, Tangerang, dan Kebayoran Baru", () => {
    for (const id of ["jakut", "jaktim", "tangerang", "jaksel"]) {
      const f = cariFiturWilayah(data, id);
      assert.ok(f, `Fitur ${id} tidak ditemukan`);
      const r = ringkasWilayah(f);
      assert.ok(r.stasiunRel > 0, `${id} harus punya stasiun rel`);
      assert.ok(r.jalur.length > 0, `${id} harus punya jalur`);
    }
    const kebBaru = cariFiturWilayah(data, "kec-jaksel-kebayoran-baru");
    assert.ok(kebBaru, "Kecamatan Kebayoran Baru harus ada");
    const rk = ringkasWilayah(kebBaru);
    assert.equal(rk.wilayah.indukNama, "Jakarta Selatan");
    assert.ok(rk.stasiunRel > 0 || rk.halteBus > 0, "Kebayoran Baru harus punya stasiun/halte");
  });
});
