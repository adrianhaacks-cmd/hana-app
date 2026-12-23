// Builds one self-contained HTML file (dist/hana.html) for testing Hana as a claude.ai
// artifact on any phone: AI, dictation and voice then come from the artifact platform.
// Usage: node build-artifact.mjs          -> dist/hana.html (default design)
//        node build-artifact.mjs slash    -> dist/hana-slashsociety.html (slashsociety brand version)
//        node build-artifact.mjs newroots -> dist/hana-newroots.html (default design, "by New Roots")
//        node build-artifact.mjs einfach  -> dist/hana-einfach.html (simple version for girls 9–16; add "newroots" for that byline)
import "./build-knowledge.mjs"; // regenerate public/knowledge.js from public/lang/*.js first
import fs from "node:fs";
import { SYSTEM_PROMPT, SIMPLE_PROMPT } from "./prompt.js";

const read = (f) => fs.readFileSync(new URL(f, import.meta.url), "utf8");
const SLASH = process.argv[2] === "slash";
const EINFACH = process.argv[2] === "einfach";
// All versions share one engine (public/einfach.*); the skin only changes the look.
const SKIN = EINFACH ? "einfach" : SLASH ? "slash" : "standard";
const NEWROOTS = process.argv.slice(2).includes("newroots");
const icon = "data:image/svg+xml;base64," + Buffer.from(read(SLASH ? "public/icon-slash.svg" : "public/icon.svg")).toString("base64");
const fonts = EINFACH
  ? "family=Nunito:wght@600;700;800;900"
  : SLASH
  ? "family=Archivo:wght@400;500;600;700;800&family=Instrument+Serif&family=Caveat:wght@500&family=Space+Mono:wght@400;700"
  : "family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Inter:wght@400;500;600";
const css = read("public/einfach.css") + "\n" + read("public/skins.css");
const out = EINFACH ? (NEWROOTS ? "dist/hana-einfach-newroots.html" : "dist/hana-einfach.html")
  : SLASH ? "dist/hana-slashsociety.html" : NEWROOTS ? "dist/hana-newroots.html" : "dist/hana.html";
const knowledge = read("public/knowledge.js").replace(/^export /gm, "");
const sealLib = read("public/seal.js").replace(/^export /gm, "");
const app = read("public/einfach.js").replace(/^import .*knowledge\.js";\n/m, "");
const appAll = `const { seal } = (() => {\n${sealLib}\nreturn { seal };\n})();\n` + app.replace(/^import .*seal\.js";\n/m, "");
const safe = (js) => js.replace(/<\/script/gi, "<\\/script");

let html = read("public/einfach.html")
  .replace('data-skin="einfach"', `data-skin="${SKIN}"`)
  .replace('<span class="wm">slashsociety</span>', NEWROOTS ? '<span class="wm">New Roots</span>' : '<span class="wm">slashsociety</span>')
  .replace('<title>Hana</title>', '<title>Hana</title>\n  <meta name="claude:search" content="Hana is a voice app where girls ask questions about periods and puberty in their own language and hear a simple, kind answer read aloud. Big microphone button, picture cards for common questions, a language picker and buttons to delete or hide the conversation. Similar to a menstrual health helpline or chatbot.">')
  .replace(/\s*<link rel="manifest"[^>]*>/, "")
  .replace(/<link rel="icon"[^>]*>/, `<link rel="icon" href="${icon}">`)
  .replace(/src="icon\.svg"/g, `src="${icon}"`)
  // The kiosk server stays font-free (no outside requests = no traces); the test page may load web fonts.
  .replace('<link rel="stylesheet" href="skins.css">', "")
  .replace('<link rel="stylesheet" href="einfach.css">', `<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?${fonts}&display=swap">
  <style>\n${css}\n</style>`)
  .replace(
    '<script type="module" src="einfach.js"></script>',
    // a function, so "$$" or "$&" inside the code is never treated as a replacement pattern
    () => `<script>self.HANA_SYSTEM_PROMPT = ${safe(JSON.stringify(SYSTEM_PROMPT))};${EINFACH ? ` self.HANA_SIMPLE_PROMPT = ${safe(JSON.stringify(SIMPLE_PROMPT))};` : ""}</script>\n<script type="module">\n${safe(knowledge)}\n${safe(appAll)}\n</script>`,
  );

fs.mkdirSync(new URL("dist/", import.meta.url), { recursive: true });
fs.writeFileSync(new URL(out, import.meta.url), html);
console.log(out, (html.length / 1024).toFixed(0), "KB");
