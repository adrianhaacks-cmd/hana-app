"""Hana speech-to-text sidecar: turns a girl's spoken question into text, in her language.

Runs next to the Hana server on the same machine (listens on 127.0.0.1 only).
Model: Meta MMS (Massively Multilingual Speech, "facebook/mms-1b-all"): one open model,
more than 1,100 languages, including Hausa, Yoruba, Igbo, Kinyarwanda, Somali, Pashto,
Amharic, isiZulu and Burmese, which the speech recognition built into browsers often lacks.

Privacy: audio is held in memory only for the time of one request. Nothing is written to
disk, nothing is logged except error types. The voice never leaves the NGO's own server.

Start:  pip install -r requirements.txt && python stt_server.py
Env:    HANA_STT_PORT (8100), HANA_STT_MODEL (facebook/mms-1b-all),
        HANA_STT_FAKE=1 (no model, fixed text: for testing the plumbing)
"""
import io
import json
import os
import threading
import wave
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

import numpy as np

PORT = int(os.environ.get("HANA_STT_PORT", "8100"))
MODEL_ID = os.environ.get("HANA_STT_MODEL", "facebook/mms-1b-all")
FAKE = os.environ.get("HANA_STT_FAKE") == "1"
RATE = 16_000
MAX_SECONDS = 30
MAX_BYTES = MAX_SECONDS * RATE * 2 + 1024

# Hana's language codes -> MMS (ISO 639-3) codes; the first one the model knows is used.
LANGS = {
    "en": ["eng"], "fr": ["fra"], "es": ["spa"], "pt": ["por"], "sw": ["swh", "swa"],
    "ar": ["ara", "arb"], "hi": ["hin"], "bn": ["ben"], "ur": ["urd"], "ne": ["npi", "nep"],
    "am": ["amh"], "ha": ["hau"], "yo": ["yor"], "ig": ["ibo"], "zu": ["zul"], "so": ["som"],
    "rw": ["kin"], "id": ["ind"], "fil": ["tgl", "fil"], "vi": ["vie"], "my": ["mya"],
    "ps": ["pus", "pbt"], "fa": ["pes", "fas"], "tr": ["tur"], "de": ["deu"],
}


class Recognizer:
    """One shared model; the per-language adapter is switched under a lock."""

    def __init__(self):
        import torch
        from transformers import AutoProcessor, Wav2Vec2ForCTC

        self.torch = torch
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        self.processor = AutoProcessor.from_pretrained(MODEL_ID)
        self.model = Wav2Vec2ForCTC.from_pretrained(MODEL_ID).to(self.device).eval()
        vocab = getattr(self.processor.tokenizer, "vocab", {}) or {}
        self.known = set(vocab.keys()) if isinstance(vocab, dict) else set()
        self.current = None
        self.lock = threading.Lock()
        missing = [k for k, codes in LANGS.items() if self.known and not any(c in self.known for c in codes)]
        if missing:
            print("Hinweis: das Modell kennt diese Sprachen nicht:", ", ".join(missing))

    def code_for(self, lang):
        codes = LANGS.get(lang)
        if not codes:
            return None
        for c in codes:
            if not self.known or c in self.known:
                return c
        return None

    def transcribe(self, audio, lang):
        code = self.code_for(lang)
        if not code:
            raise LookupError(lang)
        with self.lock:
            if code != self.current:
                self.processor.tokenizer.set_target_lang(code)
                self.model.load_adapter(code)
                self.current = code
            inputs = self.processor(audio, sampling_rate=RATE, return_tensors="pt").to(self.device)
            with self.torch.inference_mode():
                logits = self.model(**inputs).logits
            ids = self.torch.argmax(logits, dim=-1)[0]
            return self.processor.decode(ids).strip()


class FakeRecognizer:
    def code_for(self, lang):
        return LANGS.get(lang, [None])[0]

    def transcribe(self, audio, lang):
        if not self.code_for(lang):
            raise LookupError(lang)
        return f"fake transcription ({lang}, {len(audio) / RATE:.1f} s)"


def read_wav(data):
    """16-bit PCM WAV, mono, 16 kHz (the app records exactly that) -> float32 array."""
    with wave.open(io.BytesIO(data)) as w:
        if w.getsampwidth() != 2 or w.getnchannels() != 1 or w.getframerate() != RATE:
            raise ValueError("expected 16 kHz mono 16-bit WAV")
        frames = w.readframes(min(w.getnframes(), MAX_SECONDS * RATE))
    return np.frombuffer(frames, dtype="<i2").astype(np.float32) / 32768.0


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):  # never log requests
        pass

    def reply(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if urlparse(self.path).path == "/health":
            return self.reply(200, {"ok": True, "languages": [k for k in LANGS if RECOGNIZER.code_for(k)]})
        self.reply(404, {"error": "not found"})

    def do_POST(self):
        url = urlparse(self.path)
        if url.path != "/transcribe":
            return self.reply(404, {"error": "not found"})
        lang = (parse_qs(url.query).get("lang") or [""])[0]
        length = int(self.headers.get("Content-Length") or 0)
        if not 44 < length <= MAX_BYTES:
            return self.reply(413, {"error": "size"})
        try:
            audio = read_wav(self.rfile.read(length))
            if len(audio) < RATE // 4:
                return self.reply(200, {"text": ""})
            text = RECOGNIZER.transcribe(audio, lang)
            del audio
            return self.reply(200, {"text": text})
        except LookupError:
            return self.reply(422, {"error": "language"})
        except Exception as e:  # log the type only, never content
            print("transcribe failed:", type(e).__name__)
            return self.reply(400, {"error": "audio"})


RECOGNIZER = FakeRecognizer() if FAKE else Recognizer()

if __name__ == "__main__":
    print(f"Hana-Spracherkennung läuft auf http://127.0.0.1:{PORT} ({'FAKE' if FAKE else MODEL_ID})")
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
