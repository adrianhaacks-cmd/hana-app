// Hana einfach – the same Hana, rebuilt for girls from 9 to 16 (simple enough for a 9-year-old).
// Screens: hello (tap your language) → home (everything on one page, cards open in place) → talk (Hana's answers)
// and help ("someone touched me": a trusted adult of her choice, anonymously, with a secret code).
// Same privacy as the standard version: nothing stored, one tap deletes everything.
import { TOPICS, UI_TEXT, LANGUAGES } from "./knowledge.js";
import { seal } from "./seal.js";

const $ = (id) => document.getElementById(id);
const $$ = (sel) => [...document.querySelectorAll(sel)];
const IDLE_MS = 90_000, IDLE_WARN_S = 10;
// The look: "einfach" (round, playful), "standard" (clean) or "slash" (slashsociety brand). Same use everywhere.
const SKIN = document.documentElement.dataset.skin || "einfach";
const topic = (id) => TOPICS.find((x) => x.id === id);

// The home page: the six most important cards (first period, what is it, products, whom to tell …),
// the rest behind "More questions". Each opens right there.
const MAIN = ["first", "what", "use", "tell", "before", "why"];
const MORE = ["clean", "normal", "pain", "life", "doctor", "body", "feel"];
// After each answer in the talk, Hana suggests what usually comes next.
const NEXT = {
  first: ["what", "use", "tell"], what: ["first", "why", "use"], before: ["what", "first", "use"], why: ["normal", "pain"], use: ["clean", "tell"],
  tell: ["first", "feel"], clean: ["use", "normal"], normal: ["pain", "doctor"], pain: ["doctor", "feel"],
  life: ["use", "feel"], doctor: ["tell", "normal"], body: ["safe", "tell"], feel: ["tell", "safe"],
  safe: ["feel", "body"], ai: ["first", "what", "use"],
};

// ---------- device setup by the NGO (never by the girl) ----------
const params = new URLSearchParams(location.search);
let KIOSK_TOKEN = "", HELPLINE = "";
try {
  if (params.get("kiosk")) { localStorage.setItem("hanaKioskToken", params.get("kiosk")); history.replaceState(null, "", location.pathname); }
  if (params.get("helpline")) {
    localStorage.setItem("hanaHelpline", params.get("helpline").replace(/[^\d +\-]/g, "").slice(0, 20));
    history.replaceState(null, "", location.pathname);
  }
  KIOSK_TOKEN = localStorage.getItem("hanaKioskToken") || "";
  HELPLINE = localStorage.getItem("hanaHelpline") || "";
} catch { /* no storage: fine */ }

// ---------- AI, dictation and voice: own server, or the claude.ai artifact platform ----------
const IN_ARTIFACT = typeof self.claude?.use === "function";
// The phone app (build-app.mjs): everything runs on the device, nothing is ever sent anywhere
// (its Content-Security-Policy even forbids network requests). Free AI questions need a server, so they are off.
const APP = document.documentElement.dataset.mode === "app";
// Where Hana's server lives. Same address as the page (school tablet), or – in the phone app – the address
// built in with HANA_API. A phone app without it is fully offline: pictures, voice out, the card for an adult.
const API = (document.documentElement.dataset.api || "").replace(/\/$/, "");
const AI = !APP || !!API;
const caps = { sample: null, dictation: null, tts: null };
let ttsSpeaking = false;
if (IN_ARTIFACT) {
  for (const name of Object.keys(caps)) {
    self.claude.use(name).then((c) => {
      caps[name] = c;
      if (name === "tts" && c) c.onState(({ state: s }) => { ttsSpeaking = s === "speaking"; if (ttsSpeaking) ttsStarted = true; });
      if (name === "dictation" && c) wireDictation(c);
      updateMicAvailability();
    }).catch(() => {});
  }
}

// Everything about the girl lives only here, in memory.
let state = fresh();
function fresh() { return { lang: null, history: [], busy: false, abort: null }; }
const tx = (lang) => UI_TEXT[lang?.ui] || UI_TEXT.en;
const t = (key) => tx(state.lang)[key] || UI_TEXT.en[key];
const title = (tp) => tp.title[state.lang.ui] || tp.title.en;
const answerOf = (tp) => tp.answer[state.lang.ui] || tp.answer.en;

function show(id) {
  $$(".screen").forEach((s) => s.classList.toggle("active", s.id === id));
  window.scrollTo(0, 0);
  touch();
}

// ---------- 1) Hello ----------
const deviceUi = (navigator.language || "en").split("-")[0];
const mine = LANGUAGES.find((l) => l.ui === deviceUi);
let helloIdx = Math.max(0, LANGUAGES.indexOf(mine));
let helloPaused = false;

function showHello() {
  const lang = LANGUAGES[helloIdx], x = tx(lang);
  for (const [el, text] of [[$("helloMain"), x.forGirls], [$("helloSub"), x.anytime], [$("pickText"), x.pickLang], [$("helloPrivacy").lastElementChild, x.privacy], [$("helloHearText"), x.listen]]) {
    el.textContent = text;
    el.lang = lang.code;
    el.dir = lang.rtl ? "rtl" : "ltr";
  }
}
function nextHello() {
  if (helloPaused || !$("hello").classList.contains("active")) return;
  const parts = [$("helloBubble"), $("pickLang")];
  parts.forEach((p) => p.classList.add("fade"));
  setTimeout(() => {
    helloIdx = (helloIdx + 1) % LANGUAGES.length;
    showHello();
    parts.forEach((p) => p.classList.remove("fade"));
  }, 250);
}
function setPaused(p) {
  helloPaused = p; // WCAG 2.2.2: moving text can be stopped
  $("rotatePause").setAttribute("aria-pressed", String(p));
  $("rotatePause").firstElementChild.textContent = p ? "▶" : "❚❚";
}
$("rotatePause").onclick = () => setPaused(!helloPaused);
// Listen on the hello screen: the greeting is read in the language shown right now, and stays on screen.
$("helloHear").onclick = () => {
  setPaused(true);
  const lang = LANGUAGES[helloIdx], x = tx(lang);
  hush();
  speak([x.forGirls, x.anytime, x.pickLang].join(" "), false, lang);
};

function buildLanguages() {
  const box = $("langs");
  box.innerHTML = "";
  // The tablet's own language comes first and big: most girls need just this one tap.
  const order = mine ? [mine, ...LANGUAGES.filter((l) => l !== mine)] : LANGUAGES;
  for (const lang of order) {
    const b = document.createElement("button");
    b.textContent = lang.name;
    b.lang = lang.code;
    if (lang.rtl) b.dir = "rtl";
    if (lang === mine) b.className = "mine";
    b.onclick = () => startWith(lang);
    box.append(b);
  }
}

