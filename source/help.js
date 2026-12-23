// "Talk to a person I trust": a girl can send an anonymous message to a trusted adult of her school
// (a trusted teacher, the school social worker, the school nurse …), chosen by her.
//
// How it stays anonymous and private:
//  - The girl gets a secret code (a picture + 3 digits, e.g. 🦋 427). No name, no device id, no IP is stored.
//  - End-to-end encrypted: her device seals what happened (topic, her words, her language) for the trusted
//    adult's own device key (public/seal.js). This server stores only the sealed envelope and cannot read it.
//  - The alert to the adult says only "a new message" (and "urgent" if she chose it): no code, no topic, no words.
//  - The adult opens it in the helper inbox (helfer.html): PIN to fetch, her device key to decrypt.
//  - "Read" status: with her code the girl sees that the adult has read it – she is never left wondering.
//  - Nobody is left alone: if a message is not read in time (urgent: 4 h, else 48 h), a deputy gets an alert
//    (only that a message is waiting – she cannot read it). The girl's choice of who reads her words stays.
//  - Messages are deleted automatically after keepDays (default 14), or when the adult marks them done.
//
// Setup (per school): HANA_HELPERS=/path/helpers.json, see helpers.example.json. Each adult creates her
// device key in helfer.html and the school adds the shown key to her entry ("keys").
// Optional: HANA_HELP_STORE=/path/help-store.json keeps open messages across restarts (on the school's own server).
import fs from "node:fs";
import crypto from "node:crypto";

const CONFIG_PATH = process.env.HANA_HELPERS || "";
const STORE_PATH = process.env.HANA_HELP_STORE || "";
export const CODE_PICS = ["🦋", "🐱", "🐶", "🐰", "🦊", "🐼", "🐨", "🦁", "🐸", "🐢", "🐬", "🦄"];
const KINDS = {
  touch: { de: "Jemand hat sie angefasst", en: "Someone touched her" },
  words: { de: "Jemand sagt oder schickt ihr sexuelle Sachen", en: "Someone says or sends her sexual things" },
  fear: { de: "Sie hat Angst vor jemandem", en: "She is afraid of someone" },
  other: { de: "Etwas anderes", en: "Something else" },
  none: { de: "Sie möchte nichts dazu sagen", en: "She did not say" },
};

let config = { lang: "Deutsch", helpers: [], keepDays: 14, inboxUrl: "", deputy: null, escalateHours: { urgent: 4, normal: 48 } };
if (CONFIG_PATH) {
  try {
    const raw = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));
    config = { ...config, ...raw };
    config.helpers = (raw.helpers || []).filter((h) => h.id && h.name && String(h.pin || "").length >= 6);
    if (config.helpers.length < (raw.helpers || []).length) console.error("helpers: entries without id, name or a PIN of at least 6 digits were skipped");
    for (const h of config.helpers) {
      h.keys = (h.keys || []).filter((k) => k && k.kty === "EC" && k.crv === "P-256" && typeof k.x === "string" && typeof k.y === "string")
        .map((k) => ({ kty: "EC", crv: "P-256", x: k.x, y: k.y }));
      if (!h.keys.length) console.error(`helpers: ${h.id} has no device key yet – her messages are NOT end-to-end encrypted. Create one in helfer.html.`);
    }
  } catch (err) {
    console.error("helpers: could not read", CONFIG_PATH, err.message);
  }
}
const ui = config.uiLang === "en" ? "en" : "de";

// ---------- store (memory, optionally a file on the school's server) ----------
let items = [];
if (STORE_PATH) { try { items = JSON.parse(fs.readFileSync(STORE_PATH, "utf8")); } catch { items = []; } }
let saveTimer = null;
function save() {
  if (!STORE_PATH) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => fs.writeFile(STORE_PATH, JSON.stringify(items), { mode: 0o600 }, () => {}), 200);
}
function prune() {
  const cutoff = Date.now() - config.keepDays * 86400_000;
  const before = items.length;
  items = items.filter((m) => m.created > cutoff);
  if (items.length !== before) save();
}
setInterval(prune, 3600_000).unref();
prune();

// ---------- small rate limiter: protects codes and PINs from guessing ----------
const hits = new Map();
function tooMany(key, max, windowMs) {
  const now = Date.now();
  const list = (hits.get(key) || []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(key, list);
  return list.length > max;
}
setInterval(() => hits.clear(), 3600_000).unref();

const sameText = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};
const helperByPin = (pin) => config.helpers.find((h) => sameText(h.pin, pin));
const publicHelper = (h) => ({ id: h.id, name: h.name, role: h.role || "", emoji: h.emoji || "🌻", keys: h.keys || [] });

