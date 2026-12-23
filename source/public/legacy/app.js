import { TOPICS, UI_TEXT, LANGUAGES } from "../knowledge.js";

const $ = (id) => document.getElementById(id);
const IDLE_MS = 90_000;      // after 90 s without touch: warn…
const IDLE_WARN_S = 10;      // …then wipe after 10 more seconds

// Device setup (done once by the NGO, not by the girl): open the app with ?kiosk=TOKEN
const params = new URLSearchParams(location.search);
let KIOSK_TOKEN = "", HELPLINE = "";
try {
  if (params.get("kiosk")) {
    localStorage.setItem("hanaKioskToken", params.get("kiosk"));
    history.replaceState(null, "", location.pathname);
  }
  KIOSK_TOKEN = localStorage.getItem("hanaKioskToken") || "";
  // Local child helpline, set once by the NGO: ?helpline=116111 (numbers differ per country)
  if (params.get("helpline")) {
    localStorage.setItem("hanaHelpline", params.get("helpline").replace(/[^\d +\-]/g, "").slice(0, 20));
    history.replaceState(null, "", location.pathname);
  }
  HELPLINE = localStorage.getItem("hanaHelpline") || "";
} catch { /* storage unavailable: fine, token is optional */ }

// ---------- where the AI, speech input and speech output come from ----------
// Normal mode: our own server (/api/ask) + the browser's speech APIs.
// Test mode inside a claude.ai artifact: Claude via the page's "sample" capability,
// plus the platform's dictation and voice.
const IN_ARTIFACT = typeof self.claude?.use === "function";
const caps = { sample: null, dictation: null, tts: null };
let ttsSpeaking = false;
if (IN_ARTIFACT) {
  for (const name of Object.keys(caps)) {
    self.claude.use(name).then((c) => {
      caps[name] = c;
      if (name === "tts" && c) c.onState(({ state }) => { ttsSpeaking = state === "speaking"; if (ttsSpeaking) ttsStarted = true; });
      if (name === "dictation" && c) wireDictation(c);
      updateMicAvailability();
    }).catch(() => {});
  }
}

// Everything about the current girl lives ONLY in this object (memory). Never stored.
let state = fresh();
function fresh() {
  return { lang: null, history: [], busy: false, abort: null };
}

const t = (key) => (UI_TEXT[state.lang?.ui] || UI_TEXT.en)[key] || UI_TEXT.en[key];

// ---------- screens ----------
function show(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.toggle("active", s.id === id));
}

function buildLanguageGrid() {
  const grid = $("langGrid");
  grid.innerHTML = "";
  for (const lang of LANGUAGES) {
    const b = document.createElement("button");
    b.textContent = lang.name;
    b.lang = lang.code;
    if (lang.rtl) b.dir = "rtl";
    b.onclick = () => startWith(lang);
    grid.append(b);
  }
}

// ---------- start screen: "Hana is for all girls" in every language, one after another ----------
let claimIdx = Math.max(0, LANGUAGES.findIndex((l) => l.ui === (navigator.language || "").split("-")[0]));
let claimPaused = false;
function showClaim() {
  const lang = LANGUAGES[claimIdx];
  const tx = UI_TEXT[lang.ui] || UI_TEXT.en;
  for (const [id, key] of [["claim", "forGirls"], ["claimAny", "anytime"]]) {
    const el = $(id);
    el.textContent = tx[key];
    el.lang = lang.code;
    el.dir = lang.rtl ? "rtl" : "ltr";
  }
}
function nextClaim() {
  if (claimPaused || !$("start").classList.contains("active")) return;
  const boxes = [$("claimBox")];
  boxes.forEach((b) => b.classList.add("fade"));
  setTimeout(() => {
    claimIdx = (claimIdx + 1) % LANGUAGES.length;
    showClaim();
    boxes.forEach((b) => b.classList.remove("fade"));
  }, 250);
}
showClaim();
setInterval(nextClaim, 5000);
$("claimPause").onclick = () => {
  claimPaused = !claimPaused; // WCAG 2.2.2: moving text can be paused
  $("claimPause").setAttribute("aria-pressed", String(claimPaused));
  $("claimPause").firstElementChild.textContent = claimPaused ? "▶" : "❚❚";
};

