// Riss – alles, was man sieht und hört: Papierstücke, der Riss unter dem Finger, die Goldnaht, Klang.
(function () {
  "use strict";
  const { W, H, edge, fibre, inside, measure, len, cross, knots, STEP } = Core;
  const PAPER = "#fffdf8", GOLD = "#ffc21a", OX = "#3d0718", PINK = "#ffa6cf";
  const cv = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  // ---------- Stücke ----------
  // Fläche auf einer Seite eines Risses, um die Faserbreite (mal grow) über die Kante hinaus
  function region(rip, side, grow = 0, plus = 0) {
    const p = new Path2D(), L = len(rip), C = cross(rip), far = side ? C + 400 : -400, sg = side ? -1 : 1;
    const pt = (t, c, m) => (rip.a ? p[m](t, c) : p[m](c, t));
    pt(-60, far, "moveTo"); pt(-60, edge(rip, 0), "lineTo");
    for (let t = 0; t <= L; t += 2) pt(t, edge(rip, t) + sg * (plus + (grow ? fibre(rip, side, t) * grow : 0)), "lineTo");
    pt(L + 60, edge(rip, L), "lineTo"); pt(L + 60, far, "lineTo"); p.closePath();
    return p;
  }
  // Zeichnet ein Stück in Bildkoordinaten (720 × 960)
  function drawPiece(ctx, rips, piece, img, { white = true, plus = 0 } = {}) {
    if (white) {
      ctx.save(); for (const [r, s] of piece) ctx.clip(region(rips[r], s, 1));
      ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H); ctx.restore();
    }
    ctx.save(); for (const [r, s] of piece) ctx.clip(region(rips[r], s, 0, plus));
    if (typeof img === "string") { ctx.fillStyle = img; ctx.fillRect(0, 0, W, H); } else ctx.drawImage(img, 0, 0, W, H);
    ctx.restore();
  }
  const pieceCanvas = (rips, piece, img, o) => { const c = cv(W, H); drawPiece(c.getContext("2d"), rips, piece, img, o); return c; };

  // Nur die Pixel eines Stücks, zugeschnitten: mehr verlässt das Handy nicht und mehr bleibt nicht zurück
  async function cutPiece(img, rips, pieces, i) {
    const { box } = measure(rips, pieces[i]), c = cv(box[2], box[3]), x = c.getContext("2d");
    x.fillStyle = "#8a7a78"; x.fillRect(0, 0, c.width, c.height); x.translate(-box[0], -box[1]);
    drawPiece(x, rips, pieces[i], img, { white: false, plus: 1.5 });
    let jpg; // so klein, dass der Lichtcode in Sekunden durch ist
    const max = pieces.length === 2 ? 26000 : Math.max(8000, 42000 / pieces.length);
    for (const q of [0.82, 0.74, 0.66, 0.56, 0.46, 0.36]) {
      const b = await new Promise((r) => c.toBlob(r, "image/jpeg", q)); jpg = new Uint8Array(await b.arrayBuffer());
      if (jpg.length <= max) break;
    }
    return { i, box, jpg, note: "" };
  }
  async function loadPart(part) {
    const url = URL.createObjectURL(new Blob([part.jpg], { type: "image/jpeg" }));
    try {
      const im = new Image(); im.src = url; await im.decode();
      const c = cv(W, H); c.getContext("2d").drawImage(im, part.box[0], part.box[1], part.box[2], part.box[3]); return c;
    } finally { URL.revokeObjectURL(url); }
  }
  // Fertige Leinwände aller Stücke, die dieses Handy hat
  const cache = new Map();
  async function sheets(rec) {
    const key = rec.id + ":" + rec.have.map((p) => p.i).join();
    if (!cache.has(key)) cache.set(key, Promise.all(rec.have.map(async (p) => {
      const img = await loadPart(p), m = measure(rec.rips, rec.pieces[p.i]);
      return { i: p.i, m, torn: pieceCanvas(rec.rips, rec.pieces[p.i], img), flat: pieceCanvas(rec.rips, rec.pieces[p.i], img, { white: false, plus: 1 }) };
    })));
    return cache.get(key);
  }
  const forget = (id) => { for (const k of cache.keys()) if (k.startsWith(id + ":")) cache.delete(k); };

  function blurred(img) {
    const s = cv(15, 20), c = cv(W, H), x = c.getContext("2d");
    s.getContext("2d").drawImage(img, 0, 0, 15, 20); x.imageSmoothingQuality = "high";
    const m = cv(60, 80); m.getContext("2d").drawImage(s, 0, 0, 60, 80); x.drawImage(m, 0, 0, W, H);
    border(x); return c;
  }
  function border(x) { x.fillStyle = PAPER; x.fillRect(0, 0, W, 26); x.fillRect(0, H - 26, W, 26); x.fillRect(0, 0, 26, H); x.fillRect(W - 26, 0, 26, H); }

  // Schneidet auf 3:4 zu und entwickelt: "sw" wie im Fotoautomaten oder "farbe"
  function develop(src, sw, sh, look, mirror) {
    const c = cv(W, H), x = c.getContext("2d", { willReadFrequently: true }), k = Math.max(W / sw, H / sh);
    x.save(); if (mirror) { x.translate(W, 0); x.scale(-1, 1); }
    x.drawImage(src, (W - sw * k) / 2, (H - sh * k) / 2, sw * k, sh * k); x.restore();
    const d = x.getImageData(0, 0, W, H), a = d.data;
    for (let i = 0; i < a.length; i += 4) {
      if (look === "sw") {
        let v = (a[i] * 0.36 + a[i + 1] * 0.52 + a[i + 2] * 0.12) / 255; v = v + (v * v * (3 - 2 * v) - v) * 0.75; v = 255 * Math.pow(v, 0.9);
        a[i] = v + 4; a[i + 1] = v + 1; a[i + 2] = v - 3;
      } else for (let j = 0; j < 3; j++) { let v = a[i + j] / 255; v = v + (v * v * (3 - 2 * v) - v) * 0.35; a[i + j] = 255 * v + (j === 0 ? 7 : j === 2 ? -6 : 0); }
    }
    x.putImageData(d, 0, 0);
    const g = x.createRadialGradient(W / 2, H * 0.45, 300, W / 2, H / 2, 680); g.addColorStop(0, "rgba(30,5,15,0)"); g.addColorStop(1, "rgba(30,5,15,.38)");
    x.fillStyle = g; x.fillRect(0, 0, W, H); border(x); return c;
  }

  // ---------- Goldnaht ----------
  const seams = new Map();
  function seam(rec) {
    if (seams.has(rec.id)) return seams.get(rec.id);
    const list = rec.rips.map((rip, r) => {
      // der Riss lief nur durch das Stück, das er geteilt hat
      const owner = rec.pieces.find((p) => p.some((c) => c[0] === r)), parent = owner.slice(0, owner.findIndex((c) => c[0] === r));
      const c = cv(W, H), x = c.getContext("2d"), L = len(rip); x.save();
      for (const [q, s] of parent) x.clip(region(rec.rips[q], s, 0, 3));
      const w = (t) => 3.2 + 7 * Core.noise(rip.s + 91, t / 34) ** 2 + 16 * Math.max(0, Core.noise(rip.s + 97, t / 23) - 0.8);
      const line = (d, k) => { x.beginPath(); for (let t = 0; t <= L; t += 3) { const e = edge(rip, t) + d; rip.a ? x[t ? "lineTo" : "moveTo"](t, e - w(t) * k) : x[t ? "lineTo" : "moveTo"](e - w(t) * k, t); }
        for (let t = L; t >= 0; t -= 3) { const e = edge(rip, t) + d; rip.a ? x.lineTo(t, e + w(t) * k) : x.lineTo(e + w(t) * k, t); } x.closePath(); x.fill(); };
      x.fillStyle = "rgba(50,15,0,.4)"; x.save(); x.translate(3, 4); line(0, 1.05); x.restore();
      const g = x.createLinearGradient(0, 0, rip.a ? W : 130, rip.a ? 130 : H);
      [["#ffd75e", 0], ["#e89a00", 0.18], ["#ffe48c", 0.36], ["#f5ad0a", 0.55], ["#ffdc6b", 0.74], ["#d98a00", 0.9], ["#ffd34d", 1]].forEach(([c, o]) => g.addColorStop(o, c));
      x.fillStyle = "#b86a00"; line(0, 1); x.fillStyle = g; line(-0.7, 0.82);
      x.fillStyle = "rgba(255,252,225,.9)"; line(-1.6, 0.16); x.restore();
      return { c, rip };
    });
    seams.set(rec.id, list); return list;
  }

  // Zusammenfügen, p von 0 bis 1. Zeichnet zentriert um (cx, cy) mit Maßstab s.
  const clamp = (v) => Math.max(0, Math.min(1, v)), ease = (v) => 1 - (1 - v) ** 3;
  function drawJoin(ctx, rec, sh, cx, cy, s, p) {
    const near = ease(clamp(p / 0.3)), wait = clamp((p - 0.3) / 0.2), slam = clamp((p - 0.5) / 0.045), gold = clamp((p - 0.57) / 0.33);
    const gap = 520 * (1 - near) + 34 * (1 - wait * 0.25) * (1 - slam ** 3), rot = (1 - slam) * (0.05 + 0.14 * (1 - near));
    const bump = p > 0.545 && p < 0.7 ? Math.sin((p - 0.545) * 130) * 9 * Math.exp(-(p - 0.545) * 34) : 0;
    ctx.save(); ctx.translate(cx + bump, cy); ctx.scale(s, s);
    const joined = slam >= 1;
    for (const q of sh) {
      let dx = q.m.cx - W / 2, dy = q.m.cy - H / 2; const n = Math.hypot(dx, dy) || 1; dx /= n; dy /= n;
      ctx.save(); ctx.translate(dx * gap, dy * gap); ctx.rotate(rot * (dx || dy) * (q.i % 2 ? 1 : -1) * Math.sign(dx || 1) * (q.i % 2 ? 1 : -1));
      if (!joined) { ctx.shadowColor = "rgba(20,0,8,.45)"; ctx.shadowBlur = 26 * s; ctx.shadowOffsetY = 14 * s; }
      ctx.drawImage(joined ? q.flat : q.torn, -W / 2, -H / 2); ctx.restore();
    }
    if (joined) for (const { c, rip } of seam(rec)) {
      const L = len(rip), t = gold * L; if (t < 1) continue;
      rip.a ? ctx.drawImage(c, 0, 0, t, H, -W / 2, -H / 2, t, H) : ctx.drawImage(c, 0, 0, W, t, -W / 2, -H / 2, W, t);
      if (gold < 1) { // glühender Kopf der Naht
        const e = edge(rip, t), x = (rip.a ? t : e) - W / 2, y = (rip.a ? e : t) - H / 2, g = ctx.createRadialGradient(x, y, 0, x, y, 90);
        g.addColorStop(0, "rgba(255,250,215,1)"); g.addColorStop(0.18, "rgba(255,205,70,.85)"); g.addColorStop(1, "rgba(255,180,20,0)");
        ctx.fillStyle = g; ctx.fillRect(x - 90, y - 90, 180, 180);
      }
    }
    if (p > 0.54 && p < 0.66) { ctx.globalAlpha = (0.66 - p) / 0.12; ctx.fillStyle = "#fffbe8"; ctx.fillRect(-W / 2, -H / 2, W, H); }
    ctx.restore();
  }

  // ---------- Riss unter dem Finger ----------
  // src: Bild oder Stück (720 × 960). piece: nur dort liegt Papier. onDone(rip)
  function Ripper(canvas, { src, rips = [], piece = [], scale = 0.8, onStart, onDone, onBad }) {
    const x = canvas.getContext("2d"), dpr = Math.min(2, devicePixelRatio || 1);
    let s, ox, oy, rip = null, dir = 1, tip = 0, last = null, down = null, dead = false, raf = 0, open = 0, target = 0, speed = 0;
    const whole = !piece.length;
    function size() {
      const r = canvas.getBoundingClientRect(); if (!r.width) return;
      canvas.width = r.width * dpr; canvas.height = r.height * dpr;
      s = Math.min((r.width * scale) / W, (r.height * 0.94) / H); ox = (r.width - W * s) / 2; oy = (r.height - H * s) / 2; ask();
    }
    const ask = () => { if (!raf && !dead) raf = requestAnimationFrame(draw); };
    function draw() {
      raf = 0; if (dead) return;
      open += (target - open) * 0.35; speed *= 0.82; Sound.rip(speed);
      x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, canvas.width, canvas.height); x.translate(ox, oy); x.scale(s, s);
      if (!rip) {
        x.save(); x.shadowColor = "rgba(61,7,24,.4)"; x.shadowBlur = 30 * dpr; x.shadowOffsetY = 12 * dpr; x.drawImage(src, 0, 0, W, H); x.restore(); return;
      }
      const L = len(rip), C = cross(rip), a = rip.a, st = 3, put = (t, c0, c1, sh) => { if (c1 - c0 < 0.5) return; a ? x.drawImage(src, t, c0, st, c1 - c0, t, c0 + sh, st + 0.7, c1 - c0) : x.drawImage(src, c0, t, c1 - c0, st, c0 + sh, t, c1 - c0, st + 0.7); };
      const rect = (t, c0, w, col) => { x.fillStyle = col; a ? x.fillRect(t, c0, st + 0.7, w) : x.fillRect(c0, t, w, st + 0.7); };
      const gapAt = (t) => { const d = dir > 0 ? tip - t : t - tip; return d > 0 ? open * (1 - Math.exp(-((d / 330) ** 1.35))) : 0; };
      if (whole) { // Schatten zuerst und in einem Zug, sonst entstehen Streifen
        x.fillStyle = "rgba(61,7,24,.2)"; x.beginPath(); const pt = (t, c, m) => (a ? x[m](t + 7, c + 12) : x[m](c + 7, t + 12));
        for (let t = 0; t <= L; t += 12) pt(t, -gapAt(t), t ? "lineTo" : "moveTo"); for (let t = L; t >= 0; t -= 12) pt(t, C + gapAt(t), "lineTo"); x.fill();
      }
      for (let t = 0; t < L; t += st) {
        const d = dir > 0 ? tip - t : t - tip, o = gapAt(t);
        if (d <= 0) { put(t, 0, C, 0); continue; }
        const e = edge(rip, t), on = whole || (a ? inside(rips, piece, t, e) : inside(rips, piece, e, t));
        put(t, 0, e, -o); put(t, e, C, o);
        if (on) {
          const f0 = Math.min(fibre(rip, 0, t), d), f1 = Math.min(fibre(rip, 1, t), d);
          rect(t, e - o, f0, PAPER); rect(t, e + o - f1, f1, PAPER);
          rect(t, e - o - 1.5, 1.5, "rgba(61,7,24,.22)"); rect(t, e + o, 1.5, "rgba(61,7,24,.22)");
        }
      }
      if (Math.abs(target - open) > 0.3 || speed > 0.4) ask();
    }
    const at = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left - ox) / s, (e.clientY - r.top - oy) / s]; };
    function begin(a, forward, px, py) {
      rip = { a, s: Math.floor(Math.random() * 2 ** 31), p: Array(knots(a)).fill(0) }; dir = forward ? 1 : -1;
      const c = clampCross(a ? py : px); last = c; rip.p.fill(Math.round(c)); tip = dir > 0 ? 0 : len(rip); Sound.wake(); onStart && onStart();
    }
    const clampCross = (c) => Math.max(-20, Math.min((rip ? cross(rip) : W) + 20, c));
    function pull(px, py) {
      const L = len(rip), t = Math.max(0, Math.min(L, rip.a ? px : py)), c = clampCross(rip.a ? py : px), go = (t - tip) * dir;
      if (go <= 0) return;
      const from = tip, c0 = last; last = c0 + (c - c0) * Math.min(1, 0.35 + go / 60);
      // Stützpunkte zwischen alter und neuer Rissspitze füllen, der Rest folgt vorläufig gerade
      const k0 = dir > 0 ? Math.ceil(from / STEP) : Math.floor(from / STEP), k1 = dir > 0 ? rip.p.length : -1;
      for (let k = k0; k !== k1; k += dir) { const f = Math.min(1, Math.max(0, ((k * STEP - from) * dir) / go)); rip.p[k] = Math.round(c0 + (last - c0) * f); }
      tip = t; const part = dir > 0 ? tip / L : 1 - tip / L;
      target = 14 + 62 * part; speed = Math.min(60, speed + go * 0.5); if (go > 9 && navigator.vibrate) navigator.vibrate(6);
      if (part > 0.93) finish(); ask();
    }
    function finish() {
      const L = len(rip); tip = dir > 0 ? L : 0; down = null;
      const all = [...rips, rip], a = measure(all, [...piece, [rips.length, 0]]).area, b = measure(all, [...piece, [rips.length, 1]]).area, tot = a + b;
      if (Math.min(a, b) < Math.max(0.035, tot * 0.14)) { rip = null; open = target = speed = 0; Sound.rip(0); onBad && onBad(); return; }
      dead = true; draw2(rip);
    }
    function draw2(r) { dead = false; target = 90; speed = 40; ask(); const done = r; setTimeout(() => { dead = true; ro.disconnect(); Sound.rip(0); onDone(done); }, calm.matches ? 80 : 420); }
    const h = {
      pointerdown(e) { if (dead || down) return; e.preventDefault(); try { canvas.setPointerCapture(e.pointerId); } catch {} down = { p: at(e), id: e.pointerId }; Sound.wake(); },
      pointermove(e) {
        if (dead || !down || e.pointerId !== down.id) return;
        for (const ev of (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e])) {
          if (!down) return; const [px, py] = at(ev);
          if (!rip) { const dx = px - down.p[0], dy = py - down.p[1]; if (Math.hypot(dx, dy) < 26) continue; const a = Math.abs(dx) > Math.abs(dy) ? 1 : 0; begin(a, (a ? dx : dy) > 0, ...down.p); }
          pull(px, py);
        }
      },
      pointerup() { down = null; }, pointercancel() { down = null; }
    };
    for (const k in h) canvas.addEventListener(k, h[k]);
    const ro = new ResizeObserver(size); ro.observe(canvas); size();
    // Tastatur und Vorführung: reißt von selbst
    const auto = (a = 0) => { if (dead || rip) return; begin(a, true, a ? 0 : W * 0.5, a ? H * 0.5 : 0); let t = 0; const L = len(rip), C = cross(rip), go = () => { if (dead || !rip) return; t += L / 55; const c = C / 2 + Math.sin(t / 90) * C * 0.06; rip.a ? pull(t, c) : pull(c, t); if (t < L) requestAnimationFrame(go); }; go(); };
    const key = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); auto(0); } }; canvas.addEventListener("keydown", key);
    return { auto, stop() { dead = true; ro.disconnect(); cancelAnimationFrame(raf); Sound.rip(0); for (const k in h) canvas.removeEventListener(k, h[k]); canvas.removeEventListener("keydown", key); } };
  }

  // ---------- Klang: alles im Moment erzeugt, keine Dateien ----------
  const Sound = (() => {
    let ac, out, tap, rg, rf;
    function wake() {
      if (ac) { if (ac.state === "suspended") ac.resume(); return; }
      try {
        ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = 0.9; out.connect(ac.destination);
        const n = ac.sampleRate * 2, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
        for (let i = 0, g = 1; i < n; i++) { if (i % 90 === 0) g = Math.random() ** 3; d[i] = (Math.random() * 2 - 1) * (0.25 + g); } // knisternde Fasern
        const s = ac.createBufferSource(); s.buffer = b; s.loop = true; rf = ac.createBiquadFilter(); rf.type = "bandpass"; rf.Q.value = 0.7; rf.frequency.value = 2200;
        rg = ac.createGain(); rg.gain.value = 0; s.connect(rf).connect(rg).connect(out); s.start();
      } catch { ac = null; }
    }
    const env = (type, f, t0, dur, vol, f2) => { const t = ac.currentTime + t0, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.05); };
    const hiss = (t0, dur, vol, f) => { const t = ac.currentTime + t0, n = Math.floor(ac.sampleRate * dur), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
      const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; q.type = "bandpass"; q.frequency.value = f; g.gain.value = vol; s.connect(q).connect(g).connect(out); s.start(t); };
    return {
      wake,
      rip(v) { if (!ac || !rg) return; rg.gain.setTargetAtTime(Math.min(0.75, v / 46), ac.currentTime, 0.02); rf.frequency.setTargetAtTime(1300 + v * 55, ac.currentTime, 0.03); },
      shutter() { if (!ac) return; hiss(0, 0.05, 0.9, 3000); hiss(0.09, 0.07, 0.6, 1700); },
      tick() { if (ac) env("square", 880, 0, 0.07, 0.07); },
      got() { if (!ac) return; [523, 784].forEach((f, i) => env("triangle", f, i * 0.09, 0.4, 0.22)); },
      slam() { if (!ac) return; env("sine", 150, 0, 0.45, 0.9, 38); hiss(0, 0.12, 0.8, 900); [392, 494, 587, 784, 988, 1175].forEach((f, i) => env("sine", f, 0.16 + i * 0.13, 2.2, 0.13)); },
      stream() { if (!ac) return null; if (!tap) { tap = ac.createMediaStreamDestination(); out.connect(tap); } return tap.stream; }
    };
  })();

  // Risskante als SVG-Pfad für Leisten und Karten
  function tornLine(w, h, seed) { let d = `M0 ${h}V${h * 0.6}`; for (let x = 0; x <= w; x += 4) d += `L${x} ${(h * (0.25 + 0.4 * Core.noise(seed, x / 47) + 0.2 * Core.noise(seed + 1, x / 9) + 0.12 * Core.noise(seed + 2, x / 3))).toFixed(1)}`; return d + `V${h}Z`; }

  window.Paper = { PAPER, GOLD, OX, PINK, cv, region, drawPiece, pieceCanvas, cutPiece, sheets, forget, blurred, develop, drawJoin, Ripper, Sound, tornLine, calm, clamp, ease };
})();
