// Service worker: aplikasi tetap terbuka saat sinyal jelek (di stasiun/terowongan).
// Halaman & aset dari jaringan dulu, cadangan dari cache. Ubin peta disimpan secukupnya.
const VERSI = "navo-v2";
const UBIN = "navo-ubin-v1";
const MAKS_UBIN = 1500;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSI).then((c) => c.addAll(["/"])).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((k) => Promise.all(k.filter((x) => x !== VERSI && x !== UBIN).map((x) => caches.delete(x))))
      .then(() => self.clients.claim())
  );
});

async function rapikanUbin() {
  const c = await caches.open(UBIN);
  const k = await c.keys();
  for (const r of k.slice(0, Math.max(0, k.length - MAKS_UBIN))) await c.delete(r);
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // ubin, font, & gaya peta OpenFreeMap: cache dulu (jarang berubah)
  if (url.hostname === "tiles.openfreemap.org") {
    e.respondWith(
      caches.open(UBIN).then(async (c) => {
        const ada = await c.match(req);
        if (ada) return ada;
        const res = await fetch(req);
        if (res.ok) { c.put(req, res.clone()); if (Math.random() < 0.05) rapikanUbin(); }
        return res;
      })
    );
    return;
  }
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  // aset build (nama berisi hash): cache dulu
  if (url.pathname.startsWith("/_next/static/")) {
    e.respondWith(caches.open(VERSI).then(async (c) => (await c.match(req)) || fetch(req).then((res) => { if (res.ok) c.put(req, res.clone()); return res; })));
    return;
  }
  // halaman & lainnya: jaringan dulu, cadangan cache
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok && (req.mode === "navigate" || url.pathname.startsWith("/icon"))) { const salin = res.clone(); caches.open(VERSI).then((c) => c.put(req, salin)); }
        return res;
      })
      .catch(async () => (await caches.match(req)) || (req.mode === "navigate" ? caches.match("/") : Response.error()))
  );
});