function applyTexts() {
  document.documentElement.lang = state.lang.code;
  document.documentElement.dir = state.lang.rtl ? "rtl" : "ltr";
  document.querySelectorAll("[data-t]").forEach((el) => (el.textContent = t(el.dataset.t)));
  document.querySelectorAll("[data-aria]").forEach((el) => el.setAttribute("aria-label", t(el.dataset.aria)));
  $("topics").setAttribute("aria-label", t("topics"));
  $("typeInput").placeholder = t("type");
  $("langName").textContent = state.lang.name;
  const safe = TOPICS.find((x) => x.id === "safe");
  $("safeBtn").querySelector(".lbl").textContent = safe.title[state.lang.ui] || safe.title.en;
  buildTopics();
}
$("safeBtn").onclick = () => answerFromTopic(TOPICS.find((x) => x.id === "safe"));

// The "someone hurt me" topic gets a clear red stop sign instead of a plain emoji.
const iconHtml = (topic) => topic.id === "safe"
  ? `<span class="ico stop" aria-hidden="true"><span>${topic.icon}</span></span>`
  : `<span class="ico" aria-hidden="true">${topic.icon}</span>`;

function buildTopics() {
  const box = $("topics");
  box.innerHTML = "";
  const ui = state.lang.ui;
  TOPICS.filter((x) => x.id !== "safe").forEach((topic, i) => { // "safe" has its own button below
    const b = document.createElement("button");
    b.className = topic.id === "first" ? "topic is-first" : "topic";
    b.innerHTML = `<span class="num" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span>${iconHtml(topic)}<span class="lbl"></span>`;
    b.querySelector(".lbl").textContent = topic.title[ui] || topic.title.en;
    b.onclick = () => answerFromTopic(topic);
    box.append(b);
  });
}

function startWith(lang) {
  state = fresh();
  state.lang = lang;
  $("log").innerHTML = "";
  applyTexts();
  show("chat");
  updateOnline();
  const welcome = t("welcome");
  addMsg("hana", welcome, true);
  addFirstCard();
  speak(welcome);
  updateMicAvailability();
  touch();
}

// ---------- messages ----------
// The big "I am bleeding for the first time" button: always one tap away, right under the greeting.
// "Someone touched or hurt me" has its own clear button lower down (#safeBtn), always visible.
function addFirstCard() {
  document.querySelectorAll(".starters").forEach((el) => el.remove()); // only ever one block, at the bottom
  const box = document.createElement("div");
  box.className = "starters";
  for (const [id, cls] of [["first", "first-card"]]) {
    const topic = TOPICS.find((x) => x.id === id);
    const b = document.createElement("button");
    b.className = cls;
    b.innerHTML = `${iconHtml(topic)}<span class="lbl"></span>`;
    b.querySelector(".lbl").textContent = topic.title[state.lang.ui] || topic.title.en;
    b.onclick = () => { box.remove(); answerFromTopic(topic); };
    box.append(b);
  }
  $("log").append(box);
  box.scrollIntoView({ behavior: "smooth", block: "end" });
}

function addMsg(who, text, replayable = false) {
  const div = document.createElement("div");
  div.className = `msg ${who}`;
  div.lang = state.lang?.code || "en";
  div.textContent = text;
  if (replayable) addReplay(div, text);
  $("log").append(div);
  div.scrollIntoView({ behavior: "smooth", block: "end" });
  return div;
}

function addReplay(div, text) {
  const r = document.createElement("button");
  r.className = "replay";
  r.innerHTML = '<svg class="ic"><use href="#i-sound"/></svg>';
  r.setAttribute("aria-label", t("listen"));
  r.onclick = () => { hush(); speak(text); };
  div.append(r);
}

