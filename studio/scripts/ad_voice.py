"""Hindi voiceover for an ad: Chatterbox Multilingual (Hindi finetune), one line at a time.

Usage: <tts-venv>/bin/python scripts/ad_voice.py <slug>
Reads  public/ads/<slug>/script.json or public/toons/<slug>/script.json
       {voice: {...}, lines: [{hi, cap}]}  or  {voices: {name: {...}}, lines: [{who, hi, cap}]}
       (a voice may set "pitch" > 1 for a child's voice: shifted with ffmpeg)
Writes public/ads/<slug>/vo.wav        48 kHz mono
       public/ads/<slug>/words.json    {duration, lines: [{start, end}], words: [{text, start, end, line}]}

Each line is synthesised on its own, so line boundaries are exact. Words inside a line
are timed by Whisper (word timestamps) and mapped onto the script by character
alignment, then the Hinglish caption word with the same index takes that time.
Every line is checked with Whisper; if too much of it is missing (Chatterbox sometimes
drops words) it is re-rolled with another seed.

Licences: Chatterbox code + weights MIT (output carries Resemble's inaudible PerTh
watermark); faster-whisper MIT. The reference voice is a Kokoro (Apache-2.0) clip.
"""
import difflib
import hashlib
import json
import re
import subprocess
import sys
import unicodedata
from pathlib import Path

import numpy as np
import torch
from huggingface_hub import hf_hub_download
from safetensors.torch import load_file

ROOT = Path(__file__).resolve().parent.parent
SR_OUT = 48000
torch.set_num_threads(4)


def load_tts():
    from chatterbox.mtl_tts import ChatterboxMultilingualTTS, Conditionals
    from chatterbox.models.s3gen import S3Gen
    from chatterbox.models.t3 import T3
    from chatterbox.models.t3.modules.t3_config import T3Config
    from chatterbox.models.tokenizers import MTLTokenizer
    from chatterbox.models.voice_encoder import VoiceEncoder

    H, B = "ResembleAI/Chatterbox-Multilingual-hi", "ResembleAI/chatterbox"
    ve = VoiceEncoder()
    ve.load_state_dict(torch.load(hf_hub_download(B, "ve.pt"), map_location="cpu", weights_only=True))
    t3 = T3(T3Config.multilingual())
    st = load_file(hf_hub_download(H, "t3_hi.safetensors"))
    t3.load_state_dict(st["model"][0] if "model" in st else st)
    s3 = S3Gen()
    # the two missing keys are tokenizer buffers that S3Gen rebuilds itself
    s3.load_state_dict(load_file(hf_hub_download(H, "s3gen_v3.safetensors")), strict=False)
    tok = MTLTokenizer(hf_hub_download(H, "grapheme_mtl_merged_expanded_v1.json"))
    conds = Conditionals.load(hf_hub_download(B, "conds.pt"), map_location="cpu")
    return ChatterboxMultilingualTTS(t3.eval(), s3.eval(), ve.eval(), tok, "cpu", conds=conds)


def norm(s):
    s = unicodedata.normalize("NFC", s)
    s = s.replace("़", "")  # nukta: ज़ == ज for matching
    return re.sub(r"[^\w]", "", s)


def trim(x, sr, thr=0.012, pad=0.04):
    a = np.abs(x)
    k = int(sr * 0.01)
    env = np.convolve(a, np.ones(k) / k, mode="same")
    idx = np.where(env > thr)[0]
    if not len(idx):
        return x
    s = max(0, idx[0] - int(pad * sr))
    e = min(len(x), idx[-1] + int(pad * sr))
    return x[s:e]


