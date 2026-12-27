import { test } from "node:test";
import assert from "node:assert/strict";
import { buatPembatas, ipKlien } from "./batas-laju";

test("buatPembatas membatasi permintaan dalam jendela waktu lalu membuka lagi setelah kedaluwarsa", () => {
  const cek = buatPembatas(2, 60_000);
  const t0 = 1_000_000;
  assert.deepEqual(cek("1.2.3.4", t0), { boleh: true, sisa: 1, cobaLagiDetik: 0 });
  assert.deepEqual(cek("1.2.3.4", t0 + 1000), { boleh: true, sisa: 0, cobaLagiDetik: 0 });
  const tolak = cek("1.2.3.4", t0 + 2000);
  assert.equal(tolak.boleh, false);
  assert.equal(tolak.cobaLagiDetik, 58);
  // IP lain tetap boleh
  assert.equal(cek("5.6.7.8", t0 + 2000).boleh, true);
  // Setelah jendela lewat, boleh lagi
  assert.equal(cek("1.2.3.4", t0 + 61_000).boleh, true);
});

test("ipKlien memprioritaskan cf-connecting-ip lalu x-forwarded-for", () => {
  const r1 = new Request("https://navo.fauzyy.my.id/api/tanya", {
    headers: { "cf-connecting-ip": "118.99.1.2", "x-forwarded-for": "10.0.0.1, 10.0.0.2" },
  });
  assert.equal(ipKlien(r1), "118.99.1.2");
  const r2 = new Request("https://navo.fauzyy.my.id/api/tanya", {
    headers: { "x-forwarded-for": "103.10.20.30, 127.0.0.1" },
  });
  assert.equal(ipKlien(r2), "103.10.20.30");
});