function answerFromTopic(topic) {
  if (state.busy) return;
  const ui = state.lang.ui;
  addMsg("me", `${topic.icon} ${topic.title[ui] || topic.title.en}`);
  let answer = topic.answer[ui] || topic.answer.en;
  if (topic.id === "safe" && HELPLINE) answer += ` ${t("helpline")} ${HELPLINE}`;
  addMsg("hana", answer, true);
  hush();
  speak(answer);
  // Keep in history so follow-up questions to the AI have context.
  state.history.push({ role: "user", content: topic.title[ui] || topic.title.en }, { role: "assistant", content: answer });
}

// ---------- asking the AI ----------
async function ask(question) {
  question = question.trim();
  if (!question || state.busy) return;
  addMsg("me", question);
  hush();

  if (!navigator.onLine) {
    addMsg("hana", t("offline"), true);
    speak(t("offline"));
    addFirstCard();
    return;
  }

  setBusy(true);
  const bubble = addMsg("hana", t("thinking"));
  bubble.classList.add("typing");
  let answer = "";
  let spokenUpTo = 0;
  const controller = new AbortController();
  state.abort = controller;

  try {
    const onText = (full) => {
      if (!answer) { bubble.classList.remove("typing"); }
      answer = full;
      bubble.textContent = answer;
      bubble.scrollIntoView({ block: "end" });
      // Speak finished sentences while the rest is still arriving.
      const cut = lastSentenceEnd(answer);
      if (cut > spokenUpTo) { speak(answer.slice(spokenUpTo, cut), true); spokenUpTo = cut; }
    };
    const failed = IN_ARTIFACT
      ? await askViaArtifact(question, controller.signal, onText)
      : await askViaServer(question, controller.signal, onText);
    if (spokenUpTo < answer.length) speak(answer.slice(spokenUpTo), true);
    if (failed && !answer) throw new Error("failed");
    bubble.classList.remove("typing");
    addReplay(bubble, answer);
    state.history.push({ role: "user", content: question }, { role: "assistant", content: answer });
  } catch (e) {
    if (controller.signal.aborted) return;
    bubble.classList.remove("typing");
    bubble.textContent = t("error");
    speak(t("error"));
    addFirstCard();
  } finally {
    state.abort = null;
    setBusy(false);
  }
}

async function askViaServer(question, signal, onText) {
  const res = await fetch("/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(KIOSK_TOKEN ? { "X-Kiosk-Token": KIOSK_TOKEN } : {}) },
    body: JSON.stringify({ question, lang: `${state.lang.name} (${state.lang.code})`, history: state.history }),
    signal,
  });
  if (!res.ok || !res.body) throw new Error(String(res.status));
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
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
  // The artifact's Claude call has no memory and no system field: the rules go first.
  const rules = `${self.HANA_SYSTEM_PROMPT}\n\nThe tablet's selected language is ${state.lang.name} (${state.lang.code}). Still answer in the language she actually speaks.\n\nHer message follows.\n\n`;
  const turns = [...state.history, { role: "user", content: question }];
  const firstUser = turns.findIndex((m) => m.role === "user");
  const input = turns.map((m, i) => (i === firstUser ? { ...m, content: rules + m.content } : m));
  const res = await caps.sample(input, {
    signal,
    cache: false,
    onText: ({ text }) => { if (text && text !== "Thinking...") onText(text); },
  });
  if (res?.text) onText(res.text);
  return !res?.text;
}

function lastSentenceEnd(text) {
  // Sentence enders across scripts: Latin, Devanagari danda, Arabic, CJK, Amharic, Burmese.
  const re = /[.!?।۔؟。！？።၊။]\s/g;
  let last = 0, m;
  while ((m = re.exec(text))) last = m.index + 1;
  return last;
}

function setBusy(b) {
  state.busy = b;
  $("log").setAttribute("aria-busy", String(b));
  $("mic").classList.toggle("busy", b);
  $("micLabel").textContent = b ? t("thinking") : t("tap");
}

