// Caches only the app itself (never questions or answers) so pictogram topics work offline.
const CACHE = "hana-v14";
const SHELL = ["./", "knowledge.js", "rec-worklet.js", "icon.svg", "manifest.webmanifest", "einfach.html", "einfach.css", "skins.css", "einfach.js", "icon-slash.svg", "helfer.html", "helfer.js", "seal.js"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).pathname.startsWith("/api/")) return;
  // Network first (fresh content), cache as fallback (offline).
  e.respondWith(
    fetch(e.request).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request))
  );
});
