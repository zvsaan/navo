import { test } from "node:test";
import assert from "node:assert/strict";
import data from "@/data/layanan.json";
import { LAYANAN, skemaLayanan, keMenit } from "./layanan";
import { jaringan } from "./jaringan";

const salin = () => structuredClone(data) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

test("layanan.json valid dan mencakup semua jalur di peta", () => {
  for (const j of jaringan.jalur) assert.ok(LAYANAN.jalur[j.id], `jalur ${j.id} belum ada di layanan.json`);
});

test("salah ketik di layanan.json ditolak", () => {
  const jamSalah = salin();
  jamSalah.jalur["mrt-ns"].jam.mulai = "5.00";
  assert.equal(skemaLayanan.safeParse(jamSalah).success, false);

  const sumberSalah = salin();
  sumberSalah.perubahan[0].sumber = ["tidakAda"];
  assert.equal(skemaLayanan.safeParse(sumberSalah).success, false);

  const polaSalah = salin();
  polaSalah.jalur["krl-bogor"].frekuensi.jamSibuk = "pagi";
  assert.equal(skemaLayanan.safeParse(polaSalah).success, false);
});

test("keMenit", () => {
  assert.equal(keMenit("05:30"), 330);
  assert.equal(keMenit("24:00"), 1440);
});
