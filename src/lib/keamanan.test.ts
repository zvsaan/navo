import { test } from "node:test";
import assert from "node:assert/strict";
import { asalSah, endpointPushSah } from "./keamanan";

test("endpointPushSah hanya mengizinkan domain Web Push browser resmi dan menolak SSRF", () => {
  // Valid
  assert.equal(endpointPushSah("https://fcm.googleapis.com/fcm/send/abc123"), true);
  assert.equal(endpointPushSah("https://web.push.apple.com/QABCD1234"), true);
  assert.equal(endpointPushSah("https://updates.push.services.mozilla.com/wpush/v2/xyz"), true);
  assert.equal(endpointPushSah("https://wns2-sg2p.notify.windows.com/w/?token=abc"), true);

  // Ditolak (SSRF / non-HTTPS / port aneh / domain sembarang / IP internal)
  assert.equal(endpointPushSah("http://fcm.googleapis.com/fcm/send/abc"), false);
  assert.equal(endpointPushSah("https://127.0.0.1:3350/api/masuk"), false);
  assert.equal(endpointPushSah("https://169.254.169.254/latest/meta-data/"), false);
  assert.equal(endpointPushSah("https://localhost/admin"), false);
  assert.equal(endpointPushSah("https://evil.example.com/steal"), false);
  assert.equal(endpointPushSah("https://fcm.googleapis.com.evil.com/x"), false);
  assert.equal(endpointPushSah("https://fcm.googleapis.com:8443/x"), false);
  assert.equal(endpointPushSah("https://user:pass@fcm.googleapis.com/x"), false);
});

test("asalSah menerima permintaan same-origin dan menolak origin lintas situs", () => {
  const sama = new Request("https://navo.fauzyy.my.id/api/notif", {
    method: "POST",
    headers: { host: "navo.fauzyy.my.id", origin: "https://navo.fauzyy.my.id" },
  });
  assert.equal(asalSah(sama), true);

  const proxy = new Request("http://127.0.0.1:3350/api/notif", {
    method: "POST",
    headers: { "x-forwarded-host": "navo.fauzyy.my.id", origin: "https://navo.fauzyy.my.id" },
  });
  assert.equal(asalSah(proxy), true);

  const jahat = new Request("https://navo.fauzyy.my.id/api/notif", {
    method: "POST",
    headers: { host: "navo.fauzyy.my.id", origin: "https://situs-palsu.example" },
  });
  assert.equal(asalSah(jahat), false);
});