// ---------- 2) Home: everything on one page ----------
// Each card opens its answer right below it (and reads it aloud). Only one is open at a time.
function iconHtml(tp) {
  return tp.id === "safe"
    ? `<span class="ico stop" aria-hidden="true"><span>${tp.icon}</span></span>`
    : `<span class="ico" aria-hidden="true">${tp.icon}</span>`;
}
let panelSeq = 0;
// A picture card with its own small speaker. mode "acc": opens in place. Otherwise: the answer goes to the talk.
function makeCard(tp, extra = "", mode = "talk") {
  const wrap = document.createElement("div");
  wrap.className = `card-wrap ${extra}`.trim();
  const b = document.createElement("button");
  b.className = `card ${extra}`.trim();
  b.innerHTML = `${iconHtml(tp)}<span class="lbl"><span class="ttl"></span></span>`;
  b.querySelector(".ttl").textContent = title(tp);
  if (tp.id === "safe") {
    const sub = document.createElement("span");
    sub.className = "sub";
    sub.textContent = t("safeSub");
    b.querySelector(".lbl").append(sub);
  }
  const say = document.createElement("button");
  say.className = "say";
  say.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-sound"/></svg>';
  say.setAttribute("aria-label", `${t("listen")}: ${title(tp)}`);
  say.onclick = () => { hush(); speak(tp.id === "safe" ? `${title(tp)} ${t("safeSub")}` : title(tp)); };
  wrap.append(b, say);
  if (tp.id === "safe") b.onclick = () => openHelp();
  else if (mode === "acc") {
    const panel = document.createElement("div");
    panel.className = "panel";
    panel.id = `panel${++panelSeq}`;
    panel.hidden = true;
    b.setAttribute("aria-expanded", "false");
    b.setAttribute("aria-controls", panel.id);
    b.onclick = () => toggleCard(tp, b, panel);
    wrap.append(panel);
  } else b.onclick = () => openTopic(tp);
  return wrap;
}

function toggleCard(tp, btn, panel) {
  const open = panel.hidden;
  // close the others: one answer at a time keeps the page calm
  $$(".acc .panel").forEach((p) => { if (p !== panel && !p.hidden) { p.hidden = true; p.replaceChildren(); p.previousElementSibling.previousElementSibling.setAttribute("aria-expanded", "false"); } });
  hush();
  if (!open) { panel.hidden = true; panel.replaceChildren(); btn.setAttribute("aria-expanded", "false"); return; }
  const { nodes, spoken } = topicBody(tp);
  const hear = document.createElement("button");
  hear.className = "hear";
  hear.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-sound"/></svg><span></span>';
  hear.lastElementChild.textContent = t("listen");
  hear.onclick = () => { hush(); speak(spoken); };
  panel.replaceChildren(...nodes, hear);
  panel.lang = state.lang.code;
  panel.hidden = false;
  btn.setAttribute("aria-expanded", "true");
  btn.closest(".card-wrap").scrollIntoView({ behavior: "smooth", block: "start" });
  speak(spoken);
  state.history.push({ role: "user", content: title(tp) }, { role: "assistant", content: answerOf(tp) });
}

// What a topic shows: text, and for some topics pictures (steps, the body, the products).
function topicBody(tp) {
  const p = (text, cls) => { const e = document.createElement("p"); if (cls) e.className = cls; e.textContent = text; return e; };
  if (tp.id === "first") {
    const ol = document.createElement("ol");
    ol.className = "steps";
    for (const [em, key] of [["🩲", "step1"], ["🧼", "step2"], ["👩", "step3"]]) {
      const li = document.createElement("li");
      li.innerHTML = `<span class="em" aria-hidden="true">${em}</span><span></span>`;
      li.lastElementChild.textContent = t(key);
      ol.append(li);
    }
    return { nodes: [p(t("calm"), "lead"), p(t("stepsTitle"), "steps-title"), ol], spoken: [t("calm"), t("stepsTitle"), t("step1"), t("step2"), t("step3")].join(" ") };
  }
  if (tp.id === "what") return { nodes: [bodyFigure(), p(answerOf(tp))], spoken: answerOf(tp) };
  if (tp.id === "use") {
    const grid = document.createElement("ul");
    grid.className = "products";
    const said = [];
    for (const [sym, n, d] of [["p-pad", "p1n", "p1d"], ["p-cloth", "p2n", "p2d"], ["p-pants", "p3n", "p3d"], ["p-tampon", "p4n", "p4d"], ["p-cup", "p5n", "p5d"]]) {
      const li = document.createElement("li");
      li.innerHTML = `<svg class="pic" aria-hidden="true"><use href="#${sym}"/></svg><b></b><span></span>`;
      li.querySelector("b").textContent = t(n);
      li.querySelector("span").textContent = t(d);
      grid.append(li);
      said.push(`${t(n)}. ${t(d)}`);
    }
    const where = document.createElement("div");
    where.className = "where";
    where.append(p(`📍 ${t("whereT")}`, "where-t"), p(t("whereD")));
    return { nodes: [grid, where, p(`🎒 ${t("kit")}`, "kit")], spoken: [title(tp), ...said, t("whereT"), t("whereD"), t("kit")].join(" ") };
  }
  let answer = answerOf(tp);
  if (tp.id === "safe" && HELPLINE) answer += ` ${t("helpline")} ${HELPLINE}`;
  return { nodes: [p(answer)], spoken: answer };
}

// A simple, friendly picture: where the blood comes from (1 womb) and where it comes out (2 vagina).
function bodyFigure() {
  const fig = document.createElement("figure");
  fig.className = "body-fig";
  fig.innerHTML = `<svg viewBox="0 0 300 220" role="img">
    <path d="M110 60 Q82 40 64 58" class="tube"/><path d="M190 60 Q218 40 236 58" class="tube"/>
    <ellipse cx="56" cy="68" rx="13" ry="10" class="ovary"/><ellipse cx="244" cy="68" rx="13" ry="10" class="ovary"/>
    <path d="M104 58 Q150 22 196 58 Q202 100 166 128 L162 146 L138 146 L134 128 Q98 100 104 58Z" class="womb"/>
    <path d="M124 64 Q150 46 176 64 Q176 92 156 116 L144 116 Q124 92 124 64Z" class="lining"/>
    <path d="M140 146 L135 204 L165 204 L160 146Z" class="canal"/>
    <path d="M150 160 q-5 8 0 11 q5 -3 0 -11z" class="drop"/><path d="M150 180 q-5 8 0 11 q5 -3 0 -11z" class="drop"/>
    <line x1="176" y1="86" x2="232" y2="112" class="pointer"/><circle cx="244" cy="118" r="15" class="num"/><text x="244" y="124" class="num-t">1</text>
    <line x1="166" y1="184" x2="226" y2="184" class="pointer"/><circle cx="240" cy="184" r="15" class="num"/><text x="240" y="190" class="num-t">2</text>
  </svg><figcaption><ol class="legend"><li><b>1</b><span></span></li><li><b>2</b><span></span></li></ol></figcaption>`;
  const [w, v] = fig.querySelectorAll(".legend span");
  w.textContent = t("bodyWomb");
  v.textContent = t("bodyVagina");
  fig.querySelector("svg").setAttribute("aria-label", `1 ${t("bodyWomb")}, 2 ${t("bodyVagina")}`);
  return fig;
}

