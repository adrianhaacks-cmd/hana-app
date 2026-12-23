// Builds Hana as an installable phone app (PWA) into app/: static files, for any HTTPS host (e.g. GitHub Pages).
//   node build-app.mjs            -> app/  (New Roots, standard look)
//
// What makes this version different:
//  - Everything runs on the phone. A Content-Security-Policy forbids every network request (connect-src 'none'),
//    every outside script, style, font and image. The browser itself enforces it: Hana cannot send anything.
//  - No cookies, no analytics, no accounts. Only the chosen voice number is remembered on the device.
//  - Works offline after the first start: every file is stored on the phone (service worker, cache-first).
//  - Fonts are part of the app (no font service). Help without a server: the card for a trusted adult.
import "./build-knowledge.mjs";
import fs from "node:fs";
import crypto from "node:crypto";

const root = new URL("./", import.meta.url);
const read = (f) => fs.readFileSync(new URL(f, root), "utf8");
const OUT = new URL("app/", root);
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(new URL("fonts/", OUT), { recursive: true });
fs.mkdirSync(new URL("icons/", OUT), { recursive: true });
const write = (f, data) => fs.writeFileSync(new URL(f, OUT), data);
const copy = (from, to = from) => fs.copyFileSync(new URL(from, root), new URL(to, OUT));

const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "media-src 'none'",
  "connect-src 'none'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

// ---------- page ----------
let html = read("public/einfach.html")
  .replace('<html lang="en" data-skin="einfach">', '<html lang="en" data-skin="standard" data-mode="app">')
  .replace('<span class="wm">slashsociety</span>', '<span class="wm">New Roots</span>')
  .replace('<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta http-equiv="Content-Security-Policy" content="${CSP}">
  <meta name="referrer" content="no-referrer">
  <meta name="format-detection" content="telephone=no">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="default">
  <meta name="apple-mobile-web-app-title" content="Hana">`)
  .replace('<link rel="icon" href="icon.svg">', '<link rel="icon" href="icon.svg">\n  <link rel="apple-touch-icon" href="icons/apple-touch-icon.png">')
  .replace('<link rel="stylesheet" href="einfach.css">\n  <link rel="stylesheet" href="skins.css">',
    '<link rel="stylesheet" href="app.css">\n  <link rel="modulepreload" href="knowledge.js">\n  <link rel="modulepreload" href="seal.js">')
  .replace('data-hear="welcome howTo"', 'data-hear="welcome"');
for (const must of ['data-mode="app"', "Content-Security-Policy", "app.css", "apple-touch-icon", 'data-hear="welcome"', "New Roots"])
  if (!html.includes(must)) throw new Error("build-app: page template changed, missing " + must);
if (/\sstyle="/.test(html)) throw new Error("build-app: inline style attribute would break the CSP");
write("index.html", html);

// ---------- styles: own fonts + engine + skins + phone extras ----------
const appCss = `
/* Phone app: no free questions (they need a server), so no microphone or typing; room for the notch. */
[data-mode="app"] [data-mic], [data-mode="app"] [data-write], [data-mode="app"] #typeForm, [data-mode="app"] .howto, [data-mode="app"] .ask-row { display: none !important; }
[data-mode="app"] body { padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left); -webkit-user-select: none; user-select: none; }
[data-mode="app"] textarea, [data-mode="app"] input { -webkit-user-select: text; user-select: text; }
`;
write("app.css", read("public/fonts/fonts.css") + "\n" + read("public/einfach.css") + "\n" + read("public/skins.css") + appCss);
for (const f of fs.readdirSync(new URL("public/fonts/", root))) if (f.endsWith(".woff2")) copy(`public/fonts/${f}`, `fonts/${f}`);

// ---------- code ----------
copy("public/einfach.js", "einfach.js");
copy("public/knowledge.js", "knowledge.js");
copy("public/seal.js", "seal.js");
copy("public/icon.svg", "icon.svg");
for (const f of fs.readdirSync(new URL("public/app-icons/", root))) copy(`public/app-icons/${f}`, `icons/${f}`);

// ---------- manifest ----------
write("manifest.webmanifest", JSON.stringify({
  id: "./",
  name: "Hana",
  short_name: "Hana",
  description: "Fragen zu Periode und Körper, in 25 Sprachen, vorgelesen. Anonym. Alles bleibt auf dem Handy.",
  start_url: "./",
  scope: "./",
  display: "standalone",
  orientation: "portrait",
  background_color: "#F8F7FA",
  theme_color: "#F8F7FA",
  icons: [
    { src: "icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    { src: "icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ],
}, null, 2));

// ---------- service worker: every file, cache-first, versioned by content ----------
const files = [];
const walk = (dir, base = "") => {
  for (const e of fs.readdirSync(new URL(dir, OUT), { withFileTypes: true })) {
    if (e.isDirectory()) walk(`${dir}${e.name}/`, `${base}${e.name}/`);
    else files.push(base + e.name);
  }
};
walk("");
const hash = crypto.createHash("sha256");
for (const f of files.sort()) hash.update(f).update(fs.readFileSync(new URL(f, OUT)));
const VERSION = hash.digest("hex").slice(0, 12);
const precache = ["./", ...files.filter((f) => f !== "index.html")];
write("sw.js", `// Hana on the phone: every file is kept on the device, so Hana opens instantly and works without internet.
// Nothing she does is ever cached or sent: there is nothing to send (see the Content-Security-Policy).
const CACHE = "hana-app-${VERSION}";
const FILES = ${JSON.stringify(precache)};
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
`);
write(".nojekyll", "");
const size = files.reduce((n, f) => n + fs.statSync(new URL(f, OUT)).size, 0);
console.log(`app/: ${files.length + 1} files, ${(size / 1024).toFixed(0)} KB, version ${VERSION}`);
