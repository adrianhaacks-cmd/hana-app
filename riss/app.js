// Riss – Ablauf und Bildschirme. Kein Server, kein Konto: alles liegt in IndexedDB auf diesem Handy.
(function () {
  "use strict";
  const { W, H, measure, inside, split, pack, unpack, Sender, Receiver, days } = Core;
  const { cv, drawPiece, pieceCanvas, cutPiece, sheets, forget, blurred, develop, drawJoin, Ripper, Sound, tornLine, calm, clamp, ease, PAPER, GOLD, OX, PINK } = Paper;
  const $ = (q, el = document) => el.querySelector(q), app = $("#app"), sheet = $("#sheet");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const mem = { get(k) { try { return localStorage.getItem("riss." + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem("riss." + k, v); } catch {} } };
  let de = (mem.get("lang") || (navigator.language || "de").slice(0, 2)) === "de";
  const L = (a, b) => (de ? a : b);
  const NOWHERE = () => L("jemand", "someone");

  // ---------- Speicher ----------
  const DB = (() => {
    const ram = new Map(); let dbp = null;
    const open = () => dbp || (dbp = new Promise((ok) => {
      try { const r = indexedDB.open("riss", 1); r.onupgradeneeded = () => r.result.createObjectStore("risse", { keyPath: "id" }); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => ok(null); } catch { ok(null); }
    }));
    const run = async (mode, fn) => { const db = await open(); if (!db) return null; return new Promise((ok, no) => { const t = db.transaction("risse", mode), q = fn(t.objectStore("risse")); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); };
    return {
      async all() { let a = null; try { a = await run("readonly", (s) => s.getAll()); } catch {} return (a || [...ram.values()]).sort((x, y) => y.created - x.created); },
      async put(r) { ram.set(r.id, r); forget(r.id); try { await run("readwrite", (s) => s.put(r)); return true; } catch { toast(L("Der Speicher ist voll. Bitte Platz schaffen.", "Storage is full. Please free some space.")); return false; } },
      async del(id) { ram.delete(id); forget(id); try { await run("readwrite", (s) => s.delete(id)); } catch {} },
      get: async (id) => (await DB.all()).find((r) => r.id === id)
    };
  })();

  // ---------- Kleinkram ----------
  let toastT; function toast(m) { const t = $("#toast"); t.textContent = m; t.className = "on"; clearTimeout(toastT); toastT = setTimeout(() => (t.className = ""), 3800); }
  const cleanup = []; let away = false, turn = 0; // turn: zählt Bildschirmwechsel, damit Langsames nichts Neueres überschreibt
  function view(html, { dark = false, home = false } = {}) {
    turn++; while (cleanup.length) try { cleanup.pop()(); } catch {}
    closeSheet(); document.body.classList.toggle("dark", dark); app.innerHTML = html;
    if (!home && !away) { away = true; try { history.pushState({ riss: 1 }, ""); } catch {} } if (home) away = false;
    return app.firstElementChild;
  }
  addEventListener("popstate", () => { if (location.hash === "#scan") return; if (!sheet.hidden) { closeSheet(); try { history.pushState({ riss: 1 }, ""); } catch {} } else home(); });
  function openSheet(html) { sheet.innerHTML = `<div class="paper" role="dialog" aria-modal="true">${html}</div>`; sheet.hidden = false; return sheet.firstElementChild; }
  function closeSheet() { sheet.hidden = true; sheet.innerHTML = ""; }
  sheet.addEventListener("click", (e) => { if (e.target === sheet && !sheet.dataset.stay) closeSheet(); });
  const on = (el, map) => el.addEventListener("click", (e) => { const b = e.target.closest("[data-do]"); if (b && el.contains(b) && map[b.dataset.do]) map[b.dataset.do](b); });
  const I = {
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>', back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4l-8 8 8 8"/></svg>',
    turn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9a8.5 8.5 0 0 1 15-2M20 3v5h-5M20 15a8.5 8.5 0 0 1-15 2M4 21v-5h5"/></svg>', pic: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 16l5-5 5 5 3-3 5 5"/><circle cx="16" cy="9" r="1.4"/></svg>',
    more: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10"/></svg>'
  };
  const bar = (title, how = "x") => `<div class="bar"><button class="icon" data-do="home" aria-label="${L("Zurück", "Back")}">${I[how]}</button><span class="t">${title}</span><span class="icon"></span></div>`;
  const complete = (r) => r.have.length === r.pieces.length;
  const others = (r) => r.names.map((n, i) => ({ n: n || NOWHERE(), i })).filter((o) => o.i !== r.mine);
  const list = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + L(" und ", " and ") + a[a.length - 1]);
  const missing = (r) => r.names.map((n, i) => ({ n: n || NOWHERE(), i })).filter((o) => !r.have.some((p) => p.i === o.i));
  const nDays = (n) => (n === 1 ? L("1 Tag", "1 day") : L(`${n} Tage`, `${n} days`));
  const date = (t) => new Date(t).toLocaleDateString(de ? "de-DE" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
  const loadSvg = async (s) => { const i = new Image(); i.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s); await i.decode(); return i; };
  const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (v) => "abcdefghijklmnopqrstuvwxyz234567"[v & 31]).join("");
  // Zählt Bild für Bild; hält auch durch, wenn der Tab kurz schläft
  function play(ms, step, end) { let t0 = 0, id, off = false; const f = (t) => { if (off) return; t0 = t0 || t; const p = Math.min(1, (t - t0) / ms); step(p); p < 1 ? (id = requestAnimationFrame(f)) : end && end(); }; id = requestAnimationFrame(f); const stop = () => { off = true; cancelAnimationFrame(id); }; cleanup.push(stop); return stop; }

  // Leinwand, die sich bei jeder Größenänderung selbst neu zeichnet
  function stage(c, draw) { let p = 0; const paint = () => { const r = c.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(r.width * dpr), h = Math.round(r.height * dpr); if (!w) return; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const x = c.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, r.width, r.height); draw(x, r.width, r.height, Math.min((r.width * 0.84) / W, (r.height * 0.95) / H), p); }; const ro = new ResizeObserver(paint); ro.observe(c); cleanup.push(() => ro.disconnect()); return { at(q) { p = q; paint(); }, stop() { ro.disconnect(); } }; }

  // ---------- Einstieg: erst erleben, dann erklären ----------
  let demoImg;
  async function getDemo() { if (!demoImg) { const i = await loadSvg(DEMO_SVG); demoImg = develop(i, 720, 960, "farbe"); } return demoImg; }
  async function hello() {
    const v = view(`<section class="view hero"><div class="bar"><span class="logo"><span>Ri</span><span>ss</span></span><button class="icon" data-do="fair" aria-label="${L("Über Riss", "About Riss")}">${I.more}</button></div>
      <canvas tabindex="0" role="img" aria-label="${L("Gezeichnetes Fotoautomaten-Bild von zwei Freunden. Mit dem Finger durchreißen, oder Eingabetaste drücken.", "Drawn photo booth picture of two friends. Tear it with your finger, or press Enter.")}"></canvas>
      <div class="copy"><h1>${L("Zerreiß mich.", "Tear me apart.")}</h1><p>${L("Zieh mit dem Finger mitten durchs Bild.", "Pull your finger right through the picture.")}</p><div><button class="btn text" data-do="skip" style="padding-left:0">${L("Gleich ein eigenes Foto machen", "Skip to your own photo")}</button></div></div></section>`, { home: true });
    const c = $("canvas", v), copy = $(".copy", v); let rec, hold;
    const acts = { fair, skip: () => camera(), start: () => camera(), scan: () => scan(), again: hello,
      async join() {
        copy.innerHTML = ""; const sh = await sheets(rec); let hit = false; if (hold) hold.stop(); hold = stage(c, (x, w, h, s, p) => drawJoin(x, rec, sh, w / 2, h / 2, s, p));
        play(calm.matches ? 60 : 3400, (p) => { hold.at(p); if (p > 0.54 && !hit) { hit = true; Sound.slam(); if (navigator.vibrate) navigator.vibrate([30, 40, 80]); } }, () => {
          copy.innerHTML = `<h2>${L("Ganz wird es nur, wenn ihr euch wiederseht.", "It only becomes whole when you meet again.")}</h2><div class="acts"><button class="btn" data-do="start">${L("Unser erster Riss", "Our first tear")}</button><button class="btn text" data-do="scan">${L("Ich will ein Stück abholen", "I’m here to pick up a piece")}</button></div>`;
        });
      } };
    on(v, acts);
    const img = await getDemo(); if (!v.isConnected) return;
    const rp = Ripper(c, { src: img, scale: 0.84, onStart: () => { $(".btn", copy)?.remove(); }, onBad: () => toast(L("Eher durch die Mitte.", "Closer to the middle.")), async onDone(rip) {
      const rips = [rip], pieces = split(rips, [[]], 0); rec = { id: "demo" + Date.now(), rips, pieces, names: ["", ""], have: await Promise.all([0, 1].map((i) => cutPiece(img, rips, pieces, i))) };
      const sh = await sheets(rec);
      // die fremde Hälfte fliegt davon, die eigene bleibt
      hold = stage(c, (x, w, h, s, p) => { const e = p * p; for (const q of sh) { x.save(); x.translate(w / 2, h / 2); x.scale(s, s); const g = q.i ? 90 + e * 900 : 90 * (1 - ease(p)); (rip.a ? x.translate(q.i ? e * 160 : 0, (q.i ? 1 : -1) * g) : x.translate((q.i ? 1 : -1) * g, q.i ? -e * 220 : 0)); x.rotate(q.i ? e * 0.5 : -0.035 * ease(p)); x.shadowColor = "rgba(61,7,24,.35)"; x.shadowBlur = 24; x.shadowOffsetY = 10; x.drawImage(q.torn, -W / 2, -H / 2); x.restore(); } });
      play(calm.matches ? 60 : 900, hold.at, () => { copy.innerHTML = `<h2>${L("Das hier behältst du.", "This part is yours.")}</h2><p>${L("Der Rest liegt jetzt auf dem Handy von jemandem, den du magst. Auf deinem gibt es ihn nicht mehr.", "The rest now lives on the phone of someone you like. It no longer exists on yours.")}</p><div class="acts"><button class="btn" data-do="join">${L("43 Tage später", "43 days later")}</button></div>`; });
    } });
    cleanup.push(rp.stop);
  }

  // ---------- Wand ----------
  function drawPin(c, rec, sh, px) {
    const k = px / W, dpr = Math.min(2, devicePixelRatio || 1); c.width = px * dpr; c.height = px * 1.3667 * dpr;
    const x = c.getContext("2d"); x.scale(dpr, dpr); x.translate(px * 0.05, px * 0.035); x.scale(k * 0.9, k * 0.9);
    if (rec.whole) return drawJoin(x, rec, sh, W / 2, H / 2, 1, 1);
    ghost(x, rec, getComputedStyle(document.body).getPropertyValue("color"));
    for (const q of sh) if (q.i === rec.mine || !rec.pending.includes(q.i)) { x.save(); x.shadowColor = "rgba(40,0,15,.4)"; x.shadowBlur = 14 * dpr; x.shadowOffsetY = 6 * dpr; x.drawImage(q.torn, 0, 0); x.restore(); }
  }
  // Wo etwas fehlt: gestrichelter Umriss und der Name von dem, der es hat
  function ghost(x, rec, col) {
    x.save(); x.strokeStyle = x.fillStyle = col; x.globalAlpha = 0.75; x.lineWidth = 5; x.setLineDash([17, 15]); x.lineCap = "round"; x.strokeRect(4, 4, W - 8, H - 8);
    x.globalAlpha = 1; x.textAlign = "center"; x.textBaseline = "middle";
    rec.names.forEach((n, i) => { if (i === rec.mine || (rec.have.some((p) => p.i === i) && !rec.pending.includes(i))) return; const m = measure(rec.rips, rec.pieces[i]), nm = n || "?"; let fs = 108; do { x.font = `700 ${fs}px Hand, cursive`; fs -= 6; } while (x.measureText(nm).width > m.box[2] * 0.78 && fs > 34); x.save(); x.translate(m.cx, m.cy); x.rotate(-0.09); x.fillText(nm, 0, 0); x.restore(); });
    x.restore();
  }
  async function home() {
    const t = turn, all = await DB.all(); if (t !== turn) return; if (!all.length) return hello();
    const open = all.filter((r) => !r.whole), v = view(`<section class="view wide"><div class="bar"><span class="logo"><span>Ri</span><span>ss</span></span><button class="icon" data-do="fair" aria-label="${L("Über Riss", "About Riss")}">${I.more}</button></div>
      <div class="wall${all.length < 3 ? " few" : ""}"><div class="lead"><h2>${open.length ? (open.length === 1 ? L("Ein Foto wartet auf ein Wiedersehen.", "One photo is waiting for a reunion.") : L(`${open.length} Fotos warten auf ein Wiedersehen.`, `${open.length} photos are waiting for a reunion.`)) : L("Alles wieder ganz.", "Everything is whole again.")}</h2></div>
      ${all.map((r, i) => `<button class="pin" data-do="one" data-id="${r.id}" style="--r:${((Core.hash(r.created | 0, 3) - 0.5) * 4).toFixed(1)}deg"><canvas></canvas><span><span class="hand">${esc(list(others(r).map((o) => o.n)))}</span><span class="small">${r.pending.length ? L("Noch nicht übergeben", "Not handed over yet") : r.whole ? L(`Ganz nach ${nDays(days(r.created, r.whole))}n`.replace("1 Tagn", "1 Tag"), `Whole after ${nDays(days(r.created, r.whole))}`) : L(`Seit ${nDays(days(r.created, Date.now()))}n getrennt`.replace("1 Tagn", "1 Tag"), `Apart for ${nDays(days(r.created, Date.now()))}`)}</span></span></button>`).join("")}</div>
      <div class="dock"><svg class="torn" viewBox="0 0 1200 30" preserveAspectRatio="none" aria-hidden="true"><path d="${tornLine(1200, 30, 77)}"/></svg><div class="in"><button class="btn line" data-do="scan">${L("Scannen", "Scan")}</button><button class="btn" data-do="new">${L("Neuer Riss", "New tear")}</button></div></div></section>`, { home: true });
    on(v, { fair, scan: () => scan(), new: () => camera(), one: async (b) => { const r = await DB.get(b.dataset.id); if (r) r.pending.length ? give(r) : one(r); } });
    await document.fonts.load("700 40px Hand").catch(() => {});
    for (const b of v.querySelectorAll(".pin")) { const r = all.find((q) => q.id === b.dataset.id); try { const sh = await sheets(r); if (!b.isConnected) return; drawPin($("canvas", b), r, sh, Math.min(320, b.clientWidth || 170)); } catch {} }
  }

  // ---------- Kamera ----------
  async function startCam(video, facing, ideal = 1280) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("none");
    const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: facing }, width: { ideal }, height: { ideal: ideal * 0.75 } } });
    video.srcObject = s; video.muted = true; video.playsInline = true; await video.play().catch(() => {}); return () => { s.getTracks().forEach((t) => t.stop()); video.srcObject = null; };
  }
  function camera() {
    let face = mem.get("face") || "user", look = mem.get("look") || "sw", n = 2, stop = null, busy = false;
    const v = view(`<section class="view cam"><div class="bar"><button class="icon" data-do="home" aria-label="${L("Zurück", "Back")}">${I.x}</button><span class="t"></span><button class="icon" data-do="turn" aria-label="${L("Kamera wechseln", "Switch camera")}">${I.turn}</button></div>
      <div class="finder"><div class="box"><video playsinline muted></video><div class="msg"><p>${L("Rückt zusammen.", "Get close together.")}</p><button class="btn" data-do="on">${L("Kamera an", "Camera on")}</button></div></div></div>
      <div class="ctl"><div class="pickrow"><span id="nl">${L("Zerreißen für", "Tear it for")}</span><div class="seg" role="group" aria-labelledby="nl">${[2, 3, 4, 5, 6].map((k) => `<button data-do="n" data-n="${k}">${k}</button>`).join("")}</div></div>
      <div class="row"><button class="icon" data-do="file" aria-label="${L("Foto aus der Galerie", "Photo from gallery")}">${I.pic}</button><button class="shut" data-do="shoot" aria-label="${L("Auslösen", "Take photo")}"></button><button class="btn text" data-do="look" style="min-width:76px;padding:8px 0"></button></div></div></section>`, { dark: true });
    const vid = $("video", v), msg = $(".msg", v), paint = () => { v.querySelectorAll("[data-n]").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.n === n)); $("[data-do=look]", v).textContent = look === "sw" ? L("Automat", "Booth") : L("Farbe", "Colour"); vid.style.filter = look === "sw" ? "grayscale(1) contrast(1.15)" : ""; vid.classList.toggle("mir", face === "user"); };
    const start = async () => { if (stop) stop(); stop = null; try { const s = await startCam(vid, face); if (!v.isConnected) return s(); stop = s; msg.hidden = true; } catch { msg.hidden = false; msg.innerHTML = `<p>${L("Hier komme ich nicht an die Kamera. Erlaube sie in den Einstellungen, oder nimm ein Foto aus der Galerie.", "I can’t reach the camera here. Allow it in your settings, or pick a photo from your gallery.")}</p><button class="btn" data-do="file">${L("Foto auswählen", "Choose photo")}</button>`; } };
    cleanup.push(() => stop && stop());
    const take = (src, w, h, mirror) => tear(develop(src, w, h, look, mirror), n);
    on(v, { home, on: () => { Sound.wake(); start(); }, turn: () => { face = face === "user" ? "environment" : "user"; mem.set("face", face); paint(); start(); }, look: () => { look = look === "sw" ? "farbe" : "sw"; mem.set("look", look); paint(); }, n: (b) => { n = +b.dataset.n; paint(); },
      file: () => pickFile("#file", async (f) => { const u = URL.createObjectURL(f), i = new Image(); i.src = u; try { await i.decode(); take(i, i.naturalWidth, i.naturalHeight, false); } catch { toast(L("Dieses Bild kann ich nicht öffnen.", "I can’t open this picture.")); } finally { URL.revokeObjectURL(u); } }),
      async shoot() {
        Sound.wake(); if (!stop) return start(); if (busy) return; busy = true;
        for (const k of [3, 2, 1]) { const c = document.createElement("div"); c.className = "count"; c.textContent = k; $(".box", v).append(c); Sound.tick(); await new Promise((r) => setTimeout(r, 750)); c.remove(); if (!v.isConnected) return; }
        const w = vid.videoWidth, h = vid.videoHeight; if (!w) { busy = false; return; }
        const c = cv(w, h); c.getContext("2d").drawImage(vid, 0, 0); Sound.shutter(); const f = document.createElement("div"); f.className = "flash"; document.body.append(f); setTimeout(() => f.remove(), 700); take(c, w, h, face === "user");
      } });
    paint(); start();
  }
  function pickFile(sel, cb) { const f = $(sel); f.value = ""; f.onchange = () => f.files[0] && cb(f.files[0]); f.click(); }

  // ---------- Reißen (unscharf: niemand sieht das ganze Foto) ----------
  function tear(img, n) {
    const fog = blurred(img); let rips = [], pieces = [[]], rp;
    const v = view(`<section class="view rip">${bar("")}<canvas class="stage" tabindex="0" role="img" aria-label="${L("Unscharfes Foto. Mit dem Finger durchreißen, oder Eingabetaste drücken.", "Blurred photo. Tear it with your finger, or press Enter.")}"></canvas><div class="copy"><h2></h2><p>${L("Unscharf mit Absicht. Klar siehst du gleich nur dein Stück.", "Blurry on purpose. You’ll only see your own piece clearly.")}</p></div></section>`);
    on(v, { home });
    const next = () => {
      const left = n - pieces.length, k = pieces.map((p, i) => [measure(rips, p).area, i]).sort((a, b) => b[0] - a[0])[0][1];
      $("h2", v).textContent = n === 2 ? L("Jetzt zerreißen.", "Now tear it.") : left === n - 1 ? L(`Zerreißt es in ${n} Stücke.`, `Tear it into ${n} pieces.`) : left === 1 ? L("Noch ein Riss.", "One more tear.") : L(`Noch ${left} Risse.`, `${left} more tears.`);
      rp = Ripper($("canvas", v), { src: rips.length ? pieceCanvas(rips, pieces[k], fog) : fog, rips, piece: pieces[k], onBad: () => toast(L("Zu schmal geworden. Noch mal, eher durch die Mitte.", "Too thin. Try again, closer to the middle.")), onDone(r) { rips = [...rips, r]; pieces = split(rips, pieces, k); rp.stop(); pieces.length < n ? next() : choose(img, fog, rips, pieces); } });
    };
    cleanup.push(() => rp.stop()); next();
  }
  function choose(img, fog, rips, pieces) {
    const v = view(`<section class="view rip">${bar("")}<div class="table"></div><div class="copy"><h2>${L("Welches ist deins?", "Which one is yours?")}</h2><p>${L("Tipp auf dein Stück.", "Tap your piece.")}</p></div></section>`), t = $(".table", v), r = t.getBoundingClientRect(), s = Math.min((r.width * 0.78) / W, (r.height * 0.86) / H), ox = (r.width - W * s) / 2, oy = (r.height - H * s) / 2, dpr = Math.min(2, devicePixelRatio || 1);
    on(v, { home });
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); let done = false;
    pieces.forEach((p, i) => {
      const m = measure(rips, p), dx = (m.cx - W / 2) * s * 0.22, dy = (m.cy - H / 2) * s * 0.2, b = document.createElement("div"); b.style.cssText = `position:absolute;left:${ox}px;top:${oy}px;transition:transform .5s cubic-bezier(.2,.9,.3,1.2),opacity .4s;transform:translate(0,0)`;
      const c = cv(W * s * dpr, H * s * dpr), x = c.getContext("2d"); c.style.cssText = `width:${W * s}px;height:${H * s}px;position:static;display:block`; x.scale(s * dpr, s * dpr); x.shadowColor = "rgba(61,7,24,.4)"; x.shadowBlur = 14 * dpr; x.shadowOffsetY = 5 * dpr; x.drawImage(pieceCanvas(rips, p, fog), 0, 0); b.append(c); t.append(b);
      requestAnimationFrame(() => requestAnimationFrame(() => (b.style.transform = `translate(${dx}px,${dy}px) rotate(${(i % 2 ? 1 : -1) * 1.6}deg)`)));
      b.dataset.i = i; b.piece = { m, dx, dy };
    });
    const pick = async (i) => {
      if (done) return; done = true; Sound.wake(); Sound.tick(); [...t.children].forEach((b) => { if (+b.dataset.i !== i) b.style.opacity = 0.25; });
      const have = await Promise.all(pieces.map((_, k) => cutPiece(img, rips, pieces, k)));
      details({ id: newId(), created: Date.now(), rips, pieces, names: pieces.map(() => ""), mine: i, have, unlock: 0, whole: 0, pending: pieces.map((_, k) => k).filter((k) => k !== i) }, () => { done = false; [...t.children].forEach((b) => (b.style.opacity = 1)); });
    };
    t.style.cursor = "pointer";
    t.addEventListener("click", (e) => { const q = t.getBoundingClientRect(); for (const b of t.children) { const { dx, dy } = b.piece, x = (e.clientX - q.left - ox - dx) / s, y = (e.clientY - q.top - oy - dy) / s; if (x > -20 && y > -20 && x < W + 20 && y < H + 20 && inside(rips, pieces[+b.dataset.i], x, y)) return pick(+b.dataset.i); } });
    // Tastatur: Ziffern wählen
    const key = (e) => { const i = +e.key - 1; if (sheet.hidden && pieces[i]) pick(i); }; addEventListener("keydown", key); cleanup.push(() => removeEventListener("keydown", key));
  }
  const nextNYE = () => { const d = new Date(), y = d.getFullYear() + (d.getMonth() === 11 ? 1 : 0); return new Date(y, 11, 31).getTime(); };
  function details(rec, cancel) {
    const o = others(rec), nye = nextNYE(), p = openSheet(`<h2>${o.length > 1 ? L("Wer bekommt den Rest?", "Who gets the rest?") : L("Wer bekommt den Rest?", "Who gets the rest?")}</h2>
      <div class="two">${o.map((q, k) => `<label>${o.length > 1 ? L(`Name ${k + 1}`, `Name ${k + 1}`) : L("Name", "Name")}<input type="text" id="n${q.i}" maxlength="24" autocomplete="off" placeholder="Lea"></label>`).join("")}<label>${L("Und du?", "And you?")}<input type="text" id="me" maxlength="24" autocomplete="given-name" value="${esc(mem.get("me") || "")}"></label></div>
      <label>${L("Schreib was hinten drauf", "Write something on the back")}<small>${L("Zu lesen gibt es das erst, wenn ihr euch wiederseht.", "It can only be read when you meet again.")}</small><textarea id="note" class="hand" maxlength="140"></textarea></label>
      <label>${L("Zusammenfügen geht", "It can be joined")}<select id="lock"><option value="0">${L("sobald ihr euch wiederseht", "as soon as you meet again")}</option><option value="30">${L("frühestens in 30 Tagen", "in 30 days at the earliest")}</option><option value="365">${L("frühestens in einem Jahr", "in one year at the earliest")}</option><option value="nye">${L("erst an Silvester ", "on New Year’s Eve ")}${new Date(nye).getFullYear()}</option></select></label>
      <button class="btn" data-do="go">${L("Stück übergeben", "Hand over the piece")}</button>`);
    sheet.dataset.stay = 1; const leave = () => { delete sheet.dataset.stay; };
    on(p, { async go() {
      const me = $("#me", p).value.trim(), lk = $("#lock", p).value; mem.set("me", me); rec.names[rec.mine] = me; o.forEach((q) => (rec.names[q.i] = $("#n" + q.i, p).value.trim()));
      const mid = new Date(); mid.setHours(0, 0, 0, 0); rec.unlock = lk === "nye" ? nye : +lk ? mid.setDate(mid.getDate() + +lk) : 0;
      rec.have.find((q) => q.i === rec.mine).note = $("#note", p).value.trim(); leave(); if (!(await DB.put(rec))) return; try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch {} give(rec);
    } });
    cleanup.push(leave); void cancel;
  }

  // ---------- Lichtcode zeigen und lesen ----------
  function drawQr(canvas, bytes, type) { let s = ""; for (const b of bytes) s += String.fromCharCode(b); const q = qrcode(type, "L"); q.addData(s, "Byte"); q.make(); const n = q.getModuleCount(), k = 6; canvas.width = canvas.height = n * k; const x = canvas.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, n * k, n * k); x.fillStyle = "#26030e"; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) x.fillRect(c * k, r * k, k, k); }
  function shine(canvas, data) {
    let fine = true, snd, seq = 0; const make = () => { snd = Sender(data, fine ? 400 : 200); seq = 0; }; make();
    const t = setInterval(() => drawQr(canvas, snd.frame(seq = (seq + 1) % 0xffffff), fine ? 13 : 9), 95); drawQr(canvas, snd.frame(0), 13);
    let lock; const awake = () => { if (navigator.wakeLock && !document.hidden) navigator.wakeLock.request("screen").then((l) => (lock = l)).catch(() => {}); }; awake(); document.addEventListener("visibilitychange", awake);
    const stop = () => { clearInterval(t); document.removeEventListener("visibilitychange", awake); if (lock) lock.release().catch(() => {}); }; cleanup.push(stop);
    return { set(d) { data = d; make(); }, coarse() { fine = !fine; make(); return !fine; }, stop };
  }
  // Kamera-Auge: liest, bis onData true zurückgibt
  function gaze(eye, onProgress, onData) {
    eye.innerHTML = `<video playsinline muted></video><i></i><button class="icon" data-eye="turn" aria-label="${L("Kamera wechseln", "Switch camera")}">${I.turn}</button><div class="msg"><button class="btn" data-eye="on">${L("Kamera an", "Camera on")}</button></div>`;
    const vid = $("video", eye), msg = $(".msg", eye), rx = Receiver(), c = document.createElement("canvas"), x = c.getContext("2d", { willReadFrequently: true }); let stop, face = "environment", busy = false, dead = false, worker = null, direct = null;
    const got = (b) => { busy = false; if (dead || !b) return; const r = rx.push(b); if (r instanceof Uint8Array) { onProgress(1); if (onData(r)) dead = true; else onProgress(0); } else if (r === "neu") onProgress(rx.progress); };
    const noWorker = () => { worker = null; const s = document.createElement("script"); s.src = "vendor/jsQR.js"; s.onload = () => { busy = false; direct = (d, w, h) => { const r = jsQR(d, w, h, { inversionAttempts: "dontInvert" }); got(r && Uint8Array.from(r.binaryData)); }; }; document.head.append(s); };
    try { worker = new Worker("scan-worker.js"); worker.onmessage = (e) => got(e.data); worker.onerror = noWorker; } catch { noWorker(); }
    const loop = () => { if (dead) return; const w = vid.videoWidth, h = vid.videoHeight; if (!busy && w && (worker || direct)) { busy = true; const m = Math.min(w, h), z = Math.min(m, 760); c.width = c.height = z; x.drawImage(vid, (w - m) / 2, (h - m) / 2, m, m, 0, 0, z, z); const d = x.getImageData(0, 0, z, z); worker ? worker.postMessage({ buf: d.data.buffer, w: z, h: z }, [d.data.buffer]) : direct(d.data, z, z); } setTimeout(loop, 24); };
    const start = async () => { if (stop) stop(); stop = null; try { const s = await startCam(vid, face); if (dead || !eye.isConnected) return s(); stop = s; msg.hidden = true; } catch { msg.hidden = false; msg.innerHTML = `<p>${L("Zum Scannen braucht Riss die Kamera. Erlaube sie im Browser und versuch es noch mal.", "Riss needs the camera to scan. Allow it in your browser and try again.")}</p><button class="btn" data-eye="on">${L("Noch mal", "Try again")}</button>`; } };
    eye.addEventListener("click", (e) => { const b = e.target.closest("[data-eye]"); if (!b) return; if (b.dataset.eye === "turn") face = face === "user" ? "environment" : "user"; start(); });
    cleanup.push(() => { dead = true; if (stop) stop(); if (worker) worker.terminate(); }); start(); loop();
  }
  const meta = (r, m, to) => ({ v: 1, id: r.id, m, to, t: r.created, u: r.unlock, r: r.rips, ps: r.pieces, n: r.names, h: r.have.map((p) => p.i) });

  // Übergabe: ein Stück geht auf ein anderes Handy und verschwindet hier
  function link() { return window.RISS_LINK || location.href.split("#")[0]; }
  function give(rec) {
    const i = rec.pending[0]; if (i === undefined) return one(rec, true);
    const nm = esc(rec.names[i] || L("dein Gegenüber", "your friend"));
    const v = view(`<section class="view link">${bar(rec.pending.length > 1 ? L(`Noch ${rec.pending.length} Stücke zu übergeben`, `${rec.pending.length} pieces to hand over`) : "", "back")}<h2></h2><div class="qr big"><canvas></canvas></div><p></p><div class="push"></div></section>`, { dark: true }), h = $("h2", v), p = $("p", v), push = $(".push", v), c = $(".qr canvas", v); let sh;
    const step1 = () => { if (sh) sh.stop(); sh = null; h.textContent = ""; h.innerHTML = L(`Hat ${nm} Riss schon offen?`, `Does ${nm} have Riss open?`); p.innerHTML = L("Wenn nicht: diesen Code mit der normalen Handykamera scannen. Nichts zu installieren.", "If not: scan this code with the normal phone camera. Nothing to install."); const q = qrcode(0, "M"); q.addData(link() + "#scan"); q.make(); const n = q.getModuleCount(); c.width = c.height = n * 12; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.fillStyle = "#26030e"; for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect(k * 12, r * 12, 12, 12);
      push.innerHTML = `<button class="btn" data-do="go">${L("Ist offen, Stück übergeben", "It’s open, hand it over")}</button>`; };
    const step2 = () => { h.innerHTML = L(`${nm} tippt auf „Scannen“ und hält das Handy drauf.`, `${nm} taps “Scan” and points the phone here.`); p.textContent = L("Das Flackern ist euer Foto. Es wandert als Licht hinüber, ohne Internet.", "The flicker is your photo. It travels as light, without internet."); sh = shine(c, pack(meta(rec, "give", i), rec.have.filter((q) => q.i === i)));
      push.innerHTML = `<button class="btn" data-do="done">${L("Ist angekommen", "It has arrived")}</button><button class="btn text" data-do="coarse">${L("Klappt nicht? Gröberes Muster", "Not working? Coarser pattern")}</button>`; };
    on(v, { home, go: step2, coarse: () => { toast(sh.coarse() ? L("Gröberes Muster: dauert länger, liest sich leichter.", "Coarser pattern: slower, easier to read.") : L("Feines Muster.", "Fine pattern.")); },
      done: () => { const s = openSheet(`<h2>${L(`Zeigt das Handy von ${nm} „Angekommen“?`, `Does ${nm}’s phone say “Arrived”?`)}</h2><p>${L("Danach wird dieses Stück hier gelöscht. Es gibt es dann nur noch dort.", "This piece will then be deleted here. It will only exist over there.")}</p><div class="acts"><button class="btn" data-do="yes">${L("Ja, hier löschen", "Yes, delete it here")}</button><button class="btn line" data-do="no">${L("Noch nicht", "Not yet")}</button></div>`);
        on(s, { no: closeSheet, async yes() { rec.have = rec.have.filter((q) => q.i !== i); rec.pending = rec.pending.filter((k) => k !== i); await DB.put(rec); rec.pending.length ? give(rec) : one(rec, true); } }); } });
    step1();
  }

  // Scannen: neues Stück abholen oder ein Wiedersehen beginnen
  function scan() {
    const v = view(`<section class="view link">${bar("", "back")}<h2>${L("Halt drauf.", "Point it here.")}</h2><p>${L("Auf den flackernden Code auf dem anderen Handy.", "At the flickering code on the other phone.")}</p><div class="eye"></div><div class="prog"><b></b></div></section>`, { dark: true }); on(v, { home }); const b = $(".prog b", v);
    gaze($(".eye", v), (p) => (b.style.width = p * 100 + "%"), (data) => { const d = unpack(data); if (!d) return false; incoming(d); return true; });
  }
  async function incoming(d) {
    const rec = await DB.get(d.id);
    if (d.mode === "meet") { if (!rec) { toast(L("Das ist nicht dein Riss. Du hast kein Stück davon.", "Not your tear. You don’t hold a piece of it.")); return home(); } return meet(rec, d); }
    if (rec) { toast(L("Dieses Foto hast du schon.", "You already have this photo.")); return home(); }
    const part = d.parts.find((p) => p.i === d.to), r = { id: d.id, created: d.created, rips: d.rips, pieces: d.pieces, names: d.names, mine: d.to, have: [{ ...part, note: "" }], unlock: d.unlock, whole: 0, pending: [] };
    try { await sheets(r); } catch { toast(L("Das Stück ist beschädigt angekommen. Bitte noch mal.", "The piece arrived damaged. Please try again.")); return scan(); }
    if (!(await DB.put(r))) return home(); try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch {} Sound.got(); if (navigator.vibrate) navigator.vibrate([20, 60, 20]);
    const v = view(`<section class="view link"><div style="margin:auto 0;display:grid;gap:18px;justify-items:center"><h1>${L("Angekommen.", "Arrived.")}</h1><p>${L("Zeig diesen Bildschirm kurz dem anderen Handy, dann wird dein Stück drüben gelöscht.", "Show this screen to the other person, so your piece gets deleted over there.")}</p></div><div class="push"><button class="btn" data-do="see">${L("Mein Stück ansehen", "See my piece")}</button></div></section>`);
    on(v, { see: () => one(r, true) });
  }

  // Wiedersehen: beide zeigen und lesen, bis alle alles haben
  function meet(rec, first) {
    if (rec.unlock > Date.now()) { toast(L(`Geduld. Erst ab ${date(rec.unlock)}.`, `Patience. Not before ${date(rec.unlock)}.`)); return one(rec); }
    let peer = [], sh; const who = esc(list(others(rec).map((o) => o.n)));
    const v = view(`<section class="view link">${bar("", "back")}<h2></h2><div class="qr"><canvas></canvas></div><div class="eye half"></div><div class="prog"><b></b></div><div class="push"></div></section>`, { dark: true }), h = $("h2", v), b = $(".prog b", v), push = $(".push", v);
    const parts = () => { const a = rec.have.filter((p) => rec.pieces.length > 2 || !peer.includes(p.i)); /* in Gruppen liest gleich jemand anderes mit, also alles zeigen */ return pack(meta(rec, "meet"), a.length ? a : rec.have.slice(0, 1)); };
    const finish = async () => { if (!rec.whole) { rec.whole = Date.now(); await DB.put(rec); } joined(rec); };
    const paint = () => { const ok = complete(rec); h.innerHTML = ok ? L(rec.pieces.length > 2 ? "Du hast alles. Wer noch nicht, scannt jetzt dich." : `Du hast alles. Jetzt scannt ${who} dich.`, rec.pieces.length > 2 ? "You have it all. Anyone who doesn’t scans you now." : `You have it all. Now ${who} scans you.`) : rec.have.length > 1 ? L(`Fehlt noch: ${esc(list(missing(rec).map((m) => m.n)))}`, `Still missing: ${esc(list(missing(rec).map((m) => m.n)))}`) : L("Einer scannt den anderen, dann tauscht ihr.", "One scans the other, then you swap.");
      $(".eye", v).hidden = $(".prog", v).hidden = ok; $(".qr", v).classList.toggle("big", ok);
      push.innerHTML = (ok ? `<button class="btn gold" data-do="fin">${L("Alle haben alles: zusammenfügen", "Everyone has it: join it")}</button>` : "") + `<button class="btn text" data-do="coarse">${L("Klappt nicht? Gröberes Muster", "Not working? Coarser pattern")}</button>`; };
    const take = async (d) => {
      const add = d.parts.filter((p) => !rec.have.some((q) => q.i === p.i)); peer = d.have;
      if (add.length) { const t = { ...rec, id: "t" + Date.now(), have: add }; try { await sheets(t); } catch { return toast(L("Beschädigt angekommen. Bitte noch mal.", "Arrived damaged. Please try again.")); } finally { forget(t.id); } rec.have = [...rec.have, ...add].sort((a, c) => a.i - c.i); await DB.put(rec); Sound.got(); if (navigator.vibrate) navigator.vibrate([20, 60, 20]); }
      if (!v.isConnected) return; /* zu zweit ist damit alles getauscht; in Gruppen braucht vielleicht noch jemand diesen Code */ if (rec.pieces.length === 2 && complete(rec) && peer.length === 2) return finish();
      sh.set(parts()); b.style.width = 0; paint();
    };
    on(v, { home, fin: finish, coarse: () => { toast(sh.coarse() ? L("Gröberes Muster: dauert länger, liest sich leichter.", "Coarser pattern: slower, easier to read.") : L("Feines Muster.", "Fine pattern.")); } });
    sh = shine($(".qr canvas", v), parts()); paint();
    if (!complete(rec)) gaze($(".eye", v), (p) => (b.style.width = p * 100 + "%"), (data) => { const d = unpack(data); if (!d) return false; if (d.id !== rec.id || d.mode !== "meet") { toast(L("Das ist ein anderes Foto. Öffnet beide dasselbe.", "That’s a different photo. Open the same one.")); return false; } take(d); return complete({ ...rec, have: [...rec.have, ...d.parts.filter((p) => !rec.have.some((q) => q.i === p.i))] }); });
    if (first) take(first);
  }

  // ---------- Der Moment ----------
  async function joined(rec) {
    const sh = await sheets(rec), n = days(rec.created, rec.whole || Date.now()), v = view(`<section class="view joiny"><canvas role="img" aria-label="${L("Euer Foto, wieder ganz, mit Goldnaht", "Your photo, whole again, with a golden seam")}"></canvas></section>`, { dark: true }), c = $("canvas", v), x = c.getContext("2d"), dpr = Math.min(2, devicePixelRatio || 1); let hit = false, q = 1;
    const paint = (p) => { q = p; const w = v.clientWidth, h = v.clientHeight; if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); } x.setTransform(dpr, 0, 0, dpr, 0, 0); x.fillStyle = OX; x.fillRect(0, 0, w, h); const ph = Math.min(h * 0.56, (w * 0.8 * H) / W); drawJoin(x, rec, sh, w / 2, h * 0.06 + ph / 2 + 10, ph / H, p); };
    const ro = new ResizeObserver(() => { c.width = 0; paint(q); }); ro.observe(v); cleanup.push(() => ro.disconnect());
    play(calm.matches ? 60 : 4200, (p) => { paint(p); if (p > 0.54 && !hit) { hit = true; Sound.slam(); if (navigator.vibrate) navigator.vibrate([30, 40, 90]); } }, () => {
      const notes = rec.have.filter((p) => p.note), o = document.createElement("div"); o.className = "over";
      o.innerHTML = `<h2>${n ? L(`${nDays(n)} zerrissen. Jetzt ganz.`, `Torn for ${nDays(n)}. Now whole.`) : L("Zerrissen. Wieder ganz.", "Torn. Whole again.")}</h2>${notes.map((p) => `<p class="hand">${esc(p.note)}${rec.names[p.i] ? " – " + esc(rec.names[p.i]) : ""}</p>`).join("")}<div class="acts"><button class="btn gold" data-do="video">${L("Als Video teilen", "Share as video")}</button><button class="btn line" data-do="pic">${L("Als Bild", "As picture")}</button><button class="btn text" data-do="home">${L("An die Wand", "Put it on the wall")}</button></div>`;
      v.append(o); on(o, { home, video: () => video(rec), pic: () => story(rec) });
    });
  }

  // ---------- Ein Foto ansehen ----------
  async function one(rec, fresh) {
    if (rec.whole) {
      const v = view(`<section class="view one">${bar(esc(list(others(rec).map((o) => o.n))), "back")}<div class="flip"><canvas></canvas></div><div class="copy"><h2>${L(`Ganz seit ${date(rec.whole)}`, `Whole since ${date(rec.whole)}`)}</h2>${rec.have.filter((p) => p.note).map((p) => `<p class="hand">${esc(p.note)}${rec.names[p.i] ? " – " + esc(rec.names[p.i]) : ""}</p>`).join("")}</div><div class="acts"><button class="btn" data-do="video">${L("Als Video teilen", "Share as video")}</button><button class="btn line" data-do="pic">${L("Als Bild", "As picture")}</button><button class="btn text" data-do="more">${L("Mehr", "More")}</button></div></section>`), sh = await sheets(rec), f = $(".flip", v), c = $("canvas", v);
      drawPin(c, rec, sh, fit(f)); c.style.width = fit(f) + "px"; c.style.height = "auto";
      on(v, { home, video: () => video(rec), pic: () => story(rec), more: () => more(rec, true) }); return;
    }
    const locked = rec.unlock > Date.now(), n = days(rec.created, Date.now()), who = esc(list(others(rec).map((o) => o.n)));
    const v = view(`<section class="view one">${bar(who, "back")}<button class="flip" data-do="flip" aria-label="${L("Stück umdrehen", "Turn the piece over")}"><canvas></canvas></button><div class="copy">${fresh ? `<h2>${L("Dein Stück.", "Your piece.")}</h2><p>${L(`Den Rest hat ${who}. Das Foto wird erst beim Wiedersehen ganz.`, `${who} has the rest. The photo becomes whole when you meet again.`)}</p>` : `<div class="days">${n}</div><p>${n === 1 ? L("Tag getrennt", "day apart") : L("Tage getrennt", "days apart")}${locked ? L(`, frühestens am ${date(rec.unlock)} wieder ganz`, `, whole on ${date(rec.unlock)} at the earliest`) : ""}</p>`}</div>
      <div class="acts">${fresh ? `<button class="btn" data-do="story">${L("In die Story", "Share to story")}</button><button class="btn line" data-do="home">${L("An die Wand", "Put it on the wall")}</button>` : `<button class="btn" data-do="meet" ${locked ? "disabled" : ""}>${L("Wir sehen uns gerade", "We’re together now")}</button><button class="btn line" data-do="story">${L("In die Story", "Share to story")}</button><button class="btn text" data-do="more">${L("Mehr", "More")}</button>`}</div></section>`);
    const sh = await sheets(rec), f = $(".flip", v), c = $("canvas", v), px = fit(f), mine = rec.have.find((p) => p.i === rec.mine), q = sh.find((s) => s.i === rec.mine); let back = false;
    c.style.width = px + "px"; c.style.height = "auto"; await document.fonts.load("700 40px Hand").catch(() => {});
    const front = () => drawPin(c, rec, sh, px);
    const rear = () => { const dpr = Math.min(2, devicePixelRatio || 1), k = (px / W) * 0.9, x = c.getContext("2d"); c.width = px * dpr; c.height = px * 1.3667 * dpr; x.scale(dpr, dpr); x.translate(px * 0.95, px * 0.035); x.scale(-k, k); x.save(); x.shadowColor = "rgba(40,0,15,.4)"; x.shadowBlur = 14 * dpr; x.shadowOffsetY = 6 * dpr; x.drawImage(pieceCanvas(rec.rips, rec.pieces[rec.mine], "#f6ead9"), 0, 0); x.restore();
      x.translate(q.m.cx, q.m.cy); x.scale(-1, 1); x.rotate(-0.05); x.fillStyle = "#1f3fae"; x.textAlign = "center"; const t = mine.note || L("Noch leer. Tipp zum Schreiben.", "Still empty. Tap to write."), w = Math.max(150, q.m.box[2] * 0.68); let fs = 74, ls; do { fs -= 4; x.font = `700 ${fs}px Hand, cursive`; ls = wrap(x, t, w); } while ((ls.length * fs > q.m.box[3] * 0.7 || ls.some((l) => x.measureText(l).width > w)) && fs > 26); ls.forEach((l, i) => x.fillText(l, 0, (i - (ls.length - 1) / 2) * fs)); };
    front();
    if (fresh && !calm.matches) { // das Stück entwickelt sich wie ein Sofortbild
      const img = pieceCanvas(rec.rips, rec.pieces[rec.mine], q.flat, { white: false }), s = cv(18, 24); s.getContext("2d").drawImage(img, 0, 0, 18, 24); const m = cv(72, 96); m.getContext("2d").drawImage(s, 0, 0, 72, 96); const fog = pieceCanvas(rec.rips, rec.pieces[rec.mine], m);
      play(2600, (p) => { front(); const x = c.getContext("2d"); x.globalAlpha = 1 - ease(clamp(p * 1.05)); x.drawImage(fog, 0, 0); x.globalAlpha = 1; }, front);
    }
    on(v, { home, meet: () => meet(rec), story: () => story(rec), more: () => more(rec),
      flip() { if (back && !mine.note) { write(); return; } f.classList.add("turn"); setTimeout(() => { back = !back; back ? rear() : front(); f.classList.remove("turn"); }, calm.matches ? 0 : 280); } });
    function write() { const s = openSheet(`<label>${L("Rückseite", "The back")}<small>${L("Zu lesen gibt es das erst, wenn ihr euch wiederseht.", "It can only be read when you meet again.")}</small><textarea id="note" class="hand" maxlength="140">${esc(mine.note)}</textarea></label><button class="btn" data-do="ok">${L("Drauf damit", "Write it")}</button>`); $("#note", s).focus(); on(s, { async ok() { mine.note = $("#note", s).value.trim(); await DB.put(rec); closeSheet(); if (back) rear(); } }); }
    v.write = write;
  }
  const fit = (f) => Math.floor(Math.min(f.clientWidth * 0.96, f.clientHeight / 1.3667));
  function more(rec, whole) {
    const s = openSheet(`${whole ? `<button class="btn line" data-do="again">${L("Noch mal ansehen", "Play it again")}</button><button class="btn line" data-do="show">${L("Für die anderen noch mal zeigen", "Show the code again")}</button>` : `<button class="btn line" data-do="note">${L("Rückseite beschreiben", "Write on the back")}</button><button class="btn line" data-do="clip">${L("Stück als Video teilen", "Share the piece as video")}</button>`}<button class="btn text" data-do="del">${whole ? L("Foto löschen", "Delete photo") : L("Stück wegwerfen", "Throw the piece away")}</button>`);
    on(s, { again: () => joined(rec), show: () => meet(rec), note: () => { const w = app.firstElementChild.write; closeSheet(); w && w(); }, clip: () => video(rec), del() { const d = openSheet(`<h2>${whole ? L("Foto löschen?", "Delete this photo?") : L("Wirklich wegwerfen?", "Really throw it away?")}</h2><p>${whole ? L("Es verschwindet nur von diesem Handy.", "It only disappears from this phone.") : L("Ohne dein Stück wird das Foto nie wieder ganz. Auch nicht für die anderen.", "Without your piece the photo can never be whole again. Not for the others either.")}</p><div class="acts"><button class="btn" data-do="yes">${L("Löschen", "Delete")}</button><button class="btn line" data-do="no">${L("Behalten", "Keep it")}</button></div>`); on(d, { no: closeSheet, async yes() { await DB.del(rec.id); home(); } }); } });
  }

  // ---------- Teilen: hochkant für Story, Reel und TikTok ----------
  function wrap(x, t, w) { const out = []; for (const line of t.split("\n")) { let l = ""; for (const word of line.split(" ")) { if (l && x.measureText(l + " " + word).width > w) { out.push(l); l = word; } else l = l ? l + " " + word : word; } out.push(l); } return out; }
  function headline(x, t, cx, y, w, size, col) { let ls; do { x.font = `400 ${size}px Dela, "Arial Black", sans-serif`; ls = wrap(x, t, w); size -= 4; } while ((ls.length > 2 || ls.some((l) => x.measureText(l).width > w)) && size > 40); x.fillStyle = col; x.textAlign = "center"; x.textBaseline = "alphabetic"; ls.forEach((l, i) => x.fillText(l, cx, y + i * size * 1.12)); return ls.length * size * 1.12; }
  function poster(x, rec, sh, p) { // 1080 × 1920, wichtige Teile bleiben in der sicheren Zone der Apps
    const n = days(rec.created, rec.whole || Date.now());
    if (rec.whole) {
      x.fillStyle = OX; x.fillRect(0, 0, 1080, 1920); drawJoin(x, rec, sh, 540, 800, 1.1, p); const a = clamp((p - 0.62) / 0.12); x.globalAlpha = a;
      headline(x, n ? L(`${nDays(n)} zerrissen.\nJetzt ganz.`, `Torn for ${nDays(n)}.\nNow whole.`) : L("Zerrissen.\nWieder ganz.", "Torn.\nWhole again."), 540, 1460 + (1 - a) * 30, 900, 84, "#ffc9e2"); x.globalAlpha = 1; mark(x, "#ffa6cf");
    } else {
      x.fillStyle = PINK; x.fillRect(0, 0, 1080, 1920); const q = sh.find((s) => s.i === rec.mine), e = ease(clamp(p / 0.35)), a = clamp((p - 0.4) / 0.15);
      x.save(); x.translate(540 - 396, 800 - 528); x.scale(1.1, 1.1); x.globalAlpha = a; const g = { ...rec, pending: [] }; ghost(x, g, OX); x.globalAlpha = 1; x.translate((1 - e) * (q.m.cx < W / 2 ? -900 : 900), (1 - e) * -160); x.rotate((1 - e) * -0.25); x.shadowColor = "rgba(61,7,24,.4)"; x.shadowBlur = 36; x.shadowOffsetY = 16; x.drawImage(q.torn, 0, 0); x.restore();
      const o = others(rec); x.globalAlpha = a; headline(x, o.length > 1 ? L(`Den Rest haben ${list(o.map((k) => k.n))}.`, `${list(o.map((k) => k.n))} have the rest.`) : L(`Den Rest hat ${o[0].n}.`, `${o[0].n} has the rest.`), 540, 1460 + (1 - a) * 30, 900, 84, OX); x.globalAlpha = 1; mark(x, OX);
    }
  }
  function mark(x, col) { x.fillStyle = col; x.font = '400 50px Dela, "Arial Black", sans-serif'; x.textAlign = "left"; x.textBaseline = "alphabetic"; const w = x.measureText("Ri").width; x.fillText("Ri", 540 - w - 2, 1690); x.save(); x.translate(544, 1698); x.rotate(0.09); x.fillText("ss", 0, 0); x.restore(); }
  const fonts = () => Promise.all([document.fonts.load("400 40px Dela"), document.fonts.load("700 40px Hand")]).catch(() => {});
  let dl; if (window.claude && claude.use) claude.use("downloads").then((d) => (dl = d)).catch(() => {});
  async function hand(blob, name) {
    const f = new File([blob], name, { type: blob.type.split(";")[0] });
    if (!dl && navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === "AbortError") return; } }
    try { if (dl) await dl.save({ filename: name, data: blob }); else { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2e4); } toast(L("Gespeichert.", "Saved.")); } catch { toast(L("Nicht gespeichert.", "Not saved.")); }
  }
  const ready = (blob, name, media) => { const u = URL.createObjectURL(blob), s = openSheet(`${media === "video" ? `<video src="${u}" autoplay loop muted playsinline style="width:min(64%,34vh);margin:auto;border-radius:12px"></video>` : `<img src="${u}" alt="${L("Vorschau", "Preview")}" style="width:min(64%,34vh);margin:auto;border-radius:12px">`}<button class="btn" data-do="go">${L("Teilen oder sichern", "Share or save")}</button>`); cleanup.push(() => URL.revokeObjectURL(u)); on(s, { go: () => hand(blob, name) }); };
  async function story(rec) { await fonts(); const c = cv(1080, 1920); poster(c.getContext("2d"), rec, await sheets(rec), 1); c.toBlob((b) => ready(b, "riss.jpg", "img"), "image/jpeg", 0.92); }
  async function video(rec) {
    const type = window.MediaRecorder && ["video/mp4;codecs=avc1.42E028,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t));
    const c = cv(1080, 1920); if (!type || !c.captureStream) { toast(L("Dieses Gerät kann keine Videos aufnehmen. Hier ist das Bild.", "This device can’t record video. Here’s the picture.")); return story(rec); }
    await fonts(); Sound.wake(); const sh = await sheets(rec), x = c.getContext("2d"), s = openSheet(`<h2>${L("Video entsteht …", "Making your video …")}</h2><div class="prog"><b></b></div>`), b = $("b", s); poster(x, rec, sh, 0);
    const st = c.captureStream(30), au = Sound.stream(); if (au) au.getAudioTracks().forEach((t) => st.addTrack(t)); const r = new MediaRecorder(st, { mimeType: type, videoBitsPerSecond: 7e6 }), bits = []; let hit = false, ok = false;
    r.ondataavailable = (e) => e.data.size && bits.push(e.data); r.onstop = () => { st.getVideoTracks().forEach((t) => t.stop()); if (ok) ready(new Blob(bits, { type: type.split(";")[0] }), type.includes("mp4") ? "riss.mp4" : "riss.webm", "video"); };
    r.start(500); play(4200, (p) => { poster(x, rec, sh, p); b.style.width = p * 86 + "%"; if (!hit && p > (rec.whole ? 0.54 : 0.2)) { hit = true; rec.whole ? Sound.slam() : Sound.shutter(); } }, () => play(1300, (p) => { poster(x, rec, sh, 1); b.style.width = 86 + p * 14 + "%"; }, () => { ok = !!$(".prog", sheet); r.stop(); }));
    cleanup.push(() => { if (r.state !== "inactive") r.stop(); });
  }

  // ---------- Fair ----------
  function fair() {
    const v = view(`<section class="view fair">${bar("", "back")}<h1>${L("Ein Foto, das euch zusammenbringt.", "A photo that brings you together.")}</h1>
      <p>${L("Ihr macht ein Foto und zerreißt es. Jeder bekommt nur sein Stück. Erst wenn ihr euch wiederseht und die Handys sich anschauen, wird es ganz, mit einer Naht aus Gold.", "You take a photo and tear it. Everyone gets only their piece. When you meet again and your phones look at each other, it becomes whole, with a seam of gold.")}</p>
      <p>${L("Die Goldnaht kommt vom japanischen Kintsugi: Zerbrochenes wird mit Gold geflickt und ist danach mehr wert als vorher.", "The golden seam comes from Japanese kintsugi: broken things are mended with gold, and worth more afterwards.")}</p>
      <section><h2>${L("Dein Handy, sonst niemand", "Your phone, nobody else")}</h2><p>${L("Es gibt kein Konto und keinen Server. Fotos gehen als Lichtcode direkt von Bildschirm zu Kamera. Niemand kann mitlesen, auch wir nicht.", "There is no account and no server. Photos travel as a light code straight from screen to camera. Nobody can read along, not even us.")}</p><p>${L("Dafür gilt auch: Ist das Handy weg, ist das Stück weg. Leg Riss auf den Home-Bildschirm, denn Safari räumt ungenutzte Webseiten sonst nach etwa einer Woche leer. Und mach ab und zu eine Sicherung.", "That also means: lose the phone, lose the piece. Add Riss to your home screen, because Safari otherwise clears unused websites after about a week. And make a backup now and then.")}</p><div class="acts"><button class="btn line" data-do="save">${L("Stücke sichern", "Back up pieces")}</button><button class="btn line" data-do="load">${L("Sicherung laden", "Restore backup")}</button></div></section>
      <section><h2>${L("Kann man schummeln?", "Can you cheat?")}</h2><p>${L("Klar, wer will, filmt den Code im Videocall ab. Aber dann hat man halt das Foto und nicht das Wiedersehen.", "Sure, you could film the code in a video call. But then you have the photo and not the reunion.")}</p></section>
      <section><h2>${L("Womit Riss Geld verdienen soll", "How Riss plans to earn money")}</h2><p>${L("Reißen, übergeben und zusammenfügen bleibt kostenlos. Geplant ist, noch gibt es nichts zu kaufen:", "Tearing, handing over and joining stays free. This is planned, nothing is on sale yet:")}</p>
        <div class="price"><b>${L("Riss auf Papier", "Riss on paper")}</b><span>${L("pro Druck", "per print")}</span><p>${L("Euer Foto gedruckt, mit echter Goldfolie auf der Naht.", "Your photo printed, with real gold foil on the seam.")}</p></div>
        <div class="price"><b>${L("Riss für Feste", "Riss for celebrations")}</b><span>${L("einmal pro Fest", "once per event")}</span><p>${L("Jeder Gast bekommt ein Stück vom selben Bild. Ganz wird es beim nächsten Fest.", "Every guest gets a piece of the same picture. It becomes whole at the next party.")}</p></div>
        <div class="price"><b>${L("Orte zum Wiedersehen", "Places to meet again")}</b><span>${L("zahlt der Ort", "paid by the venue")}</span><p>${L("Cafés laden euch auf den zweiten Kaffee ein, wenn ihr bei ihnen ein Foto zusammenfügt. Sie zahlen für echte Treffen, nicht für Klicks.", "Cafés treat you to the second coffee when you join a photo there. They pay for real meetings, not clicks.")}</p></div></section>
      <section><h2>${L("Was Riss nie bekommt", "What Riss will never have")}</h2><p>${L("Follower, Likes, Endlos-Feed, Werbung zwischen euren Fotos, verkaufte Daten oder Strafen, wenn ihr mal nicht reinschaut.", "Followers, likes, an endless feed, ads between your photos, sold data, or punishments for not checking in.")}</p></section>
      <div class="acts"><button class="btn line" data-do="lang">${de ? "English" : "Deutsch"}</button><button class="btn line" data-do="demo">${L("Beispiel noch mal zerreißen", "Tear the example again")}</button></div></section>`);
    on(v, { home, demo: hello, lang() { de = !de; mem.set("lang", de ? "de" : "en"); document.documentElement.lang = de ? "de" : "en"; fair(); },
      async save() { const all = await DB.all(); if (!all.length) return toast(L("Es gibt noch nichts zu sichern.", "Nothing to back up yet.")); const b64 = (u) => { let s = ""; for (const b of u) s += String.fromCharCode(b); return btoa(s); }; hand(new Blob([JSON.stringify({ riss: 1, all: all.map((r) => ({ ...r, have: r.have.map((p) => ({ ...p, jpg: b64(p.jpg) })) })) })], { type: "application/json" }), "riss-sicherung.json"); },
      load: () => pickFile("#restore", async (f) => { let n = 0; try { const j = JSON.parse(await f.text()), have = new Set((await DB.all()).map((r) => r.id)); if (j.riss !== 1) throw 0; for (const r of j.all) { const rec = { ...r, have: r.have.map((p) => ({ i: p.i, box: p.box, note: String(p.note || ""), jpg: Uint8Array.from(atob(p.jpg), (c) => c.charCodeAt(0)) })) }; if (have.has(rec.id) || !unpack(pack({ ...meta(rec, "meet"), k: 0 }, rec.have)) || !Array.isArray(rec.pending) || !rec.pieces[rec.mine]) continue; await DB.put({ id: rec.id, created: rec.created, rips: rec.rips, pieces: rec.pieces, names: rec.names.map(String), mine: rec.mine, have: rec.have, unlock: +rec.unlock || 0, whole: +rec.whole || 0, pending: rec.pending.filter((i) => rec.pieces[i]) }); n++; } toast(L(`${n} geladen.`, `${n} restored.`)); if (n) home(); } catch { toast(L("Das ist keine Riss-Sicherung.", "That’s not a Riss backup.")); } }) });
  }

  // ---------- Start ----------
  document.documentElement.lang = de ? "de" : "en";
  const go = () => (location.hash === "#scan" ? (history.replaceState && (() => { try { history.replaceState(null, "", "#"); } catch {} })(), scan()) : home());
  addEventListener("hashchange", () => location.hash === "#scan" && go()); go();
  if ("serviceWorker" in navigator && location.protocol === "https:" && !(window.claude && claude.use)) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