function applyTexts() {
  const lang = state.lang;
  document.documentElement.lang = lang.code;
  document.documentElement.dir = lang.rtl ? "rtl" : "ltr";
  $$("[data-t]").forEach((el) => (el.textContent = t(el.dataset.t)));
  $$("[data-aria]").forEach((el) => el.setAttribute("aria-label", t(el.dataset.aria)));
  $("typeInput").placeholder = t("type");
  $("langName").textContent = lang.name;
  $("cards").replaceChildren(...MAIN.map((id, i) => makeCard(topic(id), i === 0 ? "first" : i === 1 ? "what" : i === 2 ? "use" : "", "acc")));
  $("moreCards").replaceChildren(...MORE.map((id) => makeCard(topic(id), "", "acc")));
  $("safeSlot").replaceChildren(makeCard(topic("safe"), "safe"));
}

function startWith(lang) {
  state = fresh();
  state.lang = lang;
  $("log").innerHTML = "";
  $("moreCards").hidden = true;
  $("moreBtn").setAttribute("aria-expanded", "false");
  applyTexts();
  updateOnline();
  updateMicAvailability();
  loadHelpers();
  show("home");
  hush();
  speak(`${t("welcome")} ${t("howTo")}`);
  $("cards").querySelector(".card").focus({ preventScroll: true });
}

$("moreBtn").onclick = () => {
  const open = $("moreCards").hidden;
  $("moreCards").hidden = !open;
  $("moreBtn").setAttribute("aria-expanded", String(open));
  if (open) $("moreCards").querySelector(".card")?.focus();
};
$$("[data-hear]").forEach((b) => (b.onclick = () => { hush(); speak(b.dataset.hear.split(" ").map(t).join(" ")); }));

// ---------- 2b) Help: a trusted adult of her choice, anonymously ----------
// On the school's server: the adults from helpers.json. On the test page: a preview with example people,
// clearly marked – nothing is sent.
const CODE_PICS = ["🦋", "🐱", "🐶", "🐰", "🦊", "🐼", "🐨", "🦁", "🐸", "🐢", "🐬", "🦄"];
const DEMO_HELPERS = [
  { id: "d1", name: "Frau Yilmaz", role: "teacher", emoji: "🌻" },
  { id: "d2", name: "Frau Mensah", role: "social", emoji: "🌷" },
  { id: "d3", name: "Frau Nguyen", role: "nurse", emoji: "🌼" },
];
let HELPERS = [], HELP_DEMO = false;
async function loadHelpers() {
  // On her own phone there is no school server: no pretend helpers, the card for an adult is the real way.
  if (APP) { HELPERS = []; return; }
  if (IN_ARTIFACT || location.protocol === "file:") { HELPERS = DEMO_HELPERS; HELP_DEMO = true; return; }
  try {
    const r = await fetch("/api/helpers", { cache: "no-store" });
    HELPERS = r.ok ? (await r.json()).helpers || [] : [];
  } catch { HELPERS = []; }
  HELP_DEMO = false;
}
const roleText = (r) => ({ teacher: t("roleTeacher"), social: t("roleSocial"), nurse: t("roleNurse") })[r] ?? r;

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function hanaLine(text) {
  const box = el("div", "hana-says");
  box.innerHTML = '<svg class="face" aria-hidden="true"><use href="#hana-face"/></svg>';
  const b = el("div", "bubble");
  b.append(el("p", "", text));
  const hear = el("button", "hear");
  hear.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-sound"/></svg><span></span>';
  hear.lastElementChild.textContent = t("listen");
  hear.onclick = () => { hush(); speak(text); };
  b.append(hear);
  box.append(b);
  return box;
}
function bigOption(icon, main, sub, onClick, cls = "") {
  const b = el("button", `option ${cls}`.trim());
  b.innerHTML = `<span class="ico" aria-hidden="true">${icon}</span><span class="lbl"><span class="ttl"></span></span>`;
  b.querySelector(".ttl").textContent = main;
  if (sub) b.querySelector(".lbl").append(el("span", "sub", sub));
  b.onclick = onClick;
  return b;
}
function dangerBox() {
  if (!HELPLINE) return null;
  const box = el("div", "danger");
  box.append(el("p", "", t("danger")));
  const a = el("a", "tel", `📞 ${HELPLINE}`);
  a.href = `tel:${HELPLINE.replace(/[^\d+]/g, "")}`;
  box.append(a);
  return box;
}

const help = { stack: [], helper: null, kind: "", urgent: false, text: "" };
function resetHelp() { Object.assign(help, { stack: [], helper: null, kind: "", urgent: false, text: "" }); $("helpMain").replaceChildren(); wake?.release().catch(() => {}); wake = null; }
function helpStep(name, say, ...nodes) {
  if (help.stack.at(-1) !== name) help.stack.push(name);
  $("helpMain").replaceChildren(...nodes.filter(Boolean));
  $("helpMain").lang = state.lang.code;
  show("help");
  hush();
  if (say) speak(say);
  $("helpMain").querySelector("button, input, textarea")?.focus({ preventScroll: true });
}
function openHelp() { resetHelp(); helpStart(); }
function helpStart() {
  const opts = el("div", "options");
  if (HELPERS.length) opts.append(bigOption("🤝", t("helpPerson"), t("helpPersonSub"), helpWho, "trust"));
  opts.append(bigOption('<svg class="face" aria-hidden="true"><use href="#hana-face"/></svg>', t("helpHana"), "", () => { help.stack = []; openTopic(topic("safe")); }));
  // Always possible, even with no internet and no school server: a big card she shows to any adult she trusts.
  opts.append(bigOption("🫶", t("showCard"), t("showCardSay"), cardWhat, "trust"));
  let code = null;
  if (!APP) {
    code = el("button", "code-btn");
    code.innerHTML = '<span aria-hidden="true">🔑</span><span></span>';
    code.lastElementChild.textContent = t("haveCode");
    code.onclick = helpCheck;
  }
  helpStep("start", t("helpCalm"), hanaLine(t("helpCalm")), dangerBox(), opts, code);
}
function helpWho() {
  const list = el("div", "options");
  for (const h of HELPERS) {
    list.append(bigOption(h.emoji || "🌻", h.name, roleText(h.role), () => { help.helper = h; helpWhat(); }, "person"));
  }
  helpStep("who", t("whoTitle"), el("h2", "help-h", t("whoTitle")), demoNote(), list);
}
function demoNote() { return HELP_DEMO ? el("p", "demo", `👀 ${t("demo")}`) : null; }
const KIND_KEYS = [["touch", "kTouch", "✋"], ["words", "kWords", "📱"], ["fear", "kFear", "😟"], ["other", "kOther", "💬"]];
function helpWhat() {
  const kinds = kindButtons();
  const label = el("label", "say-more", t("sayMore"));
  const ta = el("textarea");
  ta.rows = 3; ta.maxLength = 600; ta.value = help.text;
  ta.oninput = () => (help.text = ta.value);
  label.append(ta);
  const urgent = el("button", "urgent");
  urgent.innerHTML = '<span aria-hidden="true">⏰</span><span></span>';
  urgent.lastElementChild.textContent = t("urgent");
  urgent.setAttribute("aria-pressed", String(help.urgent));
  urgent.onclick = () => { help.urgent = !help.urgent; urgent.setAttribute("aria-pressed", String(help.urgent)); };
  const sendBtn = el("button", "send-help");
  sendBtn.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-send"/></svg><span></span>';
  sendBtn.lastElementChild.textContent = `${t("sendHelp")}: ${help.helper.name}`;
  sendBtn.onclick = () => sendHelp(sendBtn);
  helpStep("what", t("whatHappened"), el("h2", "help-h", t("whatHappened")), kinds, label, urgent, demoNote(), sendBtn);
}
function kindButtons() {
  const kinds = el("div", "kinds");
  for (const [k, key, icon] of KIND_KEYS) {
    const b = el("button", "kind");
    b.innerHTML = `<span aria-hidden="true">${icon}</span><span></span>`;
    b.lastElementChild.textContent = t(key);
    b.setAttribute("aria-pressed", String(help.kind === k));
    b.onclick = () => { help.kind = help.kind === k ? "" : k; kinds.querySelectorAll(".kind").forEach((x) => x.setAttribute("aria-pressed", "false")); b.setAttribute("aria-pressed", String(help.kind === k)); };
    kinds.append(b);
  }
  return kinds;
}

