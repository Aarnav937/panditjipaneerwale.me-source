"""script.md -> per-line TTS audio (narrator + character voices) -> vo.wav + words.json.

script.md format, one spoken line per row:  N: text   /   M: text   (speaker keys map to story.json "voices")
Engines (per voice, "engine" key):
  kokoro  local Kokoro-82M (Apache-2.0), e.g. {"engine": "kokoro", "voice": "am_michael", "speed": 1.1}
  edge    Microsoft Edge online voices (default), e.g. {"voice": "en-IN-PrabhatNeural", "rate": "+22%"}
Both report word timings directly, so no Whisper pass is needed.
Usage: python scripts/voice.py public/stories/<slug>
"""
import asyncio, hashlib, json, os, re, ssl, subprocess, sys, time, wave
import numpy as np

# Behind a TLS-inspecting proxy (cloud sessions) trust the proxy CA; harmless elsewhere.
_ca = os.environ.get("SSL_CERT_FILE") or ("/root/.ccr/ca-bundle.crt" if os.path.exists("/root/.ccr/ca-bundle.crt") else None)
if _ca:
    os.environ.setdefault("SSL_CERT_FILE", _ca)
    os.environ.setdefault("REQUESTS_CA_BUNDLE", _ca)

SR = 48000
GAP = 0.14          # silence between lines (s)
SPEAKER_GAP = 0.22  # extra silence when the speaker changes
LEAD = 0.06         # voice starts on frame ~2
TARGET_WPS = 3.5


async def synth(text, voice, rate, pitch):
    import edge_tts
    import edge_tts.communicate as _c
    if _ca:
        _c.SSL_CTX = ssl.create_default_context(cafile=_ca)
    c = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch, boundary="WordBoundary")
    audio = bytearray()
    bounds = []
    async for ch in c.stream():
        if ch["type"] == "audio":
            audio += ch["data"]
        elif ch["type"] == "WordBoundary":
            bounds.append((ch["text"], ch["offset"] / 1e7, (ch["offset"] + ch["duration"]) / 1e7))
    return bytes(audio), bounds


def synth_cached(cache_dir, text, voice, rate, pitch):
    key = hashlib.sha1(json.dumps([text, voice, rate, pitch]).encode()).hexdigest()[:16]
    mp3p, jp = os.path.join(cache_dir, key + ".mp3"), os.path.join(cache_dir, key + ".json")
    if os.path.exists(mp3p) and os.path.exists(jp):
        return open(mp3p, "rb").read(), [tuple(b) for b in json.load(open(jp))]
    for attempt in range(6):
        try:
            mp3, bounds = asyncio.run(synth(text, voice, rate, pitch))
            if bounds:
                break
        except Exception as e:  # service hiccups / rate limits
            print(f"    retry {attempt + 1}: {type(e).__name__}")
        time.sleep(2 + attempt * 3)
    else:
        sys.exit("edge-tts kept failing; try again later or switch voice engine")
    os.makedirs(cache_dir, exist_ok=True)
    open(mp3p, "wb").write(mp3)
    json.dump(bounds, open(jp, "w"))
    return mp3, bounds


_KOKORO = {}


def kokoro_cached(cache_dir, text, voice, speed):
    """Local Kokoro-82M. Returns (pcm float32 @ SR, [(token, start, end)]) with per-token timings."""
    key = hashlib.sha1(json.dumps(["kokoro", text, voice, speed]).encode()).hexdigest()[:16]
    wp, jp = os.path.join(cache_dir, key + ".k.npy"), os.path.join(cache_dir, key + ".k.json")
    if os.path.exists(wp) and os.path.exists(jp):
        return np.load(wp), [tuple(b) for b in json.load(open(jp))]
    from kokoro import KPipeline
    lang = voice[0]  # a=American, b=British, h=Hindi... (voice ids start with the language letter)
    lang = lang if lang in "ab" else "a"  # English G2P for any voice: an hf_/hm_ voice then speaks English with its own accent
    if lang not in _KOKORO:
        _KOKORO[lang] = KPipeline(lang_code=lang, repo_id="hexgrad/Kokoro-82M")
    chunks, bounds, offset = [], [], 0.0
    for r in _KOKORO[lang](text, voice=voice, speed=speed):
        a = r.audio.numpy().astype(np.float32)
        for tk in r.tokens or []:
            if tk.start_ts is not None and tk.end_ts is not None and norm(tk.text):
                bounds.append((tk.text, offset + tk.start_ts, offset + tk.end_ts))
        chunks.append(a)
        offset += len(a) / 24000
    a24 = np.concatenate(chunks)
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-f", "f32le", "-ac", "1", "-ar", "24000", "-i", "pipe:0", "-ar", str(SR), "-f", "f32le", "pipe:1"],
                         input=a24.tobytes(), capture_output=True, check=True).stdout
    pcm = np.frombuffer(pcm, dtype=np.float32).copy()
    os.makedirs(cache_dir, exist_ok=True)
    np.save(wp, pcm)
    json.dump(bounds, open(jp, "w"))
    return pcm, bounds


