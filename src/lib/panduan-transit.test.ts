import { test } from "node:test";
import assert from "node:assert/strict";
import { PANDUAN_HUB, panduanPindah, panduanStasiun } from "./panduan-transit";
import { jalurById, stasiunById } from "./jaringan";

test("semua id stasiun dan jalur di PANDUAN_HUB valid di jaringan.json", () => {
  assert.ok(PANDUAN_HUB.length >= 8);
  for (const h of PANDUAN_HUB) {
    for (const sid of h.stasiun) assert.ok(stasiunById(sid), `${h.id}: stasiun "${sid}" tidak ada di jaringan`);
    for (const p of h.peron) {
      for (const jid of p.jalur ?? []) assert.ok(jalurById(jid), `${h.id}: jalur "${jid}" tidak ada di jaringan`);
    }
    for (const t of h.pindah) {
      for (const jid of [...(t.dari ?? []), ...(t.ke ?? [])]) assert.ok(jalurById(jid), `${h.id}: jalur pindah "${jid}" tidak ada di jaringan`);
    }
  }
});

test("panduanStasiun & panduanPindah memberi petunjuk spesifik per simpul", () => {
  assert.equal(panduanStasiun("krl-manggarai")?.id, "manggarai");
  assert.equal(panduanStasiun("mrt-asean-headquarters")?.id, "csw-asean");
  assert.equal(panduanStasiun("krl-bogor"), null);

  const mri = panduanPindah("krl-manggarai", "krl-manggarai", "krl-bogor", "krl-cikarang");
  assert.ok(mri && /Peron 6–7/i.test(mri.teks), mri?.teks);

  const csw = panduanPindah("mrt-asean-headquarters", "tj-csw-1", "mrt-ns", "tj-13");
  assert.ok(csw && /Lantai 5/i.test(csw.teks), csw?.teks);

  const da = panduanPindah("mrt-dukuh-atas-bni", "krl-sudirman", "mrt-ns", "krl-cikarang");
  assert.ok(da && /Terowongan Kendal/i.test(da.teks), da?.teks);

  const cw = panduanPindah("krl-cawang", "lrtjbd-cikoko", "krl-bogor", "lrt-cibubur");
  assert.ok(cw && /JPO/i.test(cw.teks), cw?.teks);
});
