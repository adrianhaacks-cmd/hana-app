// Hana on the phone: every file is kept on the device, so Hana opens instantly and works without internet.
// Nothing she does is ever cached or sent: there is nothing to send (see the Content-Security-Policy).
const CACHE = "hana-app-f220fc148ebb";
const FILES = ["./","app.css","einfach.js","fonts/fraunces-latin-ext.woff2","fonts/fraunces-latin.woff2","fonts/fraunces-vietnamese.woff2","fonts/inter-latin-ext.woff2","fonts/inter-latin.woff2","fonts/inter-vietnamese.woff2","icon.svg","icons/apple-touch-icon.png","icons/icon-192.png","icons/icon-512.png","icons/maskable-512.png","knowledge.js","manifest.webmanifest","rec-worklet.js","seal.js"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  // Cache first: instant start. A new version arrives with the next update of this file.
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).catch(() => caches.match("./"))));
});