// ---------- speech output: a warm, clear female voice ----------
// Artifact: the Claude voice "airy", a little slower; if it is not offered or fails, the device speaks.
// Device: the best female voice for her language; with no voice list (yet) the browser's default voice
// for the language – never silent without a reason.
let voices = [];
const loadVoices = () => (voices = speechSynthesis.getVoices());
if (window.speechSynthesis) {
  loadVoices();
  speechSynthesis.onvoiceschanged = loadVoices;
}
const FEMALE = /female|woman|frau|samantha|karen|moira|tessa|fiona|victoria|zira|aria|jenny|sonia|libby|natasha|ava|allison|susan|am[eé]lie|audrey|marie|denise|anna|helena|petra|katja|paulina|m[oó]nica|elvira|luciana|joana|francisca|raquel|lekha|swara|kalpana|heera|sara|salma|hoda|zariyah|laila|damayanti|gadis|linh|hoaimy|yelda|emel|zuri|rehema|ezinne|abeo|ubax|mekdes|leah|thandi|nilar|latifa|dilara|uzma|nabanita|hemkala|seraphina|amala|vicki|marlene|ingrid|alice|ellen|nora|carmen|lucia|catherine|serena|kate/i;
const MALE = /\bmale\b|\bman\b|david|mark|daniel|alex\b|fred|thomas|jorge|diego|rishi|aaron|arthur|gordon|ralph|guy|ryan|conrad|henri|stefan|hamed|naayf|madhur|prabhat|bashkar|asad|ahmet|thiha|farid|abdullahi|ameha|chilemba|themba|muuse|daudi|markus|yannick|killian|florian|jonas|reed|rocko|eddy|grandpa|albert|bruce/i;
function pickVoice(code) {
  const base = code.split("-")[0].toLowerCase();
  const list = voices.filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith(base) && !MALE.test(v.name));
  const score = (v) => (v.lang.replace("_", "-") === code ? 2 : 0) + (/natural|neural|online|enhanced|premium|wavenet|google/i.test(v.name) ? 4 : 0)
    + (FEMALE.test(v.name) ? 5 : 0) + (v.localService ? 0 : 1);
  return list.sort((a, b) => score(b) - score(a))[0] || null;
}
let speakSeq = 0, ttsStarted = false;
function speak(text, append = false) {
  if (!state.lang || !text.trim()) return;
  const code = state.lang.code;
  const base = code.split("-")[0];
  const seq = ++speakSeq;
  if (caps.tts) {
    const line = [{ text: text.trim(), language: base, voice: "airy", rate: 0.92 }];
    if (!append) ttsStarted = false;
    (append ? caps.tts.add(line) : caps.tts.speak(line)).catch((err) => {
      if (seq !== speakSeq || ttsStarted || ["viewer_stopped", "busy", "rate_limited"].includes(err?.code)) return;
      deviceSpeak(text, append, code);
    });
    return;
  }
  deviceSpeak(text, append, code);
}
function deviceSpeak(text, append, code) {
  if (!window.speechSynthesis) return;
  if (!voices.length) loadVoices();
  const voice = pickVoice(code);
  if (!append) speechSynthesis.cancel();
  speechSynthesis.resume();
  const u = new SpeechSynthesisUtterance(text);
  if (voice) u.voice = voice;
  u.lang = voice?.lang || code;
  u.rate = 0.92; // a little slower for young listeners
  u.pitch = 1.08;
  speechSynthesis.speak(u);
}
function hush() {
  speakSeq++;
  caps.tts?.stop?.();
  if (window.speechSynthesis) speechSynthesis.cancel();
}
const isSpeaking = () => ttsSpeaking || (!!window.speechSynthesis && speechSynthesis.speaking);

// ---------- speech input ----------
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null;