// ---------- a card to show an adult: works everywhere, needs no internet, leaves no trace ----------
// She picks what happened (optional) and the adult's language; the card speaks for her, in that language,
// and can read itself aloud for an adult who cannot read it. Nothing is sent or saved.
function cardWhat() {
  const next = el("button", "send-help");
  next.innerHTML = '<span aria-hidden="true">🫶</span><span></span>';
  next.lastElementChild.textContent = t("showCard");
  next.onclick = cardLang;
  helpStep("cardWhat", t("whatHappened"), el("h2", "help-h", t("whatHappened")), kindButtons(), next);
}
function cardLang() {
  const box = el("div", "langs card-langs");
  const device = LANGUAGES.find((l) => l.code === (navigator.language || "").toLowerCase()) || LANGUAGES.find((l) => l.code === (navigator.language || "").slice(0, 2).toLowerCase());
  const order = [...new Set([state.lang, device, ...LANGUAGES].filter(Boolean))];
  for (const lang of order) {
    const b = el("button", lang === state.lang ? "mine" : "", lang.name);
    b.lang = lang.code;
    if (lang.rtl) b.dir = "rtl";
    b.onclick = () => cardShow(lang);
    box.append(b);
  }
  helpStep("cardLang", t("adultLang"), el("h2", "help-h", t("adultLang")), box);
}
let wake = null;
function cardShow(adult) {
  const a = tx(adult), kindKey = KIND_KEYS.find(([k]) => k === help.kind && k !== "other")?.[1];
  const card = el("div", "adult-card");
  card.lang = adult.code;
  card.dir = adult.rtl ? "rtl" : "ltr";
  card.append(el("p", "adult-help", a.cardHelp));
  if (kindKey) card.append(el("p", "adult-kind", a[kindKey] || UI_TEXT.en[kindKey]));
  card.append(el("p", "adult-listen", a.cardListen));
  const sayIt = [a.cardHelp, kindKey ? a[kindKey] : "", a.cardListen].filter(Boolean).join(" ");
  const hear = el("button", "hear");
  hear.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-sound"/></svg><span></span>';
  hear.lastElementChild.textContent = t("listen");
  hear.onclick = () => { hush(); speak(sayIt, false, adult); };
  card.append(hear);
  const homeBtn = el("button", "send-help ghost", t("home"));
  homeBtn.onclick = () => { resetHelp(); show("home"); };
  helpStep("card", t("showCardSay"), el("p", "help-p", t("showCardSay")), card, dangerBox(), homeBtn);
  // Keep the screen on while she holds it up (where the browser allows it).
  navigator.wakeLock?.request("screen").then((w) => { wake = w; }).catch(() => {});
}
async function sendHelp(btn) {
  btn.disabled = true;
  let code = null;
  if (HELP_DEMO) code = { pic: CODE_PICS[Math.floor(Math.random() * CODE_PICS.length)], num: String(100 + Math.floor(Math.random() * 900)) };
  else {
    try {
      const what = { kind: help.kind || "none", urgent: help.urgent, text: help.text.trim().slice(0, 800), lang: `${state.lang.name} (${state.lang.code})` };
      // End-to-end: sealed on this device for the trusted adult's own device key. The server cannot open it.
      const body = help.helper.keys?.length
        ? { to: help.helper.id, urgent: help.urgent, sealed: await seal(what, help.helper.keys) }
        : { to: help.helper.id, ...what };
      const r = await fetch("/api/help", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(KIOSK_TOKEN ? { "X-Kiosk-Token": KIOSK_TOKEN } : {}) },
        body: JSON.stringify(body),
      });
      if (r.ok) code = (await r.json()).code;
    } catch { /* below */ }
  }
  btn.disabled = false;
  if (!code) { helpStep("fail", t("sendFail"), hanaLine(t("sendFail")), dangerBox()); return; }
  help.text = "";
  const text = t("codeText").replaceAll("{name}", help.helper.name);
  const big = el("div", "code-big");
  big.append(el("span", "pic", code.pic), el("span", "num", code.num));
  big.setAttribute("role", "img");
  big.setAttribute("aria-label", `${code.pic} ${code.num}`);
  const homeBtn = el("button", "send-help ghost", t("home"));
  homeBtn.onclick = () => { resetHelp(); show("home"); };
  helpStep("code", `${t("codeTitle")}. ${code.num.split("").join(" ")}. ${text}`, el("h2", "help-h", t("codeTitle")), big, hanaLine(text), demoNote(), homeBtn);
}
function helpCheck() {
  let pic = "";
  const pics = el("div", "pics");
  pics.setAttribute("role", "group");
  for (const em of CODE_PICS) {
    const b = el("button", "pic-btn", em);
    b.setAttribute("aria-pressed", "false");
    b.onclick = () => { pic = em; pics.querySelectorAll(".pic-btn").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); num.focus(); };
    pics.append(b);
  }
  const num = el("input", "num-in");
  num.inputMode = "numeric"; num.maxLength = 3; num.autocomplete = "off"; num.placeholder = "123";
  num.setAttribute("aria-label", t("enterCode"));
  const result = el("div", "result");
  const go = el("button", "send-help", t("check"));
  go.onclick = async () => {
    if (!pic || !/^\d{3}$/.test(num.value.trim())) { hush(); speak(t("enterCode")); return; }
    let r = { status: "unknown" };
    if (HELP_DEMO) r = { status: "waiting" };
    else {
      try { r = await (await fetch("/api/help/check", { method: "POST", headers: { "Content-Type": "application/json", ...(KIOSK_TOKEN ? { "X-Kiosk-Token": KIOSK_TOKEN } : {}) }, body: JSON.stringify({ pic, num: num.value.trim() }) })).json(); }
      catch { r = { status: "fail" }; }
    }
    const msg = r.status === "answered" ? `${t("replyFrom")} ${r.from}: ${r.reply}`
      : r.status === "seen" ? `${t("seen").replaceAll("{name}", r.from)} ${t("noReply")}`
      : r.status === "waiting" ? t("noReply") : r.status === "fail" ? t("sendFail") : t("noCode");
    result.replaceChildren(hanaLine(msg));
    hush();
    speak(msg);
  };
  helpStep("check", t("enterCode"), el("h2", "help-h", t("haveCode")), el("p", "help-p", t("enterCode")), pics, num, go, result);
}
$("helpBack").onclick = () => {
  if (help.stack.pop() === "code") { resetHelp(); hush(); show("home"); return; }
  const prev = help.stack.pop();
  ({ start: helpStart, who: helpWho, what: helpWhat, cardWhat, cardLang })[prev]?.() ?? (resetHelp(), hush(), show("home"));
};
$("codeBtn").onclick = () => { resetHelp(); helpCheck(); };
if (APP) $("codeBtn").hidden = true; // codes need the school's server

