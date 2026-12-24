// Hana server: serves the kiosk web app and relays questions to Claude.
// Privacy by design: nothing is stored or logged — no questions, no answers, no IPs.
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";
import { SYSTEM_PROMPT, SIMPLE_PROMPT } from "./prompt.js";
import { createHelp } from "./help.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(here, "public");
const PORT = Number(process.env.PORT || 8080);
const MOCK = process.env.HANA_MOCK === "1";
// Organisation shown once on the start screen ("by …"), e.g. HANA_BRAND="New Roots". Default: slashsociety.
// Every version works the same way (public/einfach.html); HANA_UI only picks the look:
// "standard" (default, clean), "einfach" (round and playful, simpler answers for 9–16) or "slash" (slashsociety brand).
const SKIN = ["einfach", "standard", "slash"].includes(process.env.HANA_UI) ? process.env.HANA_UI : "standard";
const HOME = "einfach.html";
const BRAND = (process.env.HANA_BRAND || "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`).slice(0, 60);
const KIOSK_TOKEN = process.env.HANA_KIOSK_TOKEN || ""; // optional: only registered tablets may ask
const EFFORT = process.env.HANA_EFFORT || "low"; // chat answers: low effort = fast, short replies
const MAX_TURNS = 12; // history sent per request (kept only in the tablet's memory)
const MAX_CHARS = 1500;
// Speech-to-text sidecar (stt/stt_server.py). Set to "" to switch server-side speech input off.
const STT_URL = process.env.HANA_STT_URL ?? "http://127.0.0.1:8100";
const STT_MAX_BYTES = 30 * 16000 * 2 + 1024; // 30 s of 16 kHz mono 16-bit WAV
const STT_LANGS = new Set(["en","fr","es","pt","sw","ar","hi","bn","ur","ne","am","ha","yo","ig","zu","so","rw","id","fil","vi","my","ps","fa","tr","de"]);

// The phone app (build-app.mjs) lives on another address, e.g. GitHub Pages. Only the addresses listed here
// may ask: HANA_ALLOW_ORIGINS="https://name.github.io" (comma-separated). Default: none (same address only).
const ALLOW_ORIGINS = new Set((process.env.HANA_ALLOW_ORIGINS || "").split(",").map((x) => x.trim().replace(/\/$/, "")).filter(Boolean));
// Behind a hosting proxy (Render, Fly, Railway …) every request comes from the proxy: set HANA_TRUST_PROXY=1
// so the rate limit counts each phone on its own. The address is only used in memory and never stored.
const TRUST_PROXY = process.env.HANA_TRUST_PROXY === "1";
const clientKey = (req) => (TRUST_PROXY && String(req.headers["x-forwarded-for"] || "").split(",")[0].trim()) || req.socket.remoteAddress || "?";
function cors(req, res) {
  const origin = req.headers.origin;
  if (!origin || !ALLOW_ORIGINS.has(origin)) return false;
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Kiosk-Token");
  res.setHeader("Access-Control-Max-Age", "86400");
  return true;
}

// A request from a web page on another address is refused (browsers always send Origin).
const foreignOrigin = (req) => {
  const o = req.headers.origin;
  if (!o || ALLOW_ORIGINS.has(o)) return false;
  try { return new URL(o).host !== req.headers.host; } catch { return true; }
};
// Cost guard: at most HANA_DAILY_LIMIT questions per day for the whole server (default 3000). Only a count.
const DAILY_LIMIT = Number(process.env.HANA_DAILY_LIMIT || 3000);
let day = "", dayCount = 0;
function underDailyLimit() {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) { day = today; dayCount = 0; }
  return ++dayCount <= DAILY_LIMIT;
}

const client = MOCK ? null : new Anthropic();
if (!MOCK && !process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN)
  console.error("WARNUNG: ANTHROPIC_API_KEY fehlt. Hana kann keine Fragen beantworten, bis der Schlüssel eingetragen ist.");

