// Riss funktioniert ohne Internet: alle Dateien liegen auf dem Gerät.
// Erst Netz, dann Vorrat: neue Versionen kommen sofort an. Löscht nur eigene, ältere Vorräte.
const CACHE = "riss-1";
const FILES = ["./", "app.css", "app.js", "config.js", "core.js", "demo.js", "paper.js", "scan-worker.js", "vendor/jsQR.js", "vendor/qrcode.js", "fonts/dela.woff2", "fonts/instrument.woff2", "fonts/caveat.woff2", "icons/icon.svg", "icons/icon-192.png", "manifest.webmanifest"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith("riss-") && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const old = () => c.match(e.request, { ignoreSearch: true });
    try { const r = await fetch(e.request, { signal: AbortSignal.timeout(3500) }); if (r.ok) c.put(e.request, r.clone()); return r; }
    catch { return (await old()) || (e.request.mode === "navigate" ? c.match("./") : Response.error()); }
  }));
});