// ---------- 3) Talk ----------
function goTalk() {
  if (!$("talk").classList.contains("active")) show("talk");
}

function addMe(text) {
  removeNext();
  const div = document.createElement("div");
  div.className = "msg me";
  div.lang = state.lang.code;
  div.textContent = text;
  $("log").append(div);
  div.scrollIntoView({ behavior: "smooth", block: "end" });
}

// Hana's answers: her face, the text (or pictures), and a "listen again" button.
function addHana(text, { speakIt = true, nodes = null, spoken = null } = {}) {
  const div = document.createElement("div");
  div.className = "msg hana";
  div.lang = state.lang.code;
  div.innerHTML = '<svg class="face" aria-hidden="true"><use href="#hana-face"/></svg><div class="bubble"><p class="text"></p></div>';
  const bubble = div.querySelector(".bubble");
  bubble.querySelector(".text").textContent = text;
  const say = spoken ?? text;
  if (nodes) bubble.replaceChildren(...nodes);
  if (say) addHear(bubble, () => say);
  $("log").append(div);
  div.scrollIntoView({ behavior: "smooth", block: "start" }); // read from the top of the answer
  if (speakIt && say) { hush(); speak(say); }
  return { div, bubble, textEl: bubble.querySelector(".text") };
}
function addHear(bubble, getText) {
  const b = document.createElement("button");
  b.className = "hear";
  b.innerHTML = '<svg class="ic"><use href="#i-sound"/></svg><span></span>';
  b.lastElementChild.textContent = t("listen");
  b.onclick = () => { hush(); speak(getText()); };
  bubble.append(b);
}

function removeNext() { $$(".next").forEach((n) => n.remove()); }
function addNext(from) {
  removeNext();
  const box = document.createElement("div");
  box.className = "next";
  const h = document.createElement("p");
  h.className = "next-title";
  h.textContent = t("next");
  box.append(h, ...(NEXT[from] || NEXT.ai).map((id) => makeCard(topic(id))));
  $("log").append(box);
}

function openTopic(tp) {
  if (state.busy) return;
  goTalk();
  addMe(`${tp.icon} ${title(tp)}`);
  const { nodes, spoken } = topicBody(tp);
  addHana("", { nodes, spoken });
  if (tp.id === "safe" && HELPERS.length) {
    // after "I believe you": the way to a real person, right there
    $("log").append(bigOption("🤝", t("helpPerson"), t("helpPersonSub"), () => { resetHelp(); help.stack.push("start"); helpWho(); }, "trust"));
  }
  addNext(tp.id);
  speak(t("next"), true); // everything that happens is also said
  // Keep in memory so the next question to Hana has context.
  state.history.push({ role: "user", content: title(tp) }, { role: "assistant", content: answerOf(tp) });
}

// ---------- asking Hana (AI) ----------
async function ask(question) {
  question = question.trim();
  if (!AI || !question || state.busy) return;
  goTalk();
  addMe(question);
  hush();
  if (!navigator.onLine) {
    addHana(t("offline"));
    addNext("ai");
    return;
  }
  setBusy(true);
  const h = addHana(t("thinking"), { speakIt: false });
  h.div.classList.add("typing");
  h.bubble.querySelector(".hear")?.remove();
  let answer = "", spokenUpTo = 0;
  const controller = new AbortController();
  state.abort = controller;
  try {
    const onText = (full) => {
      h.div.classList.remove("typing");
      answer = full;
      h.textEl.textContent = answer;
      const cut = lastSentenceEnd(answer); // read finished sentences while the rest arrives
      if (cut > spokenUpTo) { speak(answer.slice(spokenUpTo, cut), true); spokenUpTo = cut; }
    };
    const failed = IN_ARTIFACT
      ? await askViaArtifact(question, controller.signal, onText)
      : await askViaServer(question, controller.signal, onText);
    if (spokenUpTo < answer.length) speak(answer.slice(spokenUpTo), true);
    if (failed && !answer) throw new Error("failed");
    addHear(h.bubble, () => answer);
    speak(t("next"), true);
    state.history.push({ role: "user", content: question }, { role: "assistant", content: answer });
  } catch {
    if (controller.signal.aborted) return;
    h.div.classList.remove("typing");
    h.textEl.textContent = t("error");
    speak(t("error"));
  } finally {
    state.abort = null;
    setBusy(false);
    if (state.lang) addNext("ai");
  }
}