def align_chars(tokens, bounds):
    """Map engine tokens onto script tokens by character position (engines split "you'll", "₹80", "low-poly" differently)."""
    flat, owner = "", []
    for i, t in enumerate(tokens):
        n = norm(t)
        flat += n
        owner += [i] * len(n)
    spans = [[None, None] for _ in tokens]
    cur = 0
    for text, s, e in bounds:
        n = norm(text)
        pos = flat.find(n, cur, cur + len(n) + 40) if n else -1
        if pos < 0:
            continue
        for i in {owner[pos], owner[pos + len(n) - 1]}:
            sp = spans[i]
            sp[0] = s if sp[0] is None else min(sp[0], s)
            sp[1] = e if sp[1] is None else max(sp[1], e)
        cur = pos + len(n)
    out, last = [], 0.0
    for i, t in enumerate(tokens):  # tokens the engine skipped (e.g. "—") get a short slot after the previous word
        s, e = spans[i]
        if s is None:
            nxt = next((spans[j][0] for j in range(i + 1, len(tokens)) if spans[j][0] is not None), last + 0.15)
            s, e = last, max(last + 0.05, min(nxt, last + 0.15))
        out.append([t, s, e])
        last = e
    return out


def mp3_to_pcm(mp3: bytes):
    out = subprocess.run(["ffmpeg", "-v", "error", "-i", "pipe:0", "-f", "s16le", "-ac", "1", "-ar", str(SR), "pipe:1"], input=mp3, capture_output=True, check=True).stdout
    return np.frombuffer(out, dtype=np.int16).astype(np.float32) / 32768


def tighten(clip, words, max_gap=0.17, margin=0.07):
    """Cut long pauses between words (TTS pauses at every full stop; this format talks fast)."""
    keep, shift, out_words, cursor = [], 0.0, [], 0.0
    xf = int(0.006 * SR)
    for i, (t, s, e) in enumerate(words):
        if i + 1 < len(words):
            gap = words[i + 1][1] - e
            if gap > max_gap:
                a, b = e + margin, words[i + 1][1] - (max_gap - margin)
                if b > a:
                    keep.append((cursor, a)); cursor = b
        out_words.append([t, s, e])
    keep.append((cursor, len(clip) / SR))
    pieces, new_words = [], []
    removed_before = []  # (time, cumulative removed)
    total_removed = 0.0
    for k, (a, b) in enumerate(keep):
        seg = clip[int(a * SR):int(b * SR)].copy()
        if len(seg) > 2 * xf:
            seg[:xf] *= np.linspace(0, 1, xf); seg[-xf:] *= np.linspace(1, 0, xf)
        pieces.append(seg)
        if k + 1 < len(keep):
            total_removed += keep[k + 1][0] - b
            removed_before.append((keep[k + 1][0], total_removed))
    def mapt(x):
        r = 0.0
        for tt, cum in removed_before:
            if x >= tt - 1e-6: r = cum
        return x - r
    for t, s, e in out_words:
        new_words.append([t, mapt(s), mapt(e)])
    return np.concatenate(pieces), new_words


def norm(s):
    return re.sub(r"[^a-z0-9]", "", s.lower())


