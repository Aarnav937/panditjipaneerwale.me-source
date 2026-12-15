"""
soundtrack.py - mixes the reel's audio: CC0 piano waltz + sound design synced to the timeline.

All sounds are CC0 from OpenGameArt (see assets/audio/CREDITS.md). Mixing is plain numpy at
48 kHz stereo; ffmpeg decodes the .ogg files.
"""
import os
import subprocess

import numpy as np

SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__))
AUD = os.path.join(HERE, "assets", "audio")


def load(name):
    path = os.path.join(AUD, name + ".ogg")
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).copy()


class Mix:
    def __init__(self, dur):
        self.buf = np.zeros((int(dur * SR) + SR, 2), np.float32)
        self.music = np.zeros_like(self.buf)
        self.duck = np.ones(len(self.buf), np.float32)
        self.cache = {}

    def duck_at(self, t, dur, depth=0.45, att=0.06, rel=0.35):
        """Lower the music around a sound so it cuts through."""
        n = len(self.duck)
        tt = np.arange(n) / SR
        g = np.ones(n, np.float32)
        a, b = t - att, t + dur
        up = (tt >= a) & (tt < t)
        g[up] = 1 - depth * (tt[up] - a) / att
        g[(tt >= t) & (tt < b)] = 1 - depth
        dn = (tt >= b) & (tt < b + rel)
        g[dn] = 1 - depth * (1 - (tt[dn] - b) / rel)
        self.duck = np.minimum(self.duck, g)

    def get(self, name):
        if name not in self.cache:
            self.cache[name] = load(name)
        return self.cache[name]

    def add(self, name, t, gain=1.0, pan=0.0, start=0.0, length=None, fade_in=0.0, fade_out=0.02, rate=1.0,
            music=False):
        s = self.get(name)
        a = int(start * SR)
        s = s[a:a + int(length * SR)] if length else s[a:]
        if rate != 1.0:  # simple resample (pitch + speed)
            idx = np.arange(0, len(s) - 1, rate)
            i0 = idx.astype(int)
            fr = (idx - i0)[:, None]
            s = s[i0] * (1 - fr) + s[np.minimum(i0 + 1, len(s) - 1)] * fr
        s = s.copy()
        n = len(s)
        if fade_in > 0:
            k = min(n, int(fade_in * SR))
            s[:k] *= np.linspace(0, 1, k)[:, None]
        if fade_out > 0:
            k = min(n, int(fade_out * SR))
            s[n - k:] *= np.linspace(1, 0, k)[:, None]
        s *= gain * np.array([min(1, 1 - pan), min(1, 1 + pan)], np.float32)
        i = int(t * SR)
        if i < 0:
            s = s[-i:]
            i = 0
        dst = self.music if music else self.buf
        e = min(len(dst), i + len(s))
        if e > i:
            dst[i:e] += s[:e - i]

    def write(self, path, dur):
        out = (self.buf + self.music * self.duck[:, None])[:int(dur * SR)]
        # gentle master: soft-clip + normalise to -1 dBFS peak
        out = np.tanh(out * 1.1) / np.tanh(1.1)
        pk = np.abs(out).max() + 1e-9
        out = out / pk * 0.89
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ac", "2", "-ar", str(SR), "-i", "-",
                        "-c:a", "pcm_s16le", path], input=out.astype(np.float32).tobytes(), check=True)


def build(path, T, dur):
    """T: dict of timeline marks from make_reel. Returns path of the wav."""
    m = Mix(dur)
    # ---- the code scene: real keyboard + clicks
    m.add("typing_human_01", T["code0"], 2.2, start=0.3, length=T["code1"] - T["code0"], fade_out=0.3)
    m.add("typing_human_02", T["cmd0"], 2.2, start=0.5, length=T["cmd1"] - T["cmd0"] + 0.1, fade_out=0.1)
    m.add("keypress_enter_candidate_01", T["enter"], 1.6, rate=0.85)
    for i, tt in enumerate(T["out_lines"]):
        m.add("pop_1", tt, 0.45, pan=-0.2 + 0.2 * i, rate=1.1 + 0.08 * i)
    m.add("meow", T["enter"] + 0.25, 1.1, pan=0.35)
    # ---- glitch -> CRT off
    g0, g1 = T["glitch0"], T["crt"]
    rng = np.random.default_rng(3)
    tt = g0
    while tt < g1:
        m.add(rng.choice(["kenney_glitch_01", "kenney_glitch_02"]), tt, 0.6, pan=rng.uniform(-0.5, 0.5),
              rate=rng.uniform(0.6, 1.3))
        tt += rng.uniform(0.04, 0.12)
    m.add("digital_zap_twotone", g0 + 0.15, 0.35, rate=0.8)
    m.add("kenney_close_02", T["crt"] + 0.1, 0.9, rate=0.7)
    m.add("kenney_lowfreq_explosion", T["crt"] + 0.12, 0.35, fade_out=0.8)
    # ---- music: piano waltz enters on the black, under the title
    mus = T["black"] - 0.3  # puts the shatter, landing and kitten hop on downbeats of the waltz
    m.add("snowfall_music", mus, 0.85, fade_in=1.2, length=dur - mus, fade_out=2.5, music=True)
    # ---- title
    m.add("magical_1", T["title"] + 0.5, 0.9)
    m.add("pleasing_bell", T["sheen"], 3.5)
    m.add("air_move_whoosh", T["dust"] + 0.2, 0.45, fade_in=0.2)
    m.add("magical_2", T["bloom"] + 0.2, 0.7)
    # ---- shatter + swarm
    m.add("muffled_distant_explosion", T["break"] - 0.05, 0.7, fade_out=1.5)
    m.duck_at(T["break"] - 0.05, 0.8, 0.3)
    m.add("air_move_whoosh", T["break"] + 0.05, 0.6)
    m.add("wind_whoosh_loop", T["break"] + 0.3, 0.3, fade_in=0.6, length=3.2, fade_out=1.2)
    m.add("air_move_whoosh", T["form1"] - 0.2, 0.35, pan=-0.3)
    m.add("kitten_mew", T["wink"] - 0.1, 1.7)
    m.duck_at(T["wink"] - 0.1, 1.0, 0.4)
    m.add("air_move_whoosh", T["form2"] - 0.2, 0.35, pan=0.3)
    for b in T["beats"]:
        m.add("heartbeat_slow", b - 0.06, 3.0, length=0.75, fade_out=0.15)
        m.duck_at(b - 0.06, 0.55, 0.5)
    m.add("air_move_whoosh", T["portrait"], 0.5)
    m.add("magical_1", T["land"] - 0.2, 0.8)
    m.add("pleasing_bell", T["melt"] + 0.3, 3.5)
    # ---- finale kitten
    m.add("kitten_mew", T["kit_jump"] - 0.05, 1.6, pan=0.15)
    m.duck_at(T["kit_jump"] - 0.05, 1.0, 0.4)
    for i in range(4):
        m.add("pop_3", T["kit_jump"] + 0.1 + i * 0.13, 0.5, pan=-0.3 + 0.2 * i, rate=1.0 + 0.1 * i)
    m.write(path, dur)
    return path
