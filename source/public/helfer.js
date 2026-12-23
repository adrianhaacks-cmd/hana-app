// Hana helper inbox: trusted adults read the anonymous messages sent to them and answer them.
// The PIN is kept only in this tab's memory (not stored on the device).
// Messages are end-to-end encrypted for this device's own key (seal.js): the server cannot read them.
import { open, deviceKey, keyId, keyPictures, forgetDeviceKey } from "./seal.js";

let pin = "";
const $ = (id) => document.getElementById(id);
const KINDS = {
  touch: "Jemand hat sie angefasst",
  words: "Jemand sagt oder schickt ihr sexuelle Sachen",
  fear: "Sie hat Angst vor jemandem",
  other: "Etwas anderes",
  none: "Sie möchte nichts dazu sagen",
};

async function api(path, body) {
  const res = await fetch(path, {
    method: body ? "POST" : "GET",
    headers: { "X-Helper-Pin": pin, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  if (res.status === 401) throw new Error("pin");
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

const fmt = (ms) => new Date(ms).toLocaleString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const langCode = (lang) => /\(([a-z-]+)\)/i.exec(lang || "")?.[1] || "";

// Translation on this device first (browsers with a built-in translator): nothing leaves the device.
async function localTranslate(text, from, to) {
  if (!text || !from || !to || from.split("-")[0] === to.split("-")[0] || !("Translator" in self)) return "";
  const short = (x) => x.split("-")[0];
  const pair = { sourceLanguage: short(from), targetLanguage: short(to) };
  const work = (async () => {
    // Only a language pack that is already on the device: never wait for a download.
    if ((await self.Translator.availability(pair)) !== "available") return "";
    const tr = await self.Translator.create(pair);
    return await tr.translate(text);
  })().catch(() => "");
  // Never let a slow or stuck built-in translator hold up an answer to her.
  return Promise.race([work, new Promise((r) => setTimeout(() => r(""), 4000))]);
}

let myKey = null;
async function load() {
  let data;
  try { data = await api("/api/helper/inbox"); } catch (err) { return logout(err.message === "pin" ? "Diese PIN stimmt nicht." : "Gerade keine Verbindung."); }
  $("login").hidden = true; $("inbox").hidden = false; $("logout").hidden = false;
  myKey = await deviceKey().catch(() => null);
  $("hello").textContent = `Hallo ${data.name} – ${data.items.length ? `${data.items.length} Nachricht${data.items.length > 1 ? "en" : ""}` : "keine neuen Nachrichten"}`;
  $("keep").textContent = `Nachrichten werden nach ${data.keepDays} Tagen automatisch gelöscht. Schreib in Antworten keine Namen und keine Orte, die andere erkennen könnten.`;
  await showDevice(data);
  const cards = [];
  for (const m of data.items) cards.push(await card(m, data));
  $("list").replaceChildren(...cards);
}

// ---------- this device's key ----------
async function showDevice(data) {
  const box = $("device");
  box.replaceChildren(el("h2", "", "🔒 Verschlüsselung auf diesem Gerät"));
  const registered = await Promise.all((data.keys || []).map(keyId));
  if (!myKey) {
    box.append(el("p", "", data.keyCount
      ? "Dieses Gerät hat noch keinen Schlüssel. Nachrichten an dich kannst du nur auf deinem Gerät mit Schlüssel lesen. Für ein zusätzliches Gerät: hier einen Schlüssel erstellen und eintragen lassen."
      : "Wichtig: Nachrichten an dich sind noch nicht Ende-zu-Ende-verschlüsselt. Erstelle hier einen Schlüssel und gib ihn der Person, die Hana an eurer Schule einrichtet."));
    const make = el("button", "", "Schlüssel für dieses Gerät erstellen");
    make.onclick = async () => { myKey = await deviceKey(true); load(); };
    box.append(make);
    return;
  }
  const pics = await keyPictures(myKey.publicJwk);
  const known = registered.includes(myKey.kid);
  box.append(
    el("p", known ? "ok" : "err", known ? "✓ Dieses Gerät ist eingetragen. Nur hier kann gelesen werden, was dir geschickt wird – der Server nicht."
      : "Dieser Schlüssel ist noch nicht eingetragen. Gib ihn der Person, die Hana einrichtet. Bis dahin können Mädchen dir noch nicht verschlüsselt schreiben."),
    el("p", "muted", "Erkennungsbild deines Schlüssels (zum Vergleichen beim Eintragen):"),
    el("p", "keypics", pics),
  );
  const row = el("div", "row");
  const copy = el("button", known ? "ghost" : "", "Öffentlichen Schlüssel kopieren");
  copy.onclick = async () => {
    const text = JSON.stringify(myKey.publicJwk);
    try { await navigator.clipboard.writeText(text); copy.textContent = "Kopiert ✓"; } catch { prompt("Öffentlicher Schlüssel:", text); }
  };
  const drop = el("button", "ghost", "Schlüssel von diesem Gerät löschen");
  drop.onclick = async () => {
    if (!confirm("Danach kann dieses Gerät die Nachrichten an dich nicht mehr öffnen. Wirklich löschen?")) return;
    await forgetDeviceKey(); myKey = null; load();
  };
  row.append(copy, drop);
  box.append(row, el("p", "muted", "Der private Schlüssel kann nicht kopiert oder ausgelesen werden – auch nicht von dieser Seite. Geht das Gerät verloren, erstellst du auf einem neuen Gerät einen neuen Schlüssel."));
}

// ---------- one message ----------
async function card(m, data) {
  const box = el("article", `box item${m.urgent ? " urgent" : ""}`);
  const head = el("div", "row");
  head.append(el("span", "code", `${m.pic} ${m.num}`));
  box.append(head);

  let msg = m; // older, unencrypted messages carry their fields directly
  if (m.sealed) {
    head.append(el("span", "tag lock", "🔒 Ende-zu-Ende-verschlüsselt"));
    if (!myKey) { box.append(el("p", "err", "Verschlüsselt für dein Gerät mit Schlüssel. Öffne das Postfach dort.")); return withDone(box, m); }
    try { msg = await open(m.sealed, myKey.privateKey, myKey.kid); }
    catch { box.append(el("p", "err", "Diese Nachricht wurde für ein anderes deiner Geräte verschlüsselt. Öffne das Postfach dort.")); return withDone(box, m); }
    if (!m.seenAt) api("/api/helper/seen", { id: m.id }).catch(() => {}); // she can now see "read" with her code
  }
  head.append(el("span", "tag", m.kindText || KINDS[msg.kind] || KINDS.none));
  if (m.urgent) head.append(el("span", "tag red", "Dringend – heute"));
  box.append(el("p", "muted", `${fmt(m.created)} · Sprache: ${msg.lang || "?"}${m.seenAt ? " · Sie sieht: gelesen" : ""}`));

  const from = langCode(msg.lang);
  if (msg.text) {
    if (m.textTranslated) box.append(el("p", "muted", "Übersetzt:"), el("div", "msg", m.textTranslated), el("p", "muted", "Original:"));
    box.append(el("div", "msg", msg.text));
    if (m.sealed && from && from !== "de") {
      const out = el("div", "msg");
      out.hidden = true;
      const tr = el("button", "ghost", "Übersetzen");
      tr.onclick = async () => {
        tr.disabled = true;
        let text = await localTranslate(msg.text, from, "de");
        let note = "Auf diesem Gerät übersetzt – nichts wurde verschickt.";
        if (!text && confirm("Dein Browser kann das nicht selbst übersetzen. Soll der Text dafür einmal an die Übersetzungs-KI geschickt werden? Er wird dort nicht gespeichert.")) {
          try { text = (await api("/api/helper/translate", { text: msg.text, to: data.lang || "Deutsch" })).text; } catch { text = ""; }
          note = "Über die Übersetzungs-KI übersetzt (nicht gespeichert).";
        }
        tr.disabled = false;
        if (text) { out.textContent = text; out.hidden = false; tr.replaceWith(el("p", "muted", note)); }
      };
      box.append(tr, out);
    }
  } else box.append(el("p", "muted", "Sie hat keinen Text geschrieben. Sie kommt vielleicht mit ihrem Code zu dir."));

  const form = el("form");
  const ta = el("textarea");
  ta.rows = 3; ta.maxLength = 800;
  ta.placeholder = "Kurze Antwort an sie, z. B.: „Danke, dass du mir schreibst. Komm morgen in der großen Pause in Raum 12. Ich bin für dich da.“";
  ta.setAttribute("aria-label", `Antwort an ${m.pic} ${m.num}`);
  ta.value = m.reply || "";
  const status = el("p", "muted", m.reply ? (m.replyTranslated ? `Sie liest: ${m.replyTranslated}` : "Antwort gespeichert.") : "Sie kann die Antwort mit ihrem Code auf jedem Hana-Gerät der Schule lesen – in ihrer Sprache. Antworten sind nicht Ende-zu-Ende-verschlüsselt: keine Namen, keine Details.");
  const row = el("div", "row");
  const sendBtn = el("button", "", m.reply ? "Antwort ändern" : "Antwort senden");
  row.append(sendBtn);
  form.append(ta, row, status);
  form.onsubmit = async (e) => {
    e.preventDefault();
    sendBtn.disabled = true;
    try {
      const translated = from && from !== "de" ? await localTranslate(ta.value, "de", from) : "";
      const r = await api("/api/helper/reply", { id: m.id, text: ta.value, translated, lang: msg.lang || "" });
      status.textContent = r.replyTranslated ? `Gespeichert. Sie liest: ${r.replyTranslated}` : "Gespeichert.";
    } catch { status.textContent = "Das hat nicht geklappt. Bitte noch einmal."; }
    sendBtn.disabled = false;
  };
  box.append(form);
  return withDone(box, m, row, status);
}

function withDone(box, m, row, status) {
  const doneBtn = el("button", "ghost", "Erledigt – löschen");
  doneBtn.type = "button";
  doneBtn.onclick = async () => {
    if (!confirm("Diese Nachricht endgültig löschen?")) return;
    try { await api("/api/helper/done", { id: m.id }); box.remove(); } catch { if (status) status.textContent = "Das hat nicht geklappt."; }
  };
  (row || box).append(doneBtn);
  return box;
}

function logout(msg) {
  pin = "";
  $("login").hidden = false; $("inbox").hidden = true; $("logout").hidden = true;
  $("list").replaceChildren();
  $("device").replaceChildren();
  $("loginErr").hidden = !msg; $("loginErr").textContent = msg || "";
}

$("loginForm").onsubmit = (e) => { e.preventDefault(); pin = $("pin").value.trim(); $("pin").value = ""; load(); };
$("logout").onclick = () => logout();
setInterval(() => { if (pin && !document.querySelector("textarea:focus")) load(); }, 60_000);
// Leave nothing behind when the tab is hidden for long.
let hiddenAt = 0;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (pin && Date.now() - hiddenAt > 15 * 60_000) logout("Aus Sicherheitsgründen abgemeldet.");
});
