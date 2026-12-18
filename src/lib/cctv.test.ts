import { test } from "node:test";
import assert from "node:assert/strict";
import data from "@/data/cctv.json";
import { stasiunById } from "./jaringan";
import { cctvStasiun, urlKemenhub, urlSnapshot, urlEmbed } from "./cctv";

test("cctvStasiun: Manggarai KRL & LRT berbagi kamera jalan", () => {
  const k = cctvStasiun("krl-manggarai")!;
  assert.equal(k.kemenhub.length, 4);
  assert.ok(k.jalan.length >= 1);
  assert.deepEqual(cctvStasiun("lrtj-manggarai")!.jalan, k.jalan);
  assert.deepEqual(cctvStasiun("lrtj-manggarai")!.kemenhub, []);
});

test("cctvStasiun: stasiun tanpa kamera → null", () => {
  assert.equal(cctvStasiun("krl-bogor"), null);
  assert.equal(cctvStasiun("tidak-ada"), null);
});

test("cctv.json: semua id ada di jaringan, url & kode valid", () => {
  for (const [id, v] of Object.entries(data as Record<string, { kemenhub?: string[]; jalan?: { nama: string; url: string }[] }>)) {
    assert.ok(stasiunById(id), id);
    for (const j of v.jalan ?? []) {
      assert.match(j.url, /^https:\/\/dki-jkt\.balitower\.co\.id:7028\/[^/]+$/);
      assert.ok(j.nama.trim());
    }
    for (const k of v.kemenhub ?? []) assert.match(k, /^[A-Za-z-]+-\d{3}$/);
  }
});

test("url pembantu", () => {
  assert.equal(urlKemenhub("Manggarai-102"), "https://cctv-stasiun.kemenhub.go.id/stream.html?src=Manggarai-102");
  assert.equal(urlSnapshot("https://x/k", 123), "https://x/k/preview.jpg?t=123");
  assert.equal(urlEmbed("https://x/k"), "https://x/k/embed.html");
});
