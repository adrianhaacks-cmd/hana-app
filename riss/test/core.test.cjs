const test = require("node:test"), assert = require("node:assert"), C = require("../core.js");
const rnd = (n, s = 1) => Uint8Array.from({ length: n }, (_, i) => C.hash(s, i) * 256);
const rip = (a, c, s = 5) => ({ a, s, p: Array(C.knots(a)).fill(c) });

test("Lichtcode: kommt trotz 40 % verlorener Bilder an, mit wenig Mehraufwand", () => {
  for (const n of [1, 399, 401, 26000, 90000]) {
    const d = rnd(n), s = C.Sender(d, 400), r = C.Receiver(); let got = 0, out;
    for (let q = 7; q < 5000; q++) { if (C.hash(9, q) < 0.4) continue; got++; out = r.push(s.frame(q)); if (out instanceof Uint8Array) break; }
    assert.deepEqual(out, d); assert.ok(got <= s.K + 12, `${got} Bilder für ${s.K} Blöcke`);
  }
});
test("Lichtcode: wechselt auf einen neuen Sender, ignoriert Fremdes", () => {
  const a = C.Sender(rnd(5000, 1), 400), d = rnd(3000, 2), b = C.Sender(d, 400), r = C.Receiver();
  r.push(a.frame(0)); r.push(a.frame(1)); assert.equal(r.push(new Uint8Array([1, 2, 3])), null);
  let out; for (let q = 0; q < 60 && !(out instanceof Uint8Array); q++) out = r.push(b.frame(q));
  assert.deepEqual(out, d);
});
test("Stücke: jeder Punkt gehört zu genau einem Stück", () => {
  let rips = [rip(0, 300)], ps = C.split(rips, [[]], 0);
  rips = [...rips, rip(1, 500, 8)]; ps = C.split(rips, ps, 1);
  rips = [...rips, rip(0, 500, 11)]; ps = C.split(rips, ps, 2);
  assert.equal(ps.length, 4);
  for (let i = 0; i < 4000; i++) { const x = C.hash(1, i) * C.W, y = C.hash(2, i) * C.H; assert.equal(ps.filter((p) => C.inside(rips, p, x, y)).length, 1); }
  assert.ok(Math.abs(ps.reduce((n, p) => n + C.measure(rips, p).area, 0) - 1) < 1e-9);
});
test("Paket: hin und zurück, kaputte Pakete werden abgelehnt", () => {
  const rips = [rip(0, 360)], ps = C.split(rips, [[]], 0);
  const meta = { v: 1, id: "abcdef123456", m: "give", to: 1, t: 1e12, u: 0, r: rips, ps, n: ["Jo", "Zoë"], h: [0, 1] };
  const b = C.pack(meta, [{ i: 1, box: [1, 2, 3, 4], jpg: rnd(500), note: "hé" }]), u = C.unpack(b);
  assert.equal(u.names[1], "Zoë"); assert.equal(u.parts[0].note, "hé"); assert.deepEqual(u.parts[0].jpg, rnd(500));
  assert.equal(C.unpack(b.slice(0, 700)), null); assert.equal(C.unpack(rnd(900)), null);
  assert.equal(C.unpack(C.pack({ ...meta, ps: [[[9, 0]], []] }, [])), null);
  assert.equal(C.unpack(C.pack({ ...meta, id: "<img>" }, [])), null);
});
test("Tage zählen nach Kalender", () => {
  assert.equal(C.days(new Date(2026, 11, 31, 23, 50), new Date(2027, 0, 1, 0, 5)), 1);
  assert.equal(C.days(new Date(2027, 2, 1), new Date(2027, 3, 1)), 31);
});