async function askViaServer(question, signal, onText) {
  const res = await fetch(`${API}/api/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(KIOSK_TOKEN ? { "X-Kiosk-Token": KIOSK_TOKEN } : {}) },
    body: JSON.stringify({ question, style: SKIN === "einfach" ? "simple" : "standard", lang: `${state.lang.name} (${state.lang.code})`, history: state.history }),
    signal,
  });
  if (!res.ok || !res.body) throw new Error(String(res.status));
  const reader = res.body.getReader(), decoder = new TextDecoder();
  let buffer = "", full = "", failed = false;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let idx;
    while ((idx = buffer.indexOf("\n\n")) >= 0) {
      const evt = JSON.parse(buffer.slice(0, idx).replace(/^data: /, ""));
      buffer = buffer.slice(idx + 2);
      if (evt.text) { full += evt.text; onText(full); }
      if (evt.error || evt.refusal) failed = true;
    }
  }
  return failed;
}

async function askViaArtifact(question, signal, onText) {
  if (!caps.sample) throw new Error("no AI");
  const rules = `${self.HANA_SYSTEM_PROMPT}\n\n${SKIN === "einfach" ? self.HANA_SIMPLE_PROMPT || "" : ""}\n\nThe tablet's selected language is ${state.lang.name} (${state.lang.code}). Still answer in the language she actually speaks.\n\nHer message follows.\n\n`;
  const turns = [...state.history, { role: "user", content: question }];
  const firstUser = turns.findIndex((m) => m.role === "user");
  const input = turns.map((m, i) => (i === firstUser ? { ...m, content: rules + m.content } : m));
  const res = await caps.sample(input, { signal, cache: false, onText: ({ text }) => { if (text && text !== "Thinking...") onText(text); } });
  if (res?.text) onText(res.text);
  return !res?.text;
}

function lastSentenceEnd(text) {
  const re = /[.!?।۔؟。！？።၊။]\s/g;
  let last = 0, m;
  while ((m = re.exec(text))) last = m.index + 1;
  return last;
}

function setBusy(b) {
  state.busy = b;
  $("log").setAttribute("aria-busy", String(b));
  $$("[data-mic]").forEach((m) => m.classList.toggle("busy", b));
  $("micLabel").textContent = b ? t("thinking") : "";
}

// ---------- voice out: a warm, clear, female voice ----------
// Artifact test page: a Claude voice, a little slower. Which of the four sounds best for girls is chosen
// with the "change voice" button (remembered on this device). If the Claude voice is not offered or fails,
// the device's own voice speaks instead.
// Tablets and phones: the clearest female voice the device has for her language (natural/neural first),
// slightly slower and slightly brighter, one sentence at a time. If the device has no voice list (yet),
// the browser's default voice for the language speaks – never silence without a word.
const CLAUDE_VOICES = ["airy", "rounded", "buttery", "glassy"];
const TTS_RATE = 0.9;
let voiceIdx = 0;
try { voiceIdx = Math.max(0, Number(localStorage.getItem("hanaVoice")) || 0); } catch { /* fine */ }
let voices = [];
const loadVoices = () => (voices = speechSynthesis.getVoices());
if (window.speechSynthesis) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
const FEMALE = /female|woman|frau|samantha|karen|moira|tessa|fiona|victoria|zira|aria|jenny|sonia|libby|natasha|ava|allison|susan|am[eé]lie|audrey|marie|denise|anna|helena|petra|katja|paulina|m[oó]nica|elvira|luciana|joana|francisca|raquel|lekha|swara|kalpana|heera|sara|salma|hoda|zariyah|laila|damayanti|gadis|linh|hoaimy|yelda|emel|zuri|rehema|ezinne|abeo|ubax|mekdes|leah|thandi|nilar|latifa|dilara|blessica|uzma|nabanita|hemkala|seraphina|amala|katja|vicki|marlene|hedda|ingrid|yuna|kyoko|tingting|meijia|alice|ellen|nora|sinji|lana|zosia|milena|ioana|kanya|ayumi|carmen|lucia|catherine|serena|nicky|kate|stephanie|shelley|sandy|grandma/i;
const MALE = /\bmale\b|\bman\b|david|mark|daniel|alex\b|fred|thomas|jorge|diego|rishi|aaron|arthur|gordon|ralph|guy|ryan|conrad|henri|stefan|hamed|naayf|madhur|prabhat|bashkar|asad|ahmet|thiha|farid|abdullahi|ameha|chilemba|themba|muuse|daudi|markus|yannick|killian|florian|jonas|reed|rocko|eddy|grandpa|albert|bruce|junior|ralph|bahh|boing|bubbles|jester|trinoids|whisper|zarvox|organ|cellos|bells|superstar|wobble/i;
// The device's voices for this language, best female voices first.
function voiceList(code) {
  const base = code.split("-")[0].toLowerCase();
  const list = voices.filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith(base) && !MALE.test(v.name));
  const score = (v) => (v.lang.replace("_", "-") === code ? 2 : 0) + (/natural|neural|online|enhanced|premium|wavenet|google/i.test(v.name) ? 4 : 0)
    + (FEMALE.test(v.name) ? 5 : 0) + (v.localService ? 0 : 1);
  return list.sort((a, b) => score(b) - score(a));
}
const pickVoice = (code) => { const l = voiceList(code); return l.length ? l[voiceIdx % l.length] : null; };
// Short sentences, one at a time: small natural pauses make Hana easier to follow.
const sentences = (text) => text.match(/[^.!?।۔؟。！？።၊။]+[.!?።]*\s*/g)?.map((x) => x.trim()).filter(Boolean) || [text];

let speakSeq = 0, ttsStarted = false, claudeVoiceBroken = false;
function speak(text, append = false, lang = state.lang) {
  if (!lang || !text?.trim()) return;
  const seq = ++speakSeq;
  if (caps.tts && !claudeVoiceBroken) {
    const base = lang.code.split("-")[0];
    const voice = CLAUDE_VOICES[voiceIdx % CLAUDE_VOICES.length];
    const lines = sentences(text).map((x) => ({ text: x, language: base, voice, rate: TTS_RATE }));
    if (!append) ttsStarted = false;
    (append ? caps.tts.add(lines) : caps.tts.speak(lines)).catch((err) => {
      // Not offered, turned off or failed before a single word: the device speaks instead.
      if (seq !== speakSeq || ttsStarted || ["viewer_stopped", "busy", "rate_limited"].includes(err?.code)) return;
      if (err?.code === "not_granted") claudeVoiceBroken = true;
      deviceSpeak(text, append, lang);
    });
    return;
  }
  deviceSpeak(text, append, lang);
}
function deviceSpeak(text, append, lang) {
  if (!(window.speechSynthesis)) return soundMissing(lang);
  if (!voices.length) loadVoices();
  const voice = pickVoice(lang.code);
  if (!append) speechSynthesis.cancel();
  speechSynthesis.resume(); // Chrome sometimes stays paused after cancel()
  let started = false;
  for (const part of sentences(text)) {
    const u = new SpeechSynthesisUtterance(part);
    if (voice) u.voice = voice;
    u.lang = voice?.lang || lang.code; // no list yet: the default voice for her language
    u.rate = 0.86;  // calm and clear for young listeners
    u.pitch = 1.1;  // a little brighter, friendlier, more girl-like
    u.onstart = () => (started = true);
    speechSynthesis.speak(u);
  }
  // Nothing at all after a moment: say so on screen, so nobody waits for a voice that does not come.
  const mine = ++speakSeq;
  setTimeout(() => { if (mine === speakSeq && state.lang === lang && !started && !speechSynthesis.speaking) soundMissing(lang); }, 2500);
}
let toastTimer = null;
function hideToast() { clearTimeout(toastTimer); const t = $("soundToast"); if (t) t.hidden = true; }
function soundMissing(lang = state.lang) {
  const x = tx(lang);
  let toast = $("soundToast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "soundToast";
    toast.className = "toast";
    toast.setAttribute("role", "status");
    document.body.append(toast);
  }
  toast.textContent = `🔇 ${x.noSound || UI_TEXT.en.noSound}`;
  toast.lang = lang?.code || "en";
  toast.dir = lang?.rtl ? "rtl" : "ltr";
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.hidden = true), 9000);
}
function hush() {
  speakSeq++;
  caps.tts?.stop?.();
  if (window.speechSynthesis) speechSynthesis.cancel();
}
const isSpeaking = () => ttsSpeaking || (!!window.speechSynthesis && speechSynthesis.speaking);
// "Change voice": the next female voice, with a short greeting to hear it.
function nextVoice() {
  const n = caps.tts && !claudeVoiceBroken ? CLAUDE_VOICES.length : Math.max(1, voiceList(state.lang.code).length);
  voiceIdx = (voiceIdx + 1) % n;
  try { localStorage.setItem("hanaVoice", String(voiceIdx)); } catch { /* fine */ }
  $("voiceBtn").querySelector("b").textContent = String(voiceIdx + 1);
  hush();
  speak(t("anytime"));
}

