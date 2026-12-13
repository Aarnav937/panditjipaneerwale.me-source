"""Original warm Indian-flavoured music bed for the dairy ads (synthesised, no samples).

Usage: .venv/bin/python scripts/gen_ad_music.py  -> public/music/masala.wav (48 s, 44.1 kHz)
Tanpura-style drone + santoor-like plucks in raga Bhupali (D: S R G P D) + soft dholak
keherwa pattern. Everything is generated here, so there is nothing to license.
"""
import os
import wave

import numpy as np

SR = 44100
BPM = 92
BEAT = 60 / BPM
DUR = 48.0
rng = np.random.default_rng(11)
N = int(DUR * SR)
out = np.zeros((N, 2))
t_all = np.arange(N) / SR


def hz(m):
    return 440 * 2 ** ((m - 69) / 12)


def add(x, at, pan=0.0, g=1.0):
    i = int(at * SR)
    if i >= N:
        return
    x = x[: N - i] * g
    out[i:i + len(x), 0] += x * (1 - pan) * 0.5 ** 0.5 * 1.2
    out[i:i + len(x), 1] += x * (1 + pan) * 0.5 ** 0.5 * 1.2


# --- tanpura drone: Pa Sa Sa Sa (A2, D3, D3, D2) plucked every 2 beats with jawari buzz ---
def tanpura(f, d=4.0):
    t = np.arange(int(d * SR)) / SR
    x = sum((np.sin(2 * np.pi * f * k * t + rng.uniform(0, 6)) / k ** 0.9) * (1 + 0.3 * np.sin(2 * np.pi * (0.3 + 0.1 * k) * t)) for k in range(1, 12))
    return x * np.minimum(1, t / 0.05) * np.exp(-t / 2.2)


seq = [hz(57), hz(62), hz(62), hz(50)]
t = 0.0
i = 0
while t < DUR:
    add(tanpura(seq[i % 4]), t, pan=-0.3 + 0.2 * (i % 2), g=0.05)
    t += BEAT * 1.0
    i += 1


# --- santoor-like plucks (two hammered strings slightly detuned, quick decay) ---
def santoor(f, d=1.4):
    t = np.arange(int(d * SR)) / SR
    x = np.zeros_like(t)
    for det in (0.0, 1.8):
        ff = f + det
        x += np.sin(2 * np.pi * ff * t) + 0.45 * np.sin(2 * np.pi * 2.01 * ff * t) * np.exp(-t * 7) + 0.2 * np.sin(2 * np.pi * 3.03 * ff * t) * np.exp(-t * 12)
    return x * np.minimum(1, t / 0.002) * np.exp(-t / 0.42)


# Bhupali in D: D E F# A B (midi 62 64 66 69 71), plus upper octave
S = {"S": 62, "R": 64, "G": 66, "P": 69, "D": 71, "S'": 74, "R'": 76, "G'": 78, "D,": 59, "P,": 57}
phrases = [
    "S R G - G R G P - G R S - - - -",
    "G P D - D P G R - G P G R S - -",
    "P D S' - S' D P - G P D P G R S -",
    "G G P D P G R S - R G R S D, S -",
]
t = BEAT * 4  # enter after one bar of drone
pi = 0
while t < DUR - 4:
    for tok in phrases[pi % len(phrases)].split():
        if tok != "-":
            f = hz(S[tok] + 12)
            add(santoor(f), t, pan=0.25 * np.sin(t), g=0.11)
            # soft tremolo double-strike on long notes
            add(santoor(f) * 0.35, t + BEAT / 4, pan=0.2, g=0.11)
        t += BEAT / 2
    pi += 1


# --- dholak keherwa: dha ge na ti | na ka dhi na (eighths) ---
def dha(d=0.5):
    t = np.arange(int(d * SR)) / SR
    f = 95 * np.exp(-t * 9) + 62
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.18)


def tak(d=0.12, bright=1.0):
    t = np.arange(int(d * SR)) / SR
    n = rng.standard_normal(len(t))
    n = np.convolve(n, [1, -0.9], mode="same")
    tone = np.sin(2 * np.pi * (520 + 300 * bright) * t)
    return (0.6 * n + tone) * np.exp(-t / 0.03)


pat = ["dha", "ge", "na", "ti", "na", "ka", "dhi", "na"]
t = BEAT * 8
while t < DUR - 2:
    for p in pat:
        if p in ("dha", "dhi"):
            add(dha(), t, g=0.32)
            add(tak(bright=0.6), t, pan=0.3, g=0.08)
        elif p == "ge":
            add(dha() * 0.6, t, g=0.22)
        elif p in ("na", "ti"):
            add(tak(bright=1.0), t, pan=0.35, g=0.12)
        else:
            add(tak(bright=0.3), t, pan=-0.2, g=0.07)
        t += BEAT / 2

# fade in/out, gentle limiting
fade = np.minimum(1, t_all / 1.5) * np.minimum(1, (DUR - t_all) / 3.0)
out *= fade[:, None]
out = np.tanh(out * 1.6) / np.tanh(1.6)
out = out / np.abs(out).max() * 0.85

path = os.path.join(os.path.dirname(__file__), "..", "public", "music", "masala.wav")
with wave.open(path, "wb") as f:
    f.setnchannels(2)
    f.setsampwidth(2)
    f.setframerate(SR)
    f.writeframes((out * 32767).astype(np.int16).tobytes())
print(path, DUR)
