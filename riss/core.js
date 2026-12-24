// Riss – Kern ohne Oberfläche: Risskanten, Stücke, Lichtcode (Fountain-Code), Datenpaket.
// Läuft im Browser (window.Core) und in Node (module.exports) für die Tests.
(function (root) {
  "use strict";
  const W = 720, H = 960, STEP = 16; // Bildgröße und Abstand der Stützpunkte einer Risskante

  // ---------- deterministisches Rauschen (nur Ganzzahl-Mathematik, damit jedes Handy dieselbe Kante bekommt) ----------
  function hash(seed, i) {
    let x = (seed ^ Math.imul(i + 1, 0x9e3779b1)) | 0;
    x = Math.imul(x ^ (x >>> 15), 0x85ebca6b);
    x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
    return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
  }
  function noise(seed, t) {
    const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f);
    return hash(seed, i) * (1 - u) + hash(seed, i + 1) * u;
  }

  // ---------- Riss ----------
  // {a: Achse (0 = Riss läuft von oben nach unten, 1 = von links nach rechts), s: Seed, p: Stützpunkte quer zur Achse}
  const len = (rip) => (rip.a ? W : H);
  const cross = (rip) => (rip.a ? H : W);
  const knots = (a) => (a ? W : H) / STEP + 1;
  function edge(rip, t) {
    const k = Math.max(0, Math.min(rip.p.length - 1.0001, t / STEP)), i = Math.floor(k), f = k - i;
    const base = rip.p[i] * (1 - f) + rip.p[i + 1] * f;
    return base + 13 * (noise(rip.s, t / 41) - 0.5) + 7 * (noise(rip.s + 7, t / 11) - 0.5) + 3.4 * (noise(rip.s + 13, t / 3) - 0.5);
  }
  // Breite der weißen Papierfaser: mal hat die eine Seite mehr, mal die andere
  function fibre(rip, side, t) {
    const n = noise(rip.s + 31, t / 60), m = side ? 1 - n : n;
    return 1.5 + 15 * m * m + 4 * noise(rip.s + 53 + side, t / 5);
  }
  const sideOf = (rip, x, y) => (rip.a ? (y < edge(rip, x) ? 0 : 1) : (x < edge(rip, y) ? 0 : 1));

  // Ein Stück ist eine Liste von Bedingungen [Rissnummer, Seite]
  const inside = (rips, piece, x, y) => piece.every(([r, s]) => sideOf(rips[r], x, y) === s);
  function measure(rips, piece) {
    let n = 0, sx = 0, sy = 0, x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (let y = 4; y < H; y += 8) for (let x = 4; x < W; x += 8) if (inside(rips, piece, x, y)) {
      n++; sx += x; sy += y;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (!n) return { area: 0, cx: W / 2, cy: H / 2, box: [0, 0, 1, 1] };
    const pad = 14; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W, x1 + pad); y1 = Math.min(H, y1 + pad);
    return { area: n * 64 / (W * H), cx: sx / n, cy: sy / n, box: [x0, y0, x1 - x0, y1 - y0] };
  }
  // Teilt Stück k durch den letzten Riss in rips
  function split(rips, pieces, k) {
    const r = rips.length - 1, old = pieces[k];
    const next = pieces.slice(); next[k] = [...old, [r, 0]]; next.push([...old, [r, 1]]);
    return next;
  }

  // ---------- Prüfsumme ----------
  const T = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  function crc(b) { let c = ~0; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; }

  // ---------- Lichtcode ----------
  // Erst jeder Block einmal, danach endlos Zufallsmischungen. Verpasste Bilder sind egal:
  // der Empfänger braucht nur ungefähr so viele verschiedene Bilder, wie es Blöcke gibt.
  const HEAD = 14;
  function mask(key, seq, K) {
    const m = new Uint32Array(Math.ceil(K / 32));
    if (seq < K) { m[seq >> 5] |= 1 << (seq & 31); return m; }
    let any = false;
    for (let i = 0; i < K; i++) if (hash(key ^ Math.imul(seq, 0x27d4eb2f), i) < 0.5) { m[i >> 5] |= 1 << (i & 31); any = true; }
    if (!any) m[0] |= 1;
    return m;
  }
  function Sender(data, size) {
    const K = Math.ceil(data.length / size), key = crc(data);
    return {
      K, key,
      frame(seq) {
        const f = new Uint8Array(HEAD + size), m = mask(key, seq, K);
        f.set([0x52, 1, key >>> 24, key >>> 16, key >>> 8, key, data.length >>> 16, data.length >>> 8, data.length, size >>> 8, size, seq >>> 16, seq >>> 8, seq]);
        for (let i = 0; i < K; i++) if (m[i >> 5] & (1 << (i & 31))) {
          const o = i * size, e = Math.min(size, data.length - o);
          for (let j = 0; j < e; j++) f[HEAD + j] ^= data[o + j];
        }
        return f;
      }
    };
  }
  function Receiver() {
    let cur = null, seen = null, strangers = 0;
    const start = (id, key, total, size) => { cur = { id, key, total, size, K: Math.ceil(total / size), rows: [], rank: 0 }; seen = new Set(); strangers = 0; };
    return {
      get progress() { return cur ? cur.rank / cur.K : 0; },
      reset() { cur = null; },
      // gibt null, "neu", "alt" oder die fertigen Daten (Uint8Array) zurück
      push(f) {
        if (!f || f.length < HEAD + 1 || f[0] !== 0x52 || f[1] !== 1) return null;
        const key = ((f[2] << 24) | (f[3] << 16) | (f[4] << 8) | f[5]) >>> 0;
        const total = (f[6] << 16) | (f[7] << 8) | f[8], size = (f[9] << 8) | f[10], seq = (f[11] << 16) | (f[12] << 8) | f[13];
        if (!total || total > 400000 || size < 50 || f.length < HEAD + size) return null;
        const id = key + ":" + size + ":" + total;
        if (!cur) start(id, key, total, size);
        else if (cur.id !== id) { if (++strangers < 3) return null; start(id, key, total, size); }
        else strangers = 0;
        if (seen.has(seq)) return "alt";
        seen.add(seq);
        const m = mask(key, seq, cur.K), d = f.slice(HEAD, HEAD + size);
        for (let c = 0; c < cur.K; c++) {
          if (!(m[c >> 5] & (1 << (c & 31)))) continue;
          const row = cur.rows[c];
          if (!row) { cur.rows[c] = { m, d }; cur.rank++; break; }
          for (let i = 0; i < m.length; i++) m[i] ^= row.m[i];
          for (let i = 0; i < d.length; i++) d[i] ^= row.d[i];
        }
        if (cur.rank < cur.K) return "neu";
        for (let c = cur.K - 1; c >= 0; c--) for (let r = 0; r < c; r++) {
          const a = cur.rows[r], b = cur.rows[c];
          if (a.m[c >> 5] & (1 << (c & 31))) { for (let i = 0; i < a.m.length; i++) a.m[i] ^= b.m[i]; for (let i = 0; i < a.d.length; i++) a.d[i] ^= b.d[i]; }
        }
        const out = new Uint8Array(cur.total);
        for (let c = 0; c < cur.K; c++) out.set(cur.rows[c].d.subarray(0, Math.min(size, cur.total - c * size)), c * size);
        const ok = crc(out) === cur.key; cur = null;
        return ok ? out : null;
      }
    };
  }

  // ---------- Datenpaket: 2 Byte Länge, JSON, dann die JPEGs ----------
  function pack(meta, parts) {
    const j = new TextEncoder().encode(JSON.stringify({ ...meta, k: parts.map((p) => ({ i: p.i, b: p.box, l: p.jpg.length, o: p.note || "" })) }));
    const out = new Uint8Array(2 + j.length + parts.reduce((n, p) => n + p.jpg.length, 0));
    out[0] = j.length >> 8; out[1] = j.length; out.set(j, 2);
    let o = 2 + j.length; for (const p of parts) { out.set(p.jpg, o); o += p.jpg.length; }
    return out;
  }
  const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
  const str = (v, n) => (typeof v === "string" ? v.slice(0, n) : "");
  // Prüft alles, was von einem fremden Handy kommt, bevor die App es benutzt.
  function unpack(b) {
    try {
      const n = (b[0] << 8) | b[1], m = JSON.parse(new TextDecoder().decode(b.subarray(2, 2 + n)));
      if (m.v !== 1 || !/^[a-z0-9]{10,16}$/.test(m.id) || !["give", "meet"].includes(m.m)) return null;
      if (!Array.isArray(m.r) || !int(m.r.length, 1, 5) || !Array.isArray(m.ps) || m.ps.length !== m.r.length + 1) return null;
      for (const r of m.r) if (!int(r.a, 0, 1) || !int(r.s, 0, 2 ** 31) || !Array.isArray(r.p) || r.p.length !== knots(r.a) || !r.p.every((v) => int(v, -200, 1200))) return null;
      for (const p of m.ps) if (!Array.isArray(p) || p.length > 5 || !p.every((c) => Array.isArray(c) && int(c[0], 0, m.r.length - 1) && int(c[1], 0, 1))) return null;
      if (!int(m.t, 1, 1e14) || !int(m.u, 0, 1e14) || !Array.isArray(m.h) || !Array.isArray(m.k) || !Array.isArray(m.n)) return null;
      let o = 2 + n; const parts = [];
      for (const k of m.k) {
        if (!int(k.i, 0, m.ps.length - 1) || !int(k.l, 10, 300000) || !Array.isArray(k.b) || k.b.length !== 4 || !k.b.every((v) => int(v, 0, 960)) || o + k.l > b.length) return null;
        parts.push({ i: k.i, box: k.b, note: str(k.o, 200), jpg: b.slice(o, o + k.l) }); o += k.l;
      }
      if (m.m === "give" && (!int(m.to, 0, m.ps.length - 1) || !parts.some((p) => p.i === m.to))) return null;
      return { id: m.id, mode: m.m, to: m.to, created: m.t, unlock: m.u, rips: m.r.map(({ a, s, p }) => ({ a, s, p })), pieces: m.ps, names: m.ps.map((_, i) => str(m.n[i], 24)), have: m.h.filter((i) => int(i, 0, 5)), parts };
    } catch { return null; }
  }

  const days = (a, b) => { const d = (t) => { const x = new Date(t); return Date.UTC(x.getFullYear(), x.getMonth(), x.getDate()); }; return Math.max(0, Math.round((d(b) - d(a)) / 864e5)); };

  const Core = { W, H, STEP, hash, noise, len, cross, knots, edge, fibre, sideOf, inside, measure, split, crc, HEAD, Sender, Receiver, pack, unpack, days };
  if (typeof module !== "undefined" && module.exports) module.exports = Core; else root.Core = Core;
})(typeof window !== "undefined" ? window : globalThis);