// ---------- server speech recognition (preferred) ----------
// When the NGO runs the speech sidecar (stt/), the voice goes ONLY to our own server, which
// understands all 25 languages (Meta MMS). Without it: the browser's recognition (sends audio
// to Google/Apple, fewer languages). Audio is recorded as 16 kHz mono WAV, never stored.
const STT = { available: false };
let recording = null;
async function checkStt() {
  if (IN_ARTIFACT) return;
  try {
    const r = await fetch("/api/health", { cache: "no-store" });
    STT.available = (await r.json()).stt === true;
  } catch { STT.available = false; }
  updateMicAvailability();
}

async function startRecording() {
  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = new AC(); // created inside the tap so it may start
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  } catch {
    ctx.close();
    return micFailed();
  }
  const src = ctx.createMediaStreamSource(stream);
  const chunks = [];
  let heard = false, silent = 0, total = 0, done = false, node;
  const sr = ctx.sampleRate;

  const finish = (cancel = false) => {
    if (done) return;
    done = true;
    recording = null;
    try { src.disconnect(); node.disconnect(); } catch {}
    stream.getTracks().forEach((tr) => tr.stop());
    ctx.close().catch(() => {});
    $("mic").classList.remove("listening");
    $("mic").style.removeProperty("--level");
    if (cancel) return;
    if (!heard) return notHeard();
    sendAudio(encodeWav(downsample(chunks, sr, 16000)));
  };
  const onChunk = (f32) => {
    if (done) return;
    chunks.push(f32);
    total += f32.length;
    let sum = 0;
    for (let i = 0; i < f32.length; i++) sum += f32[i] * f32[i];
    const rms = Math.sqrt(sum / f32.length);
    $("mic").style.setProperty("--level", Math.min(1, rms * 8).toFixed(2));
    if (rms > 0.02) { heard = true; silent = 0; } else if (heard) silent += f32.length / sr;
    if ((heard && silent > 1.6) || total / sr > 28) finish();
  };
  try {
    await ctx.audioWorklet.addModule("../rec-worklet.js");
    node = new AudioWorkletNode(ctx, "hana-rec");
    node.port.onmessage = (e) => onChunk(e.data);
  } catch {
    node = ctx.createScriptProcessor(4096, 1, 1); // older tablets
    node.onaudioprocess = (e) => onChunk(new Float32Array(e.inputBuffer.getChannelData(0)));
  }
  src.connect(node);
  node.connect(ctx.destination); // outputs silence; keeps the graph running
  recording = { stop: () => finish(), cancel: () => finish(true) };
  hush();
  $("mic").classList.add("listening");
  $("micLabel").textContent = t("listening");
}

function downsample(chunks, from, to) {
  const len = chunks.reduce((n, c) => n + c.length, 0);
  const all = new Float32Array(len);
  let o = 0;
  for (const c of chunks) { all.set(c, o); o += c.length; }
  if (from === to) return all;
  const ratio = from / to, out = new Float32Array(Math.floor(len / ratio));
  for (let i = 0; i < out.length; i++) {
    const a = Math.floor(i * ratio), b = Math.min(len, Math.floor((i + 1) * ratio));
    let s = 0;
    for (let j = a; j < b; j++) s += all[j];
    out[i] = s / Math.max(1, b - a); // averaging = simple low-pass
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
    const res = await fetch(`/api/transcribe?lang=${encodeURIComponent(state.lang.ui)}`, {
      method: "POST",
      headers: { "Content-Type": "audio/wav", ...(KIOSK_TOKEN ? { "X-Kiosk-Token": KIOSK_TOKEN } : {}) },
      body: wav,
    });
    if (!res.ok) throw new Error(String(res.status));
    text = String((await res.json()).text || "").trim();
  } catch {
    STT.available = false; // server speech is down: use the browser's recognition next time
    updateMicAvailability();
  } finally {
    setBusy(false);
  }
  if (text) ask(text);
  else notHeard();
}

function notHeard() {
  if (!state.lang) return;
  $("micLabel").textContent = micAvailable() ? t("tap") : t("noMic");
  addMsg("hana", t("notHeard"), true);
  speak(t("notHeard"));
}

