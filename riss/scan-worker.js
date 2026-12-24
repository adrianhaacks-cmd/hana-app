// Liest QR-Bilder neben der Oberfläche her, damit nichts ruckelt.
importScripts("vendor/jsQR.js");
onmessage = (e) => {
  const { buf, w, h } = e.data;
  const r = jsQR(new Uint8ClampedArray(buf), w, h, { inversionAttempts: "dontInvert" });
  postMessage(r && r.binaryData.length ? new Uint8Array(r.binaryData) : null);
};