def align(tokens, bounds):
    """Map edge-tts boundaries (which may span several tokens, e.g. 'In 1963') onto script tokens (which keep punctuation)."""
    out = []
    p = 0
    for text, s, e in bounds:
        k = max(1, len(text.split()))
        group = tokens[p:p + k]
        if not group:
            break
        total = sum(max(1, len(norm(t))) for t in group)
        t0 = s
        for t in group:
            d = (e - s) * max(1, len(norm(t))) / total
            out.append([t, t0, t0 + d])
            t0 += d
        p += k
    last = out[-1][2] if out else 0
    for t in tokens[p:]:  # anything the TTS did not report
        out.append([t, last, last + 0.2])
        last += 0.2
    return out


def main(story_dir):
    story = json.load(open(os.path.join(story_dir, "story.json")))
    voices = story["voices"]
    lines = []
    for raw in open(os.path.join(story_dir, "script.md"), encoding="utf-8"):
        m = re.match(r"^\s*([A-Z][A-Z0-9]*)\s*:\s*(.+?)\s*$", raw)
        if m:
            lines.append((m.group(1), m.group(2)))
    if not lines:
        sys.exit("no 'N: text' lines found in script.md")

    pcm = [np.zeros(int(LEAD * SR), np.float32)]
    t = LEAD
    words = []
    prev = None
    for li, (spk, text) in enumerate(lines):
        v = voices[spk]
        cache = os.path.join(story_dir, ".tts-cache")
        if v.get("engine", "edge") == "kokoro":
            audio, bounds = kokoro_cached(cache, text, v["voice"], float(v.get("speed", 1.0)))
            mapped = align_chars(text.split(), bounds)
        else:
            mp3, bounds = synth_cached(cache, text, v["voice"], v.get("rate", "+0%"), v.get("pitch", "+0Hz"))
            audio = mp3_to_pcm(mp3)
            mapped = align(text.split(), bounds) if bounds else []
        if not bounds:
            sys.exit(f"TTS returned no word timings for line {li + 1}")
        start = max(0.0, bounds[0][1] - 0.04)
        end = min(len(audio) / SR, bounds[-1][2] + 0.12)
        clip = audio[int(start * SR):int(end * SR)]
        if prev is not None:
            gap = GAP + (SPEAKER_GAP if spk != prev else 0)
            pcm.append(np.zeros(int(gap * SR), np.float32))
            t += gap
        rel = [[w, s - start, e - start] for w, s, e in mapped]
        clip, rel = tighten(clip, rel)
        for w, s, e in rel:
            words.append({"text": w, "start": round(t + s, 3), "end": round(t + e, 3), "speaker": spk, "line": li})
        pcm.append(clip)
        t += len(clip) / SR
        prev = spk
        print(f"  [{spk}] {text[:60]}  ({len(clip) / SR:.2f}s)")

    full = np.concatenate(pcm + [np.zeros(int(0.3 * SR), np.float32)])
    # global tempo: aim for ~3.5 spoken words/s, never more than 1.18x
    wps = len(words) / max(0.1, words[-1]["end"] - words[0]["start"])
    factor = min(1.18, max(1.0, TARGET_WPS / wps))
    if factor > 1.005:
        raw = (np.clip(full, -1, 1) * 32767).astype(np.int16).tobytes()
        sped = subprocess.run(["ffmpeg", "-v", "error", "-f", "s16le", "-ac", "1", "-ar", str(SR), "-i", "pipe:0", "-af", f"atempo={factor:.4f}", "-f", "s16le", "pipe:1"], input=raw, capture_output=True, check=True).stdout
        full = np.frombuffer(sped, dtype=np.int16).astype(np.float32) / 32768
        for w in words:
            w["start"] = round(w["start"] / factor, 3); w["end"] = round(w["end"] / factor, 3)
        print(f"atempo x{factor:.3f}")
    with wave.open(os.path.join(story_dir, "vo.wav"), "wb") as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR)
        f.writeframes((np.clip(full, -1, 1) * 32767).astype(np.int16).tobytes())
    dur = len(full) / SR
    json.dump({"duration": round(dur, 3), "words": words}, open(os.path.join(story_dir, "words.json"), "w"), indent=1)
    wps = len(words) / max(0.1, words[-1]["end"] - words[0]["start"])
    print(f"vo.wav {dur:.2f}s, {len(words)} words, {wps:.2f} words/s")


if __name__ == "__main__":
    main(sys.argv[1])