def resample(x, sr_in, sr_out, tempo=1.0, pitch=1.0):
    af = f"aresample={sr_out}" + (f",atempo={tempo:.4f}" if abs(tempo - 1) > 1e-3 else "")
    if abs(pitch - 1) > 1e-3:  # raise pitch and formants, keep duration (scaled by tempo)
        af = f"asetrate={int(sr_in * pitch)},aresample={sr_out},atempo={tempo / pitch:.4f}"
    p = subprocess.run(
        ["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(sr_in), "-ac", "1", "-i", "-", "-af", af, "-f", "f32le", "-"],
        input=x.astype(np.float32).tobytes(), capture_output=True, check=True)
    return np.frombuffer(p.stdout, dtype=np.float32)


def align_line(script_words, wh_words, dur):
    """Map Whisper word times onto the script's words by character alignment."""
    # Whisper chars with interpolated times
    wch, wt = [], []
    for w in wh_words:
        c = norm(w.word)
        for i, ch in enumerate(c):
            wch.append(ch)
            wt.append(w.start + (w.end - w.start) * (i + 0.5) / max(1, len(c)))
    sch, owner = [], []
    for wi, w in enumerate(script_words):
        for ch in norm(w):
            sch.append(ch)
            owner.append(wi)
    times = [None] * len(sch)
    sm = difflib.SequenceMatcher(a=sch, b=wch, autojunk=False)
    for a, b, n in sm.get_matching_blocks():
        for k in range(n):
            times[a + k] = wt[b + k]
    out = []
    for wi in range(len(script_words)):
        ts = [times[i] for i in range(len(sch)) if owner[i] == wi and times[i] is not None]
        out.append((min(ts), max(ts)) if ts else None)
    # fill gaps by interpolating on character position
    n = len(script_words)
    lens = [max(1, len(norm(w))) for w in script_words]
    cum = np.concatenate([[0], np.cumsum(lens)]) / sum(lens)
    for wi in range(n):
        if out[wi] is None:
            prev = next((out[j][1] for j in range(wi - 1, -1, -1) if out[j]), 0.0)
            nxt = next((out[j][0] for j in range(wi + 1, n) if out[j]), dur)
            out[wi] = (prev, max(prev + 0.08, nxt))
    # widen each word to the next word's start so captions don't flicker
    res = []
    for wi, (s, e) in enumerate(out):
        s = max(0.0, s - 0.06)
        nxt = out[wi + 1][0] - 0.06 if wi + 1 < n else dur
        res.append((s, max(e + 0.05, min(nxt, e + 0.25))))
    return res, sm.ratio()


def main(slug):
    d = ROOT / "public" / "ads" / slug
    if not d.exists():
        d = ROOT / "public" / "toons" / slug
    spec = json.loads((d / "script.json").read_text())
    voices = spec.get("voices") or {"narrator": spec["voice"]}
    tts = load_tts()
    conds = {}
    from faster_whisper import WhisperModel
    wm = WhisperModel("small", device="cpu", compute_type="int8")

    cache = d / ".lines"
    cache.mkdir(exist_ok=True)
    v0 = next(iter(voices.values()))
    gap_comma, gap_stop = v0.get("gapComma", 0.16), v0.get("gapStop", 0.34)
    audio, words, lines, t = [], [], [], 0.25
    audio.append(np.zeros(int(0.25 * SR_OUT), np.float32))
    for li, line in enumerate(spec["lines"]):
        who = line.get("who", "narrator")
        v = voices[who]
        if who not in conds:
            tts.prepare_conditionals(str(ROOT / v["ref"]), exaggeration=v.get("exaggeration", 0.5))
            conds[who] = tts.conds
        tts.conds = conds[who]
        hi_words, cap_words = line["hi"].split(), line["cap"].split()
        if len(hi_words) != len(cap_words):
            sys.exit(f"line {li}: {len(hi_words)} Hindi words vs {len(cap_words)} caption words\n  {line['hi']}\n  {line['cap']}")
        best = None
        for attempt in range(4):
            seed = v.get("seed", 7) + attempt * 101 + li
            key = cache / f"{li}-{seed}-{hashlib.md5(repr((line['hi'], v.get('exaggeration'), v.get('cfg'), v['ref'])).encode()).hexdigest()[:8]}.npy"
            if key.exists():
                wav = np.load(key)
            else:
                torch.manual_seed(seed)
                wav = tts.generate(line["hi"], language_id="hi", exaggeration=v.get("exaggeration", 0.5),
                                   cfg_weight=v.get("cfg", 0.5)).squeeze().numpy()
                np.save(key, wav)
            x = resample(trim(wav, tts.sr), tts.sr, SR_OUT, v.get("tempo", 1.0), v.get("pitch", 1.0))
            segs, _ = wm.transcribe(x if SR_OUT == 16000 else resample(x, SR_OUT, 16000), language="hi", word_timestamps=True)
            wh = [w for s in segs for w in s.words]
            timing, score = align_line(hi_words, wh, len(x) / SR_OUT)
            print(f"line {li} seed {seed}: match {score:.2f}  heard: {''.join(w.word for w in wh).strip()}", flush=True)
            if best is None or score > best[2]:
                best = (x, timing, score)
            if score >= 0.72:
                break
        x, timing, score = best
        for wi, (s, e) in enumerate(timing):
            words.append({"text": cap_words[wi], "start": round(t + s, 3), "end": round(t + e, 3), "line": li})
        lines.append({"start": round(t, 3), "end": round(t + len(x) / SR_OUT, 3), "match": round(score, 2), "who": who})
        audio.append(x)
        t += len(x) / SR_OUT
        gap = gap_stop if re.search(r"[।.!?]$", line["hi"]) else gap_comma
        if li < len(spec["lines"]) - 1:
            audio.append(np.zeros(int(gap * SR_OUT), np.float32))
            t += gap
    audio.append(np.zeros(int(0.4 * SR_OUT), np.float32))
    y = np.concatenate(audio)
    y = y / max(1e-6, np.abs(y).max()) * 0.89
    import soundfile as sf
    sf.write(d / "vo.wav", y, SR_OUT, subtype="PCM_16")
    # mouth-opening envelope at 30 fps for lip-sync (RMS, 0..1)
    hop = SR_OUT // 30
    rms = np.sqrt(np.convolve(y ** 2, np.ones(hop) / hop, mode="same")[::hop])
    env = np.clip(rms / (np.percentile(rms[rms > 1e-4], 95) + 1e-6), 0, 1)
    (d / "words.json").write_text(json.dumps({"duration": round(len(y) / SR_OUT, 3), "lines": lines, "words": words,
                                              "env": [round(float(e), 2) for e in env]}, ensure_ascii=False, indent=1))
    print(f"vo.wav {len(y) / SR_OUT:.2f}s, {len(words)} words")


if __name__ == "__main__":
    main(sys.argv[1])
