// Zwei simulierte Handys: Foto machen, zerreißen, übergeben, wiedersehen. Der Lichtcode läuft dabei
// wirklich über Bildpixel: die "Kamera" des einen filmt den Bildschirm des anderen (schräg, unscharf, verrauscht).
// Aufruf: python3 -m http.server 8123 (in riss/), dann node test/two-phones.cjs [Ordner für Bilder] [Anzahl]
const { chromium } = require("playwright"), assert = require("node:assert");
const dir = process.argv[2], N = +(process.argv[3] || 2), url = "http://localhost:8123/";
global.window = {}; require("../demo.js"); const SVG = window.DEMO_SVG; delete global.window;
const fakeCam = (svg) => {
  const scene = new Image(); scene.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  const c = document.createElement("canvas"); c.width = 960; c.height = 720; const x = c.getContext("2d"); window.__img = null; window.__cam = c;
  const draw = () => {
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = "#6b5560"; x.fillRect(0, 0, 960, 720);
    if (window.__img) { x.filter = "blur(1.1px) brightness(.8)"; x.setTransform(0.98, 0.07, -0.05, 0.96, 480, 360); x.fillStyle = "#fff"; x.fillRect(-262, -262, 524, 524); x.imageSmoothingEnabled = false; x.drawImage(window.__img, -240, -240, 480, 480); x.imageSmoothingEnabled = true; x.filter = "none"; x.setTransform(1, 0, 0, 1, 0, 0); for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(${i % 2 ? 255 : 0},128,128,.25)`; x.fillRect(Math.random() * 960, Math.random() * 720, 2, 2); } }
    else if (scene.complete) { x.setTransform(-1, 0, 0, 1, 960, 0); x.drawImage(scene, 210, 0, 540, 720); x.setTransform(1, 0, 0, 1, 0, 0); }
    else { x.fillStyle = "#d9a07a"; x.beginPath(); x.ellipse(330, 380, 110, 150, 0, 0, 7); x.fill(); x.fillStyle = "#7a4a30"; x.beginPath(); x.ellipse(620, 370, 115, 155, 0, 0, 7); x.fill(); x.fillStyle = "#222"; [290, 365, 580, 660].forEach((a) => x.fillRect(a, 340, 18, 18)); x.fillRect(290, 440, 80, 12); x.fillRect(580, 440, 80, 12); }
  };
  setInterval(draw, 60); draw(); if (!navigator.mediaDevices) Object.defineProperty(navigator, "mediaDevices", { value: {} });
  navigator.mediaDevices.getUserMedia = async () => c.captureStream(25);
};
(async () => {
  const b = await chromium.launch(), errs = [];
  const phone = async (n) => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, locale: "de-DE", colorScheme: n % 2 ? "dark" : "light" }); await c.addInitScript(fakeCam, SVG); const p = await c.newPage(); p.on("pageerror", (e) => errs.push(e.message)); await p.goto(url); await p.waitForTimeout(500); return p; };
  const shot = async (p, n) => dir && p.screenshot({ path: `${dir}/${n}.png` });
  // filmt den QR-Code von a in die Kamera von b, bis done erfüllt ist
  const film = async (a, z, done) => { const t0 = Date.now(); for (let k = 1; k % 4 || !(await done()); k++) { if (Date.now() - t0 > 60000) throw new Error("Lichtcode kam nicht an"); const u = await a.evaluate(() => { const q = document.querySelector(".qr canvas"); if (!q) return; const m = document.createElement("canvas"); m.width = m.height = q.width / 6; m.getContext("2d").drawImage(q, 0, 0, m.width, m.width); return m.toDataURL(); }); if (u) await z.evaluate(async (u) => { const i = new Image(); i.src = u; await i.decode(); window.__img = i; }, u); await z.waitForTimeout(45); } await z.evaluate(() => (window.__img = null)); return ((Date.now() - t0) / 1000).toFixed(1) + " s"; };
  const recs = (p) => p.evaluate(() => new Promise((ok) => { const r = indexedDB.open("riss", 1); r.onsuccess = () => { const q = r.result.transaction("risse").objectStore("risse").getAll(); q.onsuccess = () => ok(q.result.map((x) => ({ id: x.id, mine: x.mine, whole: x.whole, have: x.have.map((h) => h.i), bytes: x.have.map((h) => h.jpg.length), pending: x.pending }))); }; }));
  const rip = async (p, vert) => { const c = await p.locator("canvas.stage").boundingBox(), cx = c.x + c.width / 2, cy = c.y + c.height / 2; for (let k = 0; k < 2; k++) { const y0 = c.y + 5, y1 = c.y + c.height - 2; if (vert) { await p.mouse.move(cx, y0); await p.mouse.down(); for (let i = 0; i <= 40; i++) { await p.mouse.move(cx + Math.sin(i / 6) * 14, y0 + ((y1 - y0) * i) / 40); await p.waitForTimeout(8); } } else { await p.mouse.move(8, cy); await p.mouse.down(); for (let i = 0; i <= 40; i++) { await p.mouse.move(8 + (374 * i) / 40, cy + Math.sin(i / 5) * 12); await p.waitForTimeout(8); } } await p.mouse.up(); break; } };

  const A = await phone(0), others = []; for (let i = 1; i < N; i++) others.push(await phone(i));
  await A.click("[data-do=skip]"); await A.waitForTimeout(700); if (N !== 2) await A.click(`[data-n="${N}"]`); await shot(A, "k1-kamera");
  await A.click("[data-do=shoot]"); await A.waitForSelector("canvas.stage"); await A.waitForTimeout(900); await shot(A, "k2-reissen");
  for (let i = 1; i < N; i++) { await rip(A, i % 2 === 1); await A.waitForTimeout(700); if (i === 1 && N > 2) await shot(A, "k2b-zweiter-riss"); }
  await A.waitForSelector(".table"); await A.waitForTimeout(700); await shot(A, "k3-waehlen");
  const t = await A.locator(".table").boundingBox(); await A.mouse.click(t.x + t.width * 0.27, t.y + t.height * 0.3);
  await A.waitForSelector("#note"); for (let i = 1; i < N; i++) await A.locator(`input[id^=n]`).nth(i - 1).fill(["Lea", "Tom", "Mia"][i - 1]); await A.fill("#me", "Jo"); await A.fill("#note", "Beim nächsten Mal zahle ich."); await shot(A, "k4-namen");
  await A.click("[data-do=go]"); await A.waitForTimeout(300); await shot(A, "k5-oeffnen");
  for (const p of others) {
    await A.click("[data-do=go]"); await p.evaluate(() => (location.hash = "#scan")); await p.waitForTimeout(500); if (p === others[0]) { await shot(A, "k6-uebergabe"); }
    console.log("Übergabe:", await film(A, p, () => p.evaluate(() => !!document.querySelector("[data-do=see]")))); await shot(p, "k7-angekommen"); await p.click("[data-do=see]"); await p.waitForTimeout(3000); if (p === others[0]) await shot(p, "k8-deinstueck");
    await A.click("[data-do=done]"); await A.waitForTimeout(250); await A.click("[data-do=yes]"); await A.waitForTimeout(400);
  }
  let ra = (await recs(A))[0]; console.log("Jo hat:", ra); assert.equal(ra.have.length, 1, "Jo darf nur noch das eigene Stück haben"); for (const p of others) assert.equal((await recs(p))[0].have.length, 1);
  await A.waitForTimeout(2800); await shot(A, "k9-behalten"); await A.click("[data-do=story]"); await A.waitForSelector("#sheet img"); await A.waitForTimeout(300);
  if (dir) require("fs").writeFileSync(dir + "/story-halb.jpg", Buffer.from(await A.evaluate(async () => { const b = await (await fetch(document.querySelector("#sheet img").src)).blob(); return [...new Uint8Array(await b.arrayBuffer())]; })));
  // 43 Tage vergehen
  for (const p of [A, ...others]) { await p.evaluate(() => new Promise((ok) => { const r = indexedDB.open("riss", 1); r.onsuccess = () => { const s = r.result.transaction("risse", "readwrite").objectStore("risse"), q = s.getAll(); q.onsuccess = () => { const x = q.result[0]; x.created -= 43 * 864e5; s.put(x).onsuccess = ok; }; }; })); await p.goto(url); await p.waitForTimeout(700); }
  await shot(A, "l1-wand"); await A.click(".pin"); await A.waitForTimeout(500); await shot(A, "l2-stueck"); await A.click("[data-do=flip]"); await A.waitForTimeout(700); await shot(A, "l3-rueckseite");
  await A.click("[data-do=meet]"); await A.waitForTimeout(500); await shot(A, "l4-wiedersehen");
  const full = (p) => async () => { const r = (await recs(p))[0]; return r.have.length === N; };
  // Kette: jeder liest von allen, die schon da sind, dann bekommt Jo alles
  const [first, ...rest] = others; await first.click("[data-do=scan]"); await first.waitForTimeout(300);
  console.log("Wiedersehen hin:", await film(A, first, async () => (await recs(first))[0].have.length === 2)); await first.waitForTimeout(400); await shot(first, "l5-jetzt-du");
  for (const p of rest) { await p.click("[data-do=scan]"); await p.waitForTimeout(300); console.log("weiter:", await film(first, p, async () => (await recs(p))[0].have.length === 3)); }
  const last = rest.length ? rest[rest.length - 1] : first; await last.waitForTimeout(300); console.log("Wiedersehen zurück:", await film(last, A, full(A)));
  if (N > 2) { await A.waitForTimeout(400); console.log("an Lea:", await film(A, first, full(first))); }
  if (await A.locator("[data-do=fin]").count()) await A.click("[data-do=fin]");
  await A.waitForTimeout(1500); await shot(A, "m0-kurz-davor"); await A.waitForSelector(".over", { timeout: 15000 }); await A.waitForTimeout(900); await shot(A, "m1-ganz"); ra = (await recs(A))[0]; assert.ok(ra.whole);
  if (N === 2) {
    await first.click("[data-do=fin]"); await first.waitForSelector(".over", { timeout: 15000 }); await first.waitForTimeout(900); await shot(first, "m1b-lea");
    await A.click("[data-do=video]"); await A.waitForSelector("#sheet video", { timeout: 40000 }); const v = await A.evaluate(async () => { const b = await (await fetch(document.querySelector("#sheet video").src)).blob(); return { type: b.type, a: [...new Uint8Array(await b.arrayBuffer())] }; }); console.log("Video:", v.type, (v.a.length / 1e6).toFixed(1), "MB"); assert.ok(v.a.length > 50000); if (dir) require("fs").writeFileSync(dir + "/clip." + v.type.split("/")[1], Buffer.from(v.a));
  }
  await A.goto(url); await A.waitForTimeout(700); await shot(A, "m2-wand"); await A.click("[data-do=fair]"); await A.waitForTimeout(300); await shot(A, "m3-fair");
  console.log(errs.length ? "FEHLER: " + errs.join(" | ") : "keine Skriptfehler"); assert.equal(errs.length, 0); await b.close(); console.log("OK");
})().catch((e) => { console.error("ABBRUCH", e.message); process.exit(1); });