// Unread for too long → the deputy hears about it (once per message).
function checkUnread() {
  const now = Date.now();
  for (const m of items) {
    if (m.seenAt || m.escalated) continue;
    const hours = m.urgent ? config.escalateHours.urgent : config.escalateHours.normal;
    if (now - m.created < hours * 3600_000) continue;
    const helper = config.helpers.find((h) => h.id === m.to);
    m.escalated = now;
    save();
    if (helper) escalate(helper, m, hours);
  }
}
setInterval(checkUnread, 10 * 60_000).unref();

// Codes are short so a 9-year-old can remember them. Guessing is stopped twice: per address, and for the
// whole server (many wrong codes from anywhere pause all code checks for a while).
let wrongCodes = [];
function codeGuessingPaused() {
  const now = Date.now();
  wrongCodes = wrongCodes.filter((t) => now - t < 3600_000);
  return wrongCodes.length >= 60;
}

const validSealed = (s, helper) => s && s.v === 1 && s.epk && Array.isArray(s.boxes) && s.boxes.length >= 1 && s.boxes.length <= 8
  && s.boxes.every((b) => typeof b.kid === "string" && typeof b.iv === "string" && typeof b.ct === "string" && b.ct.length <= 8000)
  && helper.keys.length > 0;

function newCode() {
  for (;;) {
    const pic = CODE_PICS[crypto.randomInt(CODE_PICS.length)];
    const num = String(crypto.randomInt(100, 1000));
    if (!items.some((m) => m.pic === pic && m.num === num)) return { pic, num };
  }
}

// Alerts go through outside services (ntfy, e-mail or Signal bridges), so they carry nothing about her:
// no code, no topic, no words – only that a message is waiting, and whether she marked it urgent.
async function notify(helper, item) {
  if (!helper.notify) return;
  const where = config.inboxUrl ? ": " + config.inboxUrl : ".";
  const text = ui === "de"
    ? `Hana: Eine neue Nachricht wartet auf dich${item.urgent ? " – DRINGEND, bitte heute" : ""}. Öffne dein Helfer-Postfach${where}`
    : `Hana: A new message is waiting for you${item.urgent ? " – URGENT, please today" : ""}. Open your helper inbox${where}`;
  await post(helper.notify, text, item.urgent);
}
async function escalate(helper, item, hours) {
  const deputy = config.helpers.find((h) => h.id === helper.deputy) || config.deputy;
  if (!deputy?.notify) return;
  const text = ui === "de"
    ? `Hana: Eine Nachricht an ${helper.name} ist seit ${hours} Stunden ungelesen${item.urgent ? " (DRINGEND)" : ""}. Bitte erreiche ${helper.name} oder vertritt sie nach eurem Schutzkonzept. Den Inhalt kannst nur ${helper.name} lesen.`
    : `Hana: A message to ${helper.name} has been unread for ${hours} hours${item.urgent ? " (URGENT)" : ""}. Please reach ${helper.name} or stand in for her as your protection plan says. Only ${helper.name} can read its content.`;
  await post(deputy.notify, text, true);
}
async function post(url, text, urgent) {
  try {
    // Works with ntfy, Gotify-style or any webhook that takes a plain text body (Signal/e-mail bridges).
    await fetch(helper.notify, {
      method: "POST",
      headers: { "Content-Type": "text/plain; charset=utf-8", Title: "Hana", Priority: urgent ? "high" : "default" },
      body: text,
      signal: AbortSignal.timeout(8000),
    });
  } catch (err) {
    console.error("help notify failed:", err?.name);
  }
}

