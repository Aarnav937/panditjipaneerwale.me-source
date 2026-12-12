"""Synthesise original music beds and cartoon SFX (no samples, no licences needed).
Usage: python scripts/gen_audio.py  -> public/music/*.wav, public/sfx/*.wav
"""
import os, wave
import numpy as np

SR = 44100
rng = np.random.default_rng(7)
ROOT = os.path.join(os.path.dirname(__file__), "..", "public")


def write(path, x, stereo=False):
    x = x / max(1e-9, np.max(np.abs(x))) * 0.89
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with wave.open(path, "wb") as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR)
        f.writeframes((x * 32767).astype(np.int16).tobytes())


def t(d):
    return np.arange(int(d * SR)) / SR


def env(n, a=0.005, r=0.3):
    tt = np.arange(n) / SR
    return np.minimum(1, tt / a) * np.exp(-tt / r)


def lp(x, k=8):
    return np.convolve(x, np.ones(k) / k, mode="same")


def note(freq, d, kind="pluck", r=0.35):
    tt = t(d)
    if kind == "pluck":
        x = np.sin(2 * np.pi * freq * tt) + 0.5 * np.sin(4 * np.pi * freq * tt) * np.exp(-tt * 6) + 0.25 * np.sin(6 * np.pi * freq * tt) * np.exp(-tt * 10)
    elif kind == "bell":
        x = np.sin(2 * np.pi * freq * tt) + 0.4 * np.sin(2 * np.pi * freq * 2.76 * tt) * np.exp(-tt * 4)
    elif kind == "bass":
        x = np.sin(2 * np.pi * freq * tt) + 0.3 * np.sin(4 * np.pi * freq * tt)
    elif kind == "pad":
        x = sum(np.sin(2 * np.pi * freq * m * tt + m) / m for m in (1, 2, 3)) * np.minimum(1, tt / 0.4)
        return x * np.minimum(1, (d - tt) / 0.3)
    return x * env(len(tt), 0.004, r)


def hz(midi):
    return 440 * 2 ** ((midi - 69) / 12)


def song(name, bpm, chords, melody_scale, kind="pluck", bass=True, shaker=True, bars_per_chord=1, swing=0.0, pad=False):
    beat = 60 / bpm
    total = len(chords) * bars_per_chord * 4 * beat
    out = np.zeros(int(total * SR) + SR)
    def add(x, at, g=1.0):
        i = int(at * SR)
        out[i:i + len(x)] += x[: len(out) - i] * g
    step = 0
    for ci, ch in enumerate(chords):
        for b in range(bars_per_chord * 8):  # eighth notes
            at = (ci * bars_per_chord * 8 + b) * beat / 2 + (swing * beat / 2 if b % 2 else 0)
            arp = ch[[0, 1, 2, 1][b % 4]] + 12
            add(note(hz(arp), beat * 0.9, kind, 0.25), at, 0.32)
            if b % 2 == 0 and rng.random() < 0.55:
                m = melody_scale[(step * 3 + ci * 2) % len(melody_scale)] + 24
                add(note(hz(m), beat, "bell", 0.3), at, 0.16)
                step += 1
            if bass and b % 4 == 0:
                add(note(hz(ch[0] - 12), beat * 1.8, "bass", 0.6), at, 0.4)
            if shaker and b % 2 == 1:
                n = rng.standard_normal(int(0.05 * SR)) * env(int(0.05 * SR), 0.001, 0.015)
                add(n - lp(n, 4), at, 0.12)
        if pad:
            for nn in ch:
                add(note(hz(nn), bars_per_chord * 4 * beat, "pad"), ci * bars_per_chord * 4 * beat, 0.05)
    out = out[: int(total * SR)]
    write(os.path.join(ROOT, "music", name + ".wav"), out)


# chords as MIDI note lists
C, Am, F, G = [60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]
Dm, Em, E = [50, 53, 57], [52, 55, 59], [52, 56, 59]
song("cheerful", 108, [C, Am, F, G] * 2, [60, 62, 64, 67, 69, 72], "pluck", swing=0.12)
song("wonder", 92, [F, C, Dm, Am, F, C, G, G], [65, 67, 69, 72, 74, 77], "bell", pad=True, shaker=False)
song("busy", 126, [Am, F, C, G] * 2, [57, 60, 62, 64, 67, 69], "pluck")
song("tense", 96, [Am, Am, F, E] * 2, [57, 59, 60, 64, 65, 68], "pluck", pad=True)

S = os.path.join(ROOT, "sfx")
# pop: fast downward chirp
tt = t(0.12); write(os.path.join(S, "pop.wav"), np.sin(2 * np.pi * (900 - 5000 * tt) * tt) * env(len(tt), 0.001, 0.03))
# whoosh: band-limited noise swell
n = rng.standard_normal(int(0.45 * SR)); sh = np.sin(np.linspace(0, np.pi, len(n))) ** 2
write(os.path.join(S, "whoosh.wav"), (lp(n, 18) - lp(n, 80)) * sh)
# thud
tt = t(0.3); write(os.path.join(S, "thud.wav"), np.sin(2 * np.pi * (110 - 140 * tt) * tt) * env(len(tt), 0.002, 0.08) + 0.3 * lp(rng.standard_normal(len(tt)), 30) * env(len(tt), 0.001, 0.03))
# sparkle: rising bell arpeggio
x = np.zeros(int(0.7 * SR))
for i, m in enumerate([84, 88, 91, 96]):
    nn = note(hz(m), 0.4, "bell", 0.15); a = int(i * 0.06 * SR); x[a:a + len(nn)] += nn[: len(x) - a]
write(os.path.join(S, "sparkle.wav"), x)
# boom: rocket/explosion rumble
tt = t(3.0); n = lp(rng.standard_normal(len(tt)), 60)
write(os.path.join(S, "boom.wav"), (n * 3 + np.sin(2 * np.pi * 48 * tt) * 0.6) * np.minimum(1, tt / 0.05) * np.exp(-tt / 1.1))
# ding (correct answer / cash register)
tt = t(0.9); write(os.path.join(S, "ding.wav"), note(hz(88), 0.9, "bell", 0.35) + 0.6 * note(hz(95), 0.9, "bell", 0.3))
# train horn
tt = t(1.2); h = sum(np.sign(np.sin(2 * np.pi * f * tt)) for f in (311, 370, 415)) * np.minimum(1, tt / 0.05) * np.minimum(1, (1.2 - tt) / 0.15)
write(os.path.join(S, "horn.wav"), lp(h, 12))
# bicycle bell
tt = t(0.6); b = note(hz(93), 0.6, "bell", 0.12)
write(os.path.join(S, "bell.wav"), b + np.concatenate([np.zeros(int(0.12 * SR)), b[: len(b) - int(0.12 * SR)]]))
# cheer/crowd: noisy formant blobs
tt = t(1.6); n = rng.standard_normal(len(tt))
write(os.path.join(S, "cheer.wav"), (lp(n, 6) - lp(n, 40)) * np.minimum(1, tt / 0.1) * np.exp(-tt / 0.9) * (1 + 0.4 * np.sin(2 * np.pi * 7 * tt)))
# tick (clock)
tt = t(0.05); write(os.path.join(S, "tick.wav"), np.sin(2 * np.pi * 2400 * tt) * env(len(tt), 0.0005, 0.008))
print("music + sfx written to", ROOT)