// ---------- voice in ----------
// 1) our own speech server (all 25 languages, audio stays on our server), 2) platform dictation
// in the artifact, 3) the browser's recognition. Without any: write, or tap the pictures.
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const STT = { available: false };
let rec = null, recording = null, micBlocked = false;
const setListening = (on) => $$("[data-mic]").forEach((m) => m.classList.toggle("listening", on));
const setLevel = (v) => $$("[data-mic]").forEach((m) => (v == null ? m.style.removeProperty("--level") : m.style.setProperty("--level", v)));

async function checkStt() {
  if (IN_ARTIFACT) return;
  try { STT.available = (await (await fetch(`${API}/api/health`, { cache: "no-store" })).json()).stt === true; }
  catch { STT.available = false; }
  updateMicAvailability();
}

async function startRecording() {
  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = new AC();
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  } catch { ctx.close(); return micFailed(); }
  const src = ctx.createMediaStreamSource(stream);
  const chunks = [], sr = ctx.sampleRate;
  let heard = false, silent = 0, total = 0, done = false, node;
  const finish = (cancel = false) => {
    if (done) return;
    done = true; recording = null;
    try { src.disconnect(); node.disconnect(); } catch {}
    stream.getTracks().forEach((tr) => tr.stop());
    ctx.close().catch(() => {});
    setListening(false); setLevel(null);
    if (cancel) return;
    if (!heard) return notHeard();
    sendAudio(encodeWav(downsample(chunks, sr, 16000)));
  };
  const onChunk = (f32) => {
    if (done) return;
    chunks.push(f32); total += f32.length;
    let sum = 0;
    for (let i = 0; i < f32.length; i++) sum += f32[i] * f32[i];
    const rms = Math.sqrt(sum / f32.length);
    setLevel(Math.min(1, rms * 8).toFixed(2));
    if (rms > 0.02) { heard = true; silent = 0; } else if (heard) silent += f32.length / sr;
    if ((heard && silent > 1.6) || total / sr > 28) finish();
  };
  try {
    await ctx.audioWorklet.addModule("rec-worklet.js");
    node = new AudioWorkletNode(ctx, "hana-rec");
    node.port.onmessage = (e) => onChunk(e.data);
  } catch {
    node = ctx.createScriptProcessor(4096, 1, 1);
    node.onaudioprocess = (e) => onChunk(new Float32Array(e.inputBuffer.getChannelData(0)));
  }
  src.connect(node);
  node.connect(ctx.destination);
  recording = { stop: () => finish(), cancel: () => finish(true) };
  hush();
  setListening(true);
  $("micLabel").textContent = t("listening");
}
function downsample(chunks, from, to) {
  const len = chunks.reduce((n, c) => n + c.length, 0), all = new Float32Array(len);
  let o = 0;
  for (const c of chunks) { all.set(c, o); o += c.length; }
  if (from === to) return all;
  const ratio = from / to, out = new Float32Array(Math.floor(len / ratio));
  for (let i = 0; i < out.length; i++) {
    const a = Math.floor(i * ratio), b = Math.min(len, Math.floor((i + 1) * ratio));
    let s = 0;
    for (let j = a; j < b; j++) s += all[j];
    out[i] = s / Math.max(1, b - a);
  }
  return out;
}
function encodeWav(samples) {
  const buf = new ArrayBuffer(44 + samples.length * 2), v = new DataView(buf);
  const str = (off, s) => [...s].forEach((ch, i) => v.setUint8(off + i, ch.charCodeAt(0)));
  str(0, "RIFF"); v.setUint32(4, 36 + samples.length * 2, true); str(8, "WAVE");
  str(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, "data"); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i])) * 0x7fff, true);
  return new Blob([buf], { type: "audio/wav" });
}
async function sendAudio(wav) {
  if (!state.lang) return;
  setBusy(true);
  let text = "";
  try {
    const res = await fetch(`${API}/api/transcribe?lang=${encodeURIComponent(state.lang.ui)}`, {
      method: "POST", headers: { "Content-Type": "audio/wav", ...(KIOSK_TOKEN ? { "X-Kiosk-Token": KIOSK_TOKEN } : {}) }, body: wav,
    });
    if (!res.ok) throw new Error(String(res.status));
    text = String((await res.json()).text || "").trim();
  } catch { STT.available = false; updateMicAvailability(); }
  finally { setBusy(false); }
  if (text) ask(text); else notHeard();
}
function notHeard() {
  if (!state.lang) return;
  $("micLabel").textContent = "";
  addHana(t("notHeard"));
}

let dictating = false, dictated = "";
function wireDictation(d) {
  d.onPartial(({ text }) => { $("micLabel").textContent = (dictated + " " + text).trim() || t("listening"); });
  d.onFinal(({ text }) => { dictated = (dictated + " " + text).trim(); $("micLabel").textContent = dictated; });
  d.onState(({ state: s }) => {
    dictating = s === "listening";
    setListening(dictating);
    if (dictating) return;
    $("micLabel").textContent = state.busy ? t("thinking") : "";
    const q = dictated;
    dictated = "";
    if (q && state.lang) ask(q);
  });
}

function micAvailable() {
  if (micBlocked) return false;
  if (IN_ARTIFACT) return !!caps.dictation || !!Recognition;
  return (STT.available && !!navigator.mediaDevices?.getUserMedia) || (!!Recognition && window.isSecureContext !== false);
}
// The microphone button is always there. Where the device cannot listen, a tap says so
// (on screen and aloud) and opens writing: nothing is ever a dead end.
function updateMicAvailability() {
  const ok = micAvailable();
  $$("[data-mic]").forEach((m) => (m.dataset.mode = ok ? "mic" : "write"));
}
function micFailed() {
  micBlocked = true;
  setListening(false);
  updateMicAvailability();
  if (state.lang) noMicHelp();
}
function noMicHelp() {
  goTalk();
  removeNext();
  addHana(t("noMic"));
  openWrite();
}

function openWrite() {
  goTalk();
  $("typeForm").hidden = false;
  $("typeInput").focus();
}