// --- tiny in-memory rate limiter (per connection address, never persisted or logged) ---
const buckets = new Map();
function allowed(key) {
  const now = Date.now();
  const b = buckets.get(key) || { tokens: 20, ts: now };
  b.tokens = Math.min(20, b.tokens + ((now - b.ts) / 60000) * 20); // 20 questions/min per tablet
  b.ts = now;
  if (b.tokens < 1) return false;
  b.tokens -= 1;
  buckets.set(key, b);
  return true;
}
setInterval(() => buckets.clear(), 10 * 60000).unref();

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json",
  ".json": "application/json",
};

const SECURITY_HEADERS = {
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "Permissions-Policy": "camera=(), geolocation=(), microphone=(self)",
  "Content-Security-Policy":
    "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'",
};

async function serveStatic(req, res) {
  const url = new URL(req.url, "http://x");
  const page = url.pathname === "/" || url.pathname === "/index.html" ? HOME : url.pathname;
  let file = path.normalize(path.join(PUBLIC, page));
  if (!file.startsWith(PUBLIC + path.sep)) return send(res, 403, "Forbidden");
  try {
    let data = await fs.readFile(file);
    if (file.endsWith(path.sep + HOME)) {
      let html = data.toString("utf8").replace('data-skin="einfach"', `data-skin="${SKIN}"`);
      if (SKIN === "slash") html = html.replace(/icon\.svg/g, "icon-slash.svg");
      data = html;
    }
    if (BRAND && file.endsWith(".html"))
      data = data.toString("utf8").replace('<span class="wm">slashsociety</span>', `<span class="wm">${BRAND}</span>`);
    res.writeHead(200, {
      ...SECURITY_HEADERS,
      "Content-Type": TYPES[path.extname(file)] || "application/octet-stream",
      "Cache-Control": "no-cache",
    });
    res.end(data);
  } catch {
    send(res, 404, "Not found");
  }
}

function send(res, code, text) {
  res.writeHead(code, { ...SECURITY_HEADERS, "Content-Type": "text/plain; charset=utf-8" });
  res.end(text);
}

async function readJson(req) {
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 64_000) throw new Error("too large");
  }
  const data = JSON.parse(body);
  // Only a plain object is a valid request ("null", numbers or lists would break the handlers).
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("not an object");
  return data;
}

function cleanHistory(history) {
  if (!Array.isArray(history)) return [];
  const msgs = history
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_CHARS) }))
    .slice(-MAX_TURNS);
  while (msgs.length && msgs[0].role !== "user") msgs.shift(); // must start with a user turn
  return msgs;
}