// Platform dictation (artifact test mode)
let dictating = false, dictated = "";
function wireDictation(d) {
  d.onPartial(({ text }) => { $("micLabel").textContent = (dictated + " " + text).trim() || t("listening"); });
  d.onFinal(({ text }) => { dictated = (dictated + " " + text).trim(); $("micLabel").textContent = dictated; });
  d.onState(({ state: s }) => {
    dictating = s === "listening";
    $("mic").classList.toggle("listening", dictating);
    if (dictating) return;
    $("micLabel").textContent = state.busy ? t("thinking") : t("tap");
    const q = dictated;
    dictated = "";
    if (q && state.lang) ask(q);
  });
}

// Speech input: platform dictation in the artifact, else the browser's own recognition
// (Chrome/Edge/Samsung on Android and desktop, Safari on iPhone/iPad). Needs HTTPS or localhost.
let micBlocked = false;
function micAvailable() {
  if (micBlocked) return false;
  if (IN_ARTIFACT) return !!caps.dictation;
  return (STT.available && !!navigator.mediaDevices?.getUserMedia) || (!!Recognition && window.isSecureContext !== false);
}
function updateMicAvailability() {
  const ok = micAvailable();
  $("mic").hidden = !ok;
  if (state.lang && !state.busy) $("micLabel").textContent = ok ? t("tap") : t("noMic");
}
function micFailed() {
  micBlocked = true;
  $("mic").classList.remove("listening");
  updateMicAvailability();
  $("typeInput").focus();
}

function toggleMic() {
  touch();
  if (state.busy) return;
  if (IN_ARTIFACT && caps.dictation) {
    const d = caps.dictation;
    if (dictating) { d.stop().catch(() => {}); return; }
    dictated = "";
    // called straight from the tap, as the platform requires
    d.start().catch((e) => { if (String(e?.message || e).includes("not_granted")) micFailed(); });
    hush();
    $("micLabel").textContent = t("listening");
    return;
  }
  if (recording) { recording.stop(); return; }
  if (STT.available && navigator.mediaDevices?.getUserMedia) { startRecording(); return; }
  if (!Recognition) { $("typeInput").focus(); return; }
  if (rec) { rec.stop(); return; }

  hush();
  rec = new Recognition();
  rec.lang = state.lang.code;
  rec.interimResults = true;
  rec.maxAlternatives = 1;
  const finals = [];
  $("mic").classList.add("listening");
  $("micLabel").textContent = t("listening");

  rec.onresult = (e) => {
    let interim = "";
    finals.length = 0;
    for (const r of e.results) (r.isFinal ? finals.push(r[0].transcript) : (interim += r[0].transcript));
    $("micLabel").textContent = (finals.join(" ") + " " + interim).trim() || t("listening");
  };
  rec.onerror = (e) => {
    // Mic refused, no recognizer for this language, or no service: fall back to typing and pictures.
    if (["not-allowed", "service-not-allowed", "language-not-supported", "audio-capture"].includes(e.error)) {
      rec.onend = null; rec = null; micFailed();
    }
  };
  rec.onend = () => {
    $("mic").classList.remove("listening");
    $("micLabel").textContent = t("tap");
    rec = null;
    const q = finals.join(" ").trim();
    if (q) ask(q);
  };
  try { rec.start(); } catch { rec = null; micFailed(); }
}

// ---------- privacy: wipe, hide, idle ----------
function wipe() {
  if (rec) { rec.onend = null; rec.abort(); rec = null; }
  recording?.cancel();
  state.abort?.abort();
  hush();
  if (dictating) caps.dictation?.stop().catch(() => {});
  dictated = "";
  $("log").innerHTML = "";
  $("typeInput").value = "";
  $("mic").classList.remove("listening", "busy");
  state = fresh();
  document.documentElement.dir = "ltr";
  document.documentElement.lang = "en";
  hideIdle();
}

function resetToStart() {
  wipe();
  show("start");
}

