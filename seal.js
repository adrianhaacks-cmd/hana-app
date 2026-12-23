// End-to-end encryption for messages to a trusted adult ("sealed envelopes").
//
// The trusted adult's device creates a key pair once (helfer.html). The private key never leaves that
// device: it is stored as a non-extractable WebCrypto key, so not even the page itself can read it out.
// Her public key goes into the school's helpers.json.
//
// The girl's device seals her message for that public key before anything is sent:
//   ECDH P-256 with a fresh one-time key  →  HKDF-SHA-256  →  AES-256-GCM.
// The Hana server only ever holds the sealed envelope. It cannot read what happened, not even the topic.
// If the adult has several devices (several public keys), the message is sealed for each of them.

const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const ECDH = { name: "ECDH", namedCurve: "P-256" };
const INFO = enc.encode("hana sealed message v1");

// A short, stable id of a public key (the first 16 bytes of SHA-256 over its coordinates).
export async function keyId(jwk) {
  const hash = await crypto.subtle.digest("SHA-256", enc.encode(`${jwk.x}.${jwk.y}`));
  return [...new Uint8Array(hash).slice(0, 16)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// The same id as six pictures, so a person can compare two screens by eye ("🦋 🌙 …").
const PICS = ["🦋", "🌙", "🍎", "🐢", "⭐", "🌻", "🐬", "🔑", "🎈", "🍀", "🐝", "🌈", "🦊", "🍋", "🐼", "🚲"];
export async function keyPictures(jwk) {
  const id = await keyId(jwk);
  return [...id.slice(0, 6)].map((h) => PICS[parseInt(h, 16)]).join(" ");
}

async function boxKey(privateKey, publicKey, salt) {
  const bits = await crypto.subtle.deriveBits({ name: "ECDH", public: publicKey }, privateKey, 256);
  const hkdf = await crypto.subtle.importKey("raw", bits, "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt, info: INFO }, hkdf, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

const cleanJwk = (j) => ({ kty: "EC", crv: "P-256", x: String(j.x), y: String(j.y) });

// Girl's side: seal a small object for one or more public keys.
export async function seal(payload, publicJwks) {
  if (!publicJwks?.length) throw new Error("no key");
  const eph = await crypto.subtle.generateKey(ECDH, true, ["deriveBits"]);
  const epk = await crypto.subtle.exportKey("jwk", eph.publicKey);
  const salt = enc.encode(`${epk.x}.${epk.y}`);
  const plain = enc.encode(JSON.stringify(payload));
  const boxes = [];
  for (const jwk of publicJwks) {
    const pub = await crypto.subtle.importKey("jwk", cleanJwk(jwk), ECDH, false, []);
    const key = await boxKey(eph.privateKey, pub, salt);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plain);
    boxes.push({ kid: await keyId(jwk), iv: b64(iv), ct: b64(ct) });
  }
  return { v: 1, epk: cleanJwk(epk), boxes };
}

// Adult's side: open an envelope with this device's private key.
export async function open(sealed, privateKey, myKid) {
  const box = sealed?.boxes?.find((b) => b.kid === myKid);
  if (!box) throw new Error("not for this device");
  const epk = await crypto.subtle.importKey("jwk", cleanJwk(sealed.epk), ECDH, false, []);
  const key = await boxKey(privateKey, epk, enc.encode(`${sealed.epk.x}.${sealed.epk.y}`));
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(box.iv) }, key, unb64(box.ct));
  return JSON.parse(dec.decode(plain));
}

// Adult's side: this device's key pair, kept in IndexedDB. The private key is non-extractable.
const DB = "hana-helper", STORE = "keys";
function idb() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
async function idbDo(mode, fn) {
  const db = await idb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => { db.close(); resolve(req?.result); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}
export async function deviceKey(create = false) {
  let k = await idbDo("readonly", (s) => s.get("device"));
  if (!k && create) {
    const pair = await crypto.subtle.generateKey(ECDH, false, ["deriveBits"]); // private key: non-extractable
    const publicJwk = cleanJwk(await crypto.subtle.exportKey("jwk", pair.publicKey));
    k = { privateKey: pair.privateKey, publicJwk, kid: await keyId(publicJwk), created: Date.now() };
    await idbDo("readwrite", (s) => s.put(k, "device"));
  }
  return k || null;
}
export async function forgetDeviceKey() { await idbDo("readwrite", (s) => s.delete("device")); }