function onMic(e) {
  touch();
  if (state.busy) return;
  if (e.currentTarget.dataset.mode === "write") return noMicHelp();
  goTalk();
  removeNext();
  if (IN_ARTIFACT && caps.dictation) {
    const d = caps.dictation;
    if (dictating) { d.stop().catch(() => {}); return; }
    dictated = "";
    d.start().catch((err) => { if (String(err?.message || err).includes("not_granted")) micFailed(); });
    hush();
    $("micLabel").textContent = t("listening");
    return;
  }
  if (recording) { recording.stop(); return; }
  if (STT.available && navigator.mediaDevices?.getUserMedia) { startRecording(); return; }
  if (!Recognition) return noMicHelp();
  if (rec) { rec.stop(); return; }
  hush();
  rec = new Recognition();
  rec.lang = state.lang.code;
  rec.interimResults = true;
  const finals = [];
  setListening(true);
  $("micLabel").textContent = t("listening");
  rec.onresult = (ev) => {
    let interim = "";
    finals.length = 0;
    for (const r of ev.results) (r.isFinal ? finals.push(r[0].transcript) : (interim += r[0].transcript));
    $("micLabel").textContent = (finals.join(" ") + " " + interim).trim() || t("listening");
  };
  rec.onerror = (ev) => {
    if (["not-allowed", "service-not-allowed", "language-not-supported", "audio-capture"].includes(ev.error)) {
      rec.onend = null; rec = null; micFailed();
    }
  };
  rec.onend = () => {
    setListening(false);
    $("micLabel").textContent = "";
    rec = null;
    const q = finals.join(" ").trim();
    if (q) ask(q);
  };
  try { rec.start(); } catch { rec = null; micFailed(); }
}

// ---------- privacy: one tap deletes everything ----------
function wipe() {
  if (rec) { rec.onend = null; rec.abort(); rec = null; }
  recording?.cancel();
  state.abort?.abort();
  hush();
  hideToast(); // a note about sound must never stay behind in her language
  if (dictating) caps.dictation?.stop().catch(() => {});
  dictated = "";
  $("log").innerHTML = "";
  $("typeInput").value = "";
  $("typeForm").hidden = true;
  $("micLabel").textContent = "";
  setListening(false);
  resetHelp();
  $$(".acc .panel").forEach((p) => { p.hidden = true; p.replaceChildren(); });
  state = fresh();
  document.documentElement.lang = "en";
  document.documentElement.dir = "ltr";
  hideIdle();
}
function deleteAll() {
  wipe();
  show("hello");
  $("langs").querySelector("button")?.focus({ preventScroll: true });
}
$$("[data-del]").forEach((b) => (b.onclick = deleteAll));
// Keyboard and switch users: Escape hides everything at once, like the "Hide" button.
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && state.lang && $("idle").hidden) quickHide(); });

// ---------- hide: someone is coming ----------
// One tap: everything is deleted and the screen shows a plain clock, in her language.
// Three quick taps on the clock bring back the start screen.
let lockLang = null, taps = [];
function quickHide() {
  lockLang = state.lang || lockLang;
  wipe();
  document.title = "Clock";
  const n = $("neutral");
  n.lang = lockLang?.code || navigator.language || "en";
  n.dir = lockLang?.rtl ? "rtl" : "ltr";
  n.querySelector(".unlock").textContent = tx(lockLang).unlock;
  show("neutral");
  tickClock();
  n.focus();
}
function neutralTap() {
  const now = Date.now();
  taps = [...taps.filter((x) => now - x < 1200), now];
  if (taps.length >= 3) { taps = []; document.title = "Hana"; show("hello"); }
}
$("neutral").addEventListener("pointerdown", neutralTap);
$("neutral").addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); neutralTap(); } });
function tickClock() {
  const d = new Date();
  // No calendar words for her language on this device: numbers only, never another language.
  let code = lockLang?.code || navigator.language || "en", known = false;
  try { known = Intl.DateTimeFormat.supportedLocalesOf([code]).length > 0; } catch { code = "en"; }
  $("clock").textContent = d.toLocaleTimeString(known ? code : [], { hour: "2-digit", minute: "2-digit" });
  $("dateLine").textContent = known ? d.toLocaleDateString(code, { weekday: "long", day: "numeric", month: "long" }) : `${d.getDate()} / ${d.getMonth() + 1}`;
}
setInterval(() => $("neutral").classList.contains("active") && tickClock(), 10_000);
$$("[data-hide]").forEach((b) => (b.onclick = quickHide));

let idleTimer = null, warnTimer = null;
function touch() {
  clearTimeout(idleTimer);
  hideIdle();
  if (!state.lang) return;
  idleTimer = setTimeout(startIdleWarning, IDLE_MS);
}
function startIdleWarning() {
  if (state.busy || isSpeaking()) return touch();
  let left = IDLE_WARN_S;
  $("idle").hidden = false;
  $("stillHere").focus();
  speak(`${t("autoReset")} ${IDLE_WARN_S}. ${t("stillHere")}?`);
  $("idleCount").textContent = left;
  warnTimer = setInterval(() => {
    left -= 1;
    $("idleCount").textContent = left;
    if (left <= 0) deleteAll();
  }, 1000);
}
function hideIdle() { clearInterval(warnTimer); $("idle").hidden = true; }
["pointerdown", "keydown"].forEach((ev) => document.addEventListener(ev, touch, { passive: true }));

// The phone app never needs the internet: no "offline" warning there.
function updateOnline() { $("offlineNote").hidden = !AI || navigator.onLine; }
addEventListener("online", updateOnline);
addEventListener("offline", updateOnline);

// ---------- wire up ----------
$$("[data-mic]").forEach((m) => (m.onclick = onMic));
$$("[data-write]").forEach((w) => (w.onclick = openWrite));
$("typeForm").onsubmit = (e) => {
  e.preventDefault();
  const q = $("typeInput").value;
  $("typeInput").value = "";
  ask(q);
};
$("langBtn").onclick = deleteAll; // a new language = a fresh start
$("homeBtn").onclick = () => { hush(); show("home"); };
$("voiceBtn").onclick = () => nextVoice();
$("voiceBtn").querySelector("b").textContent = String(voiceIdx + 1);
$("stillHere").onclick = () => touch();
const SIZES = ["", "big", "bigger"];
let sizeIdx = 0;
$("sizeBtn").onclick = () => {
  document.documentElement.classList.remove("big", "bigger");
  sizeIdx = (sizeIdx + 1) % SIZES.length;
  if (SIZES[sizeIdx]) document.documentElement.classList.add(SIZES[sizeIdx]);
  $("sizeBtn").setAttribute("aria-pressed", String(sizeIdx > 0));
};

buildLanguages();
showHello();
setInterval(nextHello, 6000);
if (!IN_ARTIFACT && AI) { updateMicAvailability(); checkStt(); }
// Phone app: the moment Hana leaves the screen (another app, home button, lock), everything is deleted
// and only a clock remains, so the app switcher and anyone picking up the phone see nothing.
if (APP) document.addEventListener("visibilitychange", () => { if (document.hidden && state.lang) quickHide(); });
if ("serviceWorker" in navigator && !IN_ARTIFACT) navigator.serviceWorker.register("sw.js").catch(() => {});