// The lock screen stays in the girl's own language (hint, time and date), even though the chat is wiped.
let lockLang = null;
function quickHide() {
  lockLang = state.lang || lockLang;
  wipe();
  document.title = "Clock";
  const n = $("neutral");
  n.lang = lockLang?.code || navigator.language || "en";
  n.dir = lockLang?.rtl ? "rtl" : "ltr";
  n.querySelector(".unlock").textContent = (UI_TEXT[lockLang?.ui] || UI_TEXT.en).unlock;
  show("neutral");
  tickClock();
  $("neutral").focus();
}

let taps = [];
function neutralTap() {
  const now = Date.now();
  taps = [...taps.filter((x) => now - x < 1200), now];
  if (taps.length >= 3) { taps = []; document.title = "Hana"; show("start"); }
}
$("neutral").addEventListener("pointerdown", neutralTap);
// Keyboard and switch users can hide just as fast: Escape on the chat screen hides everything.
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && $("chat").classList.contains("active") && $("idle").hidden) quickHide();
});
$("neutral").addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); neutralTap(); } });

function tickClock() {
  const d = new Date();
  // If the device has no calendar words for her language, show the date in numbers only,
  // so the lock screen never mixes in a different language.
  let code = lockLang?.code || navigator.language || "en", known = false;
  try { known = Intl.DateTimeFormat.supportedLocalesOf([code]).length > 0; } catch { code = "en"; }
  $("clock").textContent = d.toLocaleTimeString(known ? code : [], { hour: "2-digit", minute: "2-digit" });
  $("dateLine").textContent = known
    ? d.toLocaleDateString(code, { weekday: "long", day: "numeric", month: "long" })
    : `${d.getDate()} / ${d.getMonth() + 1}`;
}
setInterval(() => $("neutral").classList.contains("active") && tickClock(), 10_000);

let idleTimer = null, warnTimer = null;
function touch() {
  clearTimeout(idleTimer);
  hideIdle();
  if (!$("chat").classList.contains("active")) return;
  idleTimer = setTimeout(startIdleWarning, IDLE_MS);
}
function startIdleWarning() {
  if (state.busy || isSpeaking()) return touch();
  let left = IDLE_WARN_S;
  $("idle").hidden = false;
  $("stillHere").focus();
  $("idleCount").textContent = left;
  warnTimer = setInterval(() => {
    left -= 1;
    $("idleCount").textContent = left;
    if (left <= 0) resetToStart();
  }, 1000);
}
function hideIdle() {
  clearInterval(warnTimer);
  $("idle").hidden = true;
}
["pointerdown", "keydown"].forEach((ev) => document.addEventListener(ev, touch, { passive: true }));

// ---------- online / offline ----------
function updateOnline() {
  $("offlineNote").hidden = navigator.onLine;
}
addEventListener("online", updateOnline);
addEventListener("offline", updateOnline);

// ---------- wire up ----------
$("mic").onclick = toggleMic;
$("typeForm").onsubmit = (e) => {
  e.preventDefault();
  const q = $("typeInput").value;
  $("typeInput").value = "";
  $("typeInput").blur();
  ask(q);
};
$("resetBtn").onclick = resetToStart;
$("hideBtn").onclick = quickHide;
$("langBtn").onclick = resetToStart;
$("stillHere").onclick = () => touch();
// Text size: normal → big → bigger → normal (a device setting, not about the girl)
const SIZES = ["", "big", "bigger"];
let sizeIdx = 0;
$("sizeBtn").onclick = () => {
  document.documentElement.classList.remove(...SIZES.filter(Boolean));
  sizeIdx = (sizeIdx + 1) % SIZES.length;
  if (SIZES[sizeIdx]) document.documentElement.classList.add(SIZES[sizeIdx]);
  $("sizeBtn").setAttribute("aria-pressed", String(sizeIdx > 0));
};
if (!IN_ARTIFACT) { updateMicAvailability(); checkStt(); }

buildLanguageGrid();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("../sw.js").catch(() => {});