async function handleAsk(req, res) {
  if (KIOSK_TOKEN && req.headers["x-kiosk-token"] !== KIOSK_TOKEN) return send(res, 401, "Unknown device");
  if (foreignOrigin(req)) return send(res, 403, "Forbidden");
  if (!allowed(clientKey(req))) return send(res, 429, "Slow down");
  if (!underDailyLimit()) return send(res, 429, "Busy today");

  let payload;
  try {
    payload = await readJson(req);
  } catch {
    return send(res, 400, "Bad request");
  }
  const question = String(payload.question || "").trim().slice(0, MAX_CHARS);
  if (!question) return send(res, 400, "Empty question");
  const langHint = String(payload.lang || "").slice(0, 40);
  const simple = payload.style === "simple"; // "Hana einfach": extra rules for younger girls
  const messages = [...cleanHistory(payload.history), { role: "user", content: question }];

  res.writeHead(200, {
    ...SECURITY_HEADERS,
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-store",
    Connection: "keep-alive",
  });
  const emit = (obj) => res.write(`data: ${JSON.stringify(obj)}\n\n`);

  if (MOCK) {
    const demo =
      "This is demo mode. Your period is normal and healthy. Each month the womb builds a soft lining, and when no baby grows, it flows out as blood. You can ask me anything else.";
    for (const word of demo.split(" ")) {
      emit({ text: word + " " });
      await new Promise((r) => setTimeout(r, 40));
    }
    emit({ done: true });
    return res.end();
  }

  const controller = new AbortController();
  res.on("close", () => controller.abort());

  const system = [
    { type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral", ttl: "1h" } },
    ...(simple ? [{ type: "text", text: SIMPLE_PROMPT, cache_control: { type: "ephemeral", ttl: "1h" } }] : []),
    // Volatile hint goes after the cached block.
    ...(langHint ? [{ type: "text", text: `The selected language is: ${langHint}. Still answer in the language she actually speaks.` }] : []),
  ];
  // First with the safety fallback (another model answers if one declines). Some accounts do not have
  // that feature yet: then once more as a plain request, before anything was sent to her.
  let sent = false;
  const run = async (plain) => {
    const params = { model: "claude-opus-5-5", max_tokens: 4000, output_config: { effort: EFFORT }, system, messages };
    const stream = plain
      ? client.messages.stream(params, { signal: controller.signal })
      : client.beta.messages.stream({ ...params, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" }, { signal: controller.signal });
    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        sent = true;
        emit({ text: event.delta.text });
      }
    }
    return { final: await stream.finalMessage() };
  };

  try {
    let result;
    try { result = await run(false); }
    catch (err) {
      // Nothing reached her yet: try once more without the fallback feature (some accounts lack it).
      if (controller.signal.aborted || sent || err?.status === 401 || err?.status === 429) throw err;
      console.error("ask: first try failed, trying plain:", err?.constructor?.name, err?.status ?? "", String(err?.message || "").slice(0, 160));
      result = await run(true);
    }
    if (result.final.stop_reason === "refusal") emit({ refusal: true });
    emit({ done: true });
  } catch (err) {
    if (!controller.signal.aborted) {
      // Log only the error type and status — never the question. The status alone also goes to the app,
      // so a setup problem (wrong key, no credit) can be seen without reading the server's log.
      // The SDK's error text describes the problem (key, credit, model), never the question.
      const detail = String(err?.message || "").replace(/sk-ant-[\w-]+/g, "[key]").slice(0, 160);
      console.error("ask failed:", err?.constructor?.name, err?.status ?? "", detail);
      emit({ error: true, status: Number(err?.status) || 0, detail });
    }
  }
  res.end();
}

// Is the speech sidecar reachable? Checked at most once a minute.
let sttUp = false, sttChecked = 0;
async function sttAvailable() {
  if (MOCK) return true;
  if (!STT_URL) return false;
  if (Date.now() - sttChecked > 60_000) {
    sttChecked = Date.now();
    try { sttUp = (await fetch(`${STT_URL}/health`, { signal: AbortSignal.timeout(2000) })).ok; } catch { sttUp = false; }
  }
  return sttUp;
}

async function handleHealth(req, res) {
  res.writeHead(200, { ...SECURITY_HEADERS, "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify({ ok: true, stt: await sttAvailable() }));
}

// Voice -> text. The audio is only passed through in memory: never stored, never logged.
async function handleTranscribe(req, res) {
  if (KIOSK_TOKEN && req.headers["x-kiosk-token"] !== KIOSK_TOKEN) return send(res, 401, "Unknown device");
  if (!allowed(clientKey(req))) return send(res, 429, "Slow down");
  const lang = new URL(req.url, "http://x").searchParams.get("lang") || "";
  if (!STT_LANGS.has(lang)) return send(res, 400, "Unknown language");
  if (Number(req.headers["content-length"] || 0) > STT_MAX_BYTES) return send(res, 413, "Too long");
  const chunks = [];
  let size = 0;
  try {
    for await (const c of req) {
      size += c.length;
      if (size > STT_MAX_BYTES) return send(res, 413, "Too long");
      chunks.push(c);
    }
  } catch {
    return send(res, 400, "Bad request");
  }
  const json = (code, obj) => {
    res.writeHead(code, { ...SECURITY_HEADERS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
    res.end(JSON.stringify(obj));
  };
  if (MOCK) {
    await new Promise((r) => setTimeout(r, 300));
    return json(200, { text: size > 8000 ? "I am bleeding for the first time, what is happening?" : "" });
  }
  if (!STT_URL) return json(503, { error: "off" });
  try {
    const r = await fetch(`${STT_URL}/transcribe?lang=${lang}`, {
      method: "POST",
      headers: { "Content-Type": "audio/wav" },
      body: Buffer.concat(chunks),
      signal: AbortSignal.timeout(60_000),
    });
    const out = await r.json().catch(() => ({}));
    return json(r.ok ? 200 : 502, r.ok ? { text: String(out.text || "").slice(0, MAX_CHARS) } : { error: "stt" });
  } catch (err) {
    console.error("transcribe failed:", err?.name);
    sttChecked = 0;
    return json(502, { error: "stt" });
  }
}

function json(res, code, obj) {
  res.writeHead(code, { ...SECURITY_HEADERS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(obj));
}

// Short translations for the trusted-adult messages (girl → adult, adult → girl). Nothing is logged.
async function translate(text, target) {
  if (MOCK || !client || !text) return "";
  try {
    const msg = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 2000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      system: "You translate short messages between a child and a trusted adult at her school (a teacher, social worker or nurse). Translate the user's text into the target language. Keep the meaning, the tone and every detail exactly; use simple, warm words a 9-year-old understands when the target is the child's language. Output only the translation, nothing else.",
      messages: [{ role: "user", content: `Target language: ${target}\n\nText:\n${text}` }],
    });
    if (msg.stop_reason === "refusal") return "";
    return msg.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim();
  } catch (err) {
    console.error("translate failed:", err?.constructor?.name, err?.status ?? "");
    return "";
  }
}

const help = createHelp({
  readJson, json, send, translate, clientKey,
  kioskOk: (req) => !KIOSK_TOKEN || req.headers["x-kiosk-token"] === KIOSK_TOKEN,
});

// One bad request must never take Hana offline for everyone: any unexpected error ends only that request.
function guard(handler) {
  return (req, res) => Promise.resolve()
    .then(() => handler(req, res))
    .catch((err) => {
      console.error("request failed:", err?.constructor?.name); // never the content
      if (!res.headersSent) send(res, 500, "Error");
      else res.end();
    });
}

http
  .createServer(guard((req, res) => {
    // The phone app may only reach the question, speech and health endpoints from its own address.
    if (req.url.startsWith("/api/ask") || req.url.startsWith("/api/transcribe") || req.url.startsWith("/api/health")) {
      const ok = cors(req, res);
      if (req.method === "OPTIONS") { res.writeHead(ok ? 204 : 403, SECURITY_HEADERS); return res.end(); }
    }
    if (req.method === "GET" && req.url === "/api/helpers") return help.helpers(req, res);
    if (req.method === "POST" && req.url === "/api/help") return help.create(req, res);
    if (req.method === "POST" && req.url === "/api/help/check") return help.check(req, res);
    if (req.method === "GET" && req.url === "/api/helper/inbox") return help.inbox(req, res);
    if (req.method === "POST" && req.url === "/api/helper/reply") return help.reply(req, res);
    if (req.method === "POST" && req.url === "/api/helper/done") return help.done(req, res);
    if (req.method === "POST" && req.url === "/api/helper/seen") return help.seen(req, res);
    if (req.method === "POST" && req.url === "/api/helper/translate") return help.translateFor(req, res);
    if (req.method === "POST" && req.url.startsWith("/api/transcribe")) return handleTranscribe(req, res);
    if (req.method === "POST" && req.url === "/api/ask") return handleAsk(req, res);
    if (req.method === "GET" && req.url === "/api/health") return handleHealth(req, res);
    if (req.method === "GET") return serveStatic(req, res);
    send(res, 405, "Method not allowed");
  }))
  .listen(PORT, () => console.log(`Hana läuft auf http://localhost:${PORT}${MOCK ? " (Demo-Modus ohne KI)" : ""}`));