export function createHelp({ readJson, json, send, translate, kioskOk, clientKey }) {
  const ip = (req) => (clientKey ? clientKey(req) : req.socket.remoteAddress || "?");

  // Girl: which trusted adults can she choose from?
  function helpers(req, res) {
    json(res, 200, { helpers: config.helpers.map(publicHelper) });
  }

  // Girl: send the anonymous message.
  async function create(req, res) {
    if (!kioskOk(req)) return send(res, 401, "Unknown device");
    if (tooMany("create:" + ip(req), 6, 10 * 60_000)) return send(res, 429, "Slow down");
    let p;
    try { p = await readJson(req); } catch { return send(res, 400, "Bad request"); }
    const helper = config.helpers.find((h) => h.id === p.to);
    if (!helper) return send(res, 404, "Unknown helper");
    const code = newCode();
    const base = { id: crypto.randomUUID(), to: helper.id, ...code, urgent: !!p.urgent, created: Date.now(), seenAt: 0, reply: "", replyTranslated: "" };
    if (helper.keys.length) {
      // End-to-end encrypted: only the sealed envelope is kept. Plain text is refused for this adult.
      if (!validSealed(p.sealed, helper)) return send(res, 400, "Sealed message required");
      items.push({ ...base, sealed: p.sealed });
      save();
      json(res, 200, { code });
      notify(helper, base);
      return;
    }
    // Older setup without a device key: readable by this server (the school should create a key).
    const text = String(p.text || "").trim().slice(0, 800);
    const lang = String(p.lang || "").slice(0, 40);
    const item = { ...base, kind: KINDS[p.kind] ? p.kind : "none", text, lang, textTranslated: "" };
    items.push(item);
    save();
    json(res, 200, { code });
    notify(helper, item);
    if (text && translate) {
      item.textTranslated = (await translate(text, config.lang)) || "";
      save();
    }
  }

  // Girl: read the answer with her code.
  async function check(req, res) {
    if (!kioskOk(req)) return send(res, 401, "Unknown device"); // codes can only be tried on Hana's own tablets
    if (tooMany("check:" + ip(req), 12, 10 * 60_000) || codeGuessingPaused()) return send(res, 429, "Slow down");
    let p;
    try { p = await readJson(req); } catch { return send(res, 400, "Bad request"); }
    const num = String(p.num || "").trim();
    const item = items.find((m) => m.pic === p.pic && m.num === num);
    if (!item) { wrongCodes.push(Date.now()); return json(res, 200, { status: "unknown" }); }
    const helper = config.helpers.find((h) => h.id === item.to);
    if (!item.reply) return json(res, 200, item.seenAt ? { status: "seen", from: helper?.name || "" } : { status: "waiting" });
    json(res, 200, { status: "answered", from: helper?.name || "", reply: item.replyTranslated || item.reply });
  }

  // Trusted adult: inbox, with personal PIN.
  async function inbox(req, res) {
    if (tooMany("pin:" + ip(req), 20, 10 * 60_000)) return send(res, 429, "Slow down");
    const helper = helperByPin(req.headers["x-helper-pin"] || "");
    if (!helper) return send(res, 401, "Wrong PIN");
    prune();
    const mine = items.filter((m) => m.to === helper.id).sort((a, b) => b.created - a.created)
      .map((m) => (m.sealed ? m : { ...m, kindText: KINDS[m.kind]?.[ui] || "" }));
    json(res, 200, { name: helper.name, items: mine, keepDays: config.keepDays, keyCount: helper.keys.length, keys: helper.keys, lang: config.lang });
  }

  async function reply(req, res) {
    if (tooMany("pin:" + ip(req), 20, 10 * 60_000)) return send(res, 429, "Slow down");
    const helper = helperByPin(req.headers["x-helper-pin"] || "");
    if (!helper) return send(res, 401, "Wrong PIN");
    let p;
    try { p = await readJson(req); } catch { return send(res, 400, "Bad request"); }
    const item = items.find((m) => m.id === p.id && m.to === helper.id);
    if (!item) return send(res, 404, "Not found");
    item.reply = String(p.text || "").trim().slice(0, 800);
    item.replyTranslated = String(p.translated || "").trim().slice(0, 1600); // translated on her own device, if it can
    // Only her (sealed) language comes from the adult's device; it is used for this one translation and not kept.
    const lang = item.lang || String(p.lang || "").slice(0, 40);
    if (item.reply && !item.replyTranslated && lang && translate) item.replyTranslated = (await translate(item.reply, lang)) || "";
    save();
    json(res, 200, { ok: true, replyTranslated: item.replyTranslated });
  }

  // The adult opened it: the girl can now see "read" with her code, and no deputy alert is needed.
  async function seen(req, res) {
    if (tooMany("pin:" + ip(req), 20, 10 * 60_000)) return send(res, 429, "Slow down");
    const helper = helperByPin(req.headers["x-helper-pin"] || "");
    if (!helper) return send(res, 401, "Wrong PIN");
    let p;
    try { p = await readJson(req); } catch { return send(res, 400, "Bad request"); }
    const item = items.find((m) => m.id === p.id && m.to === helper.id);
    if (!item) return send(res, 404, "Not found");
    if (!item.seenAt) { item.seenAt = Date.now(); save(); }
    json(res, 200, { ok: true });
  }

  // Only when the adult asks for it (her browser cannot translate on the device): one translation, not kept.
  async function translateFor(req, res) {
    if (tooMany("pin:" + ip(req), 20, 10 * 60_000)) return send(res, 429, "Slow down");
    const helper = helperByPin(req.headers["x-helper-pin"] || "");
    if (!helper) return send(res, 401, "Wrong PIN");
    let p;
    try { p = await readJson(req); } catch { return send(res, 400, "Bad request"); }
    const text = String(p.text || "").trim().slice(0, 1600);
    const to = String(p.to || config.lang).slice(0, 40);
    json(res, 200, { text: text && translate ? (await translate(text, to)) || "" : "" });
  }

  async function done(req, res) {
    if (tooMany("pin:" + ip(req), 20, 10 * 60_000)) return send(res, 429, "Slow down");
    const helper = helperByPin(req.headers["x-helper-pin"] || "");
    if (!helper) return send(res, 401, "Wrong PIN");
    let p;
    try { p = await readJson(req); } catch { return send(res, 400, "Bad request"); }
    items = items.filter((m) => !(m.id === p.id && m.to === helper.id));
    save();
    json(res, 200, { ok: true });
  }

  return { helpers, create, check, inbox, reply, seen, translateFor, done };
}
