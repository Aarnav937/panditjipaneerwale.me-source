"""
make_reel.py - "I had a dream" reel: 1080x1920, 30 fps, H.264, ~39 s.

  0.0 - 9.1   A code editor: dream.py is written line by line, then run in the terminal.
  10.5 - 11.0 The screen switches off like an old CRT -> pitch black.
  11.5 - 14.9 "I had a dream" writes itself on in gold script; sparks trail the pen.
  14.9 - 15.9 The words break into sparks that spiral into the centre...
  15.5 - 22.4 ...and seed a ring mandala: hero rose, then ring 1, ring 2, ring 3... each
              ring blooming in a sweep, rings turning in alternating directions.
  23.3 - 26.7 The mandala breaks into BIG hearts, stars and fish silhouettes (slow wind).
  26.7 - 33.0 They drift back on long curved paths and build the picture, big first.
  33.0 - 35.4 Light sweep across the mosaic, then it melts into the real photo.
  35.4 - 39.4 The photo, slow push-in, a few shapes floating up.

  python make_reel.py --photo her.jpg --out reel.mp4 --focus 540,760,230,330
  --focus X,Y,RX,RY   ellipse (original photo pixels) that gets the finest shapes: face/hands
  --shapes heart:0.4,star:0.3,fish:0.3   shape mix (heart / star / fish / leaf)
  --range 9,14        render only part of the timeline (quick previews)
  --final oil         end on the brush-stroke painting instead of the photo
"""
import argparse
import math
import os
import re
import subprocess
import sys

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import flowers  # noqa: E402
import shapes  # noqa: E402

W, H = 1080, 1920
GOLD = (233, 196, 106)  # RGB
FONT_DIR = os.path.join(HERE, "fonts")
SCRIPT_FONT = os.path.join(FONT_DIR, "GreatVibes-Regular.ttf")
SERIF_IT = os.path.join(FONT_DIR, "CormorantGaramond-Italic.ttf")
MONO = ["/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf", "C:/Windows/Fonts/consola.ttf",
        "/System/Library/Fonts/Menlo.ttc", "/System/Library/Fonts/Monaco.ttf"]
MONO_B = ["/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf", "C:/Windows/Fonts/consolab.ttf",
          "/System/Library/Fonts/Menlo.ttc"]
PROMPT = "aarnav@MacBook-Air reels % "


def font(paths, size):
    for p in ([paths] if isinstance(paths, str) else paths):
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def clamp01(x):
    return np.clip(x, 0.0, 1.0)


def smoothstep(a, b, x):
    t = clamp01((x - a) / (b - a))
    return t * t * (3 - 2 * t)


def ease_io(x):
    x = clamp01(x)
    return np.where(x < 0.5, 4 * x ** 3, 1 - (-2 * x + 2) ** 3 / 2)


def ease_out(x):
    return 1 - (1 - clamp01(x)) ** 3


# ================================================================== glow helpers
def add_glow(canvas, pts, inten, color, core=1.1, halo=5.0, gain=1.0):
    """Additive glowing points on a float32 BGR canvas."""
    if len(pts) == 0:
        return canvas
    acc = np.zeros((H, W), np.float32)
    x = np.round(pts[:, 0]).astype(int)
    y = np.round(pts[:, 1]).astype(int)
    ok = (x >= 0) & (y >= 0) & (x < W) & (y < H)
    np.add.at(acc, (y[ok], x[ok]), inten[ok])
    c = cv2.GaussianBlur(acc, (0, 0), core) * (2 * math.pi * core * core)
    small = cv2.resize(acc, (W // 4, H // 4), interpolation=cv2.INTER_AREA) * 16
    h = cv2.resize(cv2.GaussianBlur(small, (0, 0), halo / 4), (W, H)) * 9
    lum = np.clip(c * 0.9 + h * 0.5, 0, 4)[..., None] * gain
    canvas += lum * np.array(color, np.float32)
    return canvas


def bloom(img_f, strength):
    """Soft glow on a float BGR image."""
    if strength <= 0:
        return img_f
    small = cv2.resize(img_f, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    g = cv2.resize(cv2.GaussianBlur(small, (0, 0), 4), (W, H))
    return img_f + g * strength


# ================================================================== the code editor
CODE = '''# dream.py
from garden import Garden, Swarm
from shapes import heart, star, fish, leaf

garden = Garden(rings=6, colors="vibrant")
garden.bloom(from_center=True)

swarm = Swarm(garden, size=(40, 220),
              shapes=[heart, star, fish, leaf])
swarm.blow(wind="slow")
swarm.paint("her.jpg")

print("I had a dream")'''

KEYWORDS = {"from", "import", "def", "return", "for", "in", "if", "else", "True", "False", "None", "with", "as",
            "class", "while", "and", "or", "not", "print"}
TOK = re.compile(r'(#.*$)|("[^"]*"?)|(\b\d+\b)|([A-Za-z_]\w*)|(\s+)|(.)')
C_KW, C_STR, C_NUM, C_FN, C_CLS = (198, 120, 221), (152, 195, 121), (209, 154, 102), (97, 175, 239), (229, 192, 123)
C_COM, C_TXT, C_PUN, C_ARG = (110, 118, 135), (220, 223, 228), (171, 178, 191), (224, 108, 117)


def tokens(line):
    out = []
    for m in TOK.finditer(line):
        com, st, num, ident, ws, pun = m.groups()
        if com:
            out.append((com, C_COM))
        elif st:
            out.append((st, C_STR))
        elif num:
            out.append((num, C_NUM))
        elif ident:
            rest = line[m.end():]
            if ident in KEYWORDS:
                c = C_KW
            elif rest.startswith("("):
                c = C_FN
            elif rest.startswith("="):
                c = C_ARG if not rest.startswith("==") else C_TXT
            elif ident[0].isupper():
                c = C_CLS
            else:
                c = C_TXT
            out.append((ident, c))
        else:
            out.append((ws or pun, C_PUN))
    return out


def typing_times(text, t0, t1, seed=5):
    """Time each character appears: human rhythm, pauses at line ends, auto-indent is instant."""
    rng = np.random.default_rng(seed)
    gaps = rng.uniform(0.55, 1.45, len(text))
    for i, c in enumerate(text):
        if c == "\n":
            gaps[i] = 5.0
        elif c in " ,.(=":
            gaps[i] *= 1.6
        elif c == " " and i > 0 and text[i - 1] in "\n ":
            gaps[i] = 0.0  # indentation
    # leading spaces of a line appear together with the newline
    for i in range(1, len(text)):
        if text[i] == " " and (text[i - 1] == "\n" or (gaps[i - 1] == 0 and text[i - 1] == " ")):
            gaps[i] = 0.0
    return t0 + np.cumsum(gaps) / gaps.sum() * (t1 - t0)


class Editor:
    """A dark code editor: dream.py gets written, then run in the terminal pane below."""
    PW, PH = 1000, 1330
    LH = 47

    def __init__(self, code, cmd, out_lines):
        self.code, self.cmd, self.out_lines = code, cmd, out_lines
        self.f = font(MONO, 30)
        self.fb = font(MONO_B, 30)
        self.fs = font(MONO, 22)

    def panel(self, n_code, n_cmd, n_out, cursor_on, in_term):
        im = Image.new("RGBA", (self.PW, self.PH), (0, 0, 0, 0))
        d = ImageDraw.Draw(im)
        d.rounded_rectangle([0, 0, self.PW - 1, self.PH - 1], 24, fill=(30, 33, 39, 255))
        d.rounded_rectangle([0, 0, self.PW - 1, 60], 24, fill=(24, 26, 31, 255))
        d.rectangle([0, 40, self.PW - 1, 60], fill=(24, 26, 31, 255))
        for i, c in enumerate(((255, 95, 87), (254, 188, 46), (40, 200, 64))):
            d.ellipse([22 + i * 32, 20, 42 + i * 32, 40], fill=c)
        title = "dream.py - reels"
        d.text((self.PW / 2 - d.textlength(title, font=self.fs) / 2, 18), title, font=self.fs, fill=(150, 155, 165))
        # tab
        d.rectangle([0, 60, self.PW - 1, 112], fill=(24, 26, 31, 255))
        d.rectangle([0, 60, 230, 112], fill=(30, 33, 39, 255))
        d.rectangle([0, 60, 230, 63], fill=(97, 175, 239, 255))
        d.ellipse([22, 79, 36, 93], fill=(229, 192, 123))
        d.text((48, 73), "dream.py", font=self.fs, fill=(220, 223, 228))
        # code
        typed = self.code[:n_code]
        lines = typed.split("\n")
        y0, gx = 136, 86
        total_lines = self.code.count("\n") + 1
        for li in range(total_lines):
            d.text((gx - 18 - d.textlength(str(li + 1), font=self.fs), y0 + li * self.LH + 6), str(li + 1),
                   font=self.fs, fill=(200, 205, 215) if li == len(lines) - 1 and not in_term else (85, 92, 105))
        cx, cy = gx, y0
        for li, line in enumerate(lines):
            x = gx
            for tok, colr in tokens(line):
                d.text((x, y0 + li * self.LH), tok, font=self.f, fill=colr)
                x += d.textlength(tok, font=self.f)
            cx, cy = x, y0 + li * self.LH
        if not in_term and cursor_on:
            d.rectangle([cx + 1, cy + 2, cx + 4, cy + 38], fill=(97, 175, 239))
        # terminal pane
        ty = 830
        d.line([0, ty, self.PW, ty], fill=(55, 60, 70), width=2)
        d.text((26, ty + 14), "TERMINAL", font=self.fs, fill=(200, 205, 215))
        d.line([26, ty + 44, 136, ty + 44], fill=(97, 175, 239), width=2)
        y = ty + 66
        d.text((26, y), PROMPT, font=self.fb, fill=(120, 220, 140))
        x = 26 + d.textlength(PROMPT, font=self.fb)
        d.text((x, y), self.cmd[:n_cmd], font=self.f, fill=(235, 235, 235))
        x += d.textlength(self.cmd[:n_cmd], font=self.f)
        if in_term and n_out == 0 and cursor_on:
            d.rectangle([x + 2, y + 4, x + 19, y + 38], fill=(235, 235, 235))
        for l in self.out_lines[:n_out]:
            y += self.LH
            colr = GOLD if l.startswith(">") else (175, 180, 190)
            d.text((26, y), l, font=self.f, fill=colr)
        return cv2.cvtColor(np.array(im), cv2.COLOR_RGBA2BGRA), cy + 20, (y + 20 if in_term else None)


def place_panel(panel_bgra, zoom, focus_y=None, follow=0.0):
    """Panel centred in the frame (96% width) with a soft screen glow. float32 BGR.
    focus_y (panel px) pulls the camera toward the line being written."""
    bg = np.zeros((H, W, 3), np.float32)
    bg[:] = (10, 9, 9)
    ph, pw = panel_bgra.shape[:2]
    s = W * 0.96 / pw * zoom
    nw, nh = int(pw * s), int(ph * s)
    img = cv2.resize(panel_bgra, (nw, nh), interpolation=cv2.INTER_AREA).astype(np.float32)
    x0, y0 = max((W - nw) // 2, -8), int(H * 0.52 - nh / 2)
    if focus_y is not None and follow > 0:
        y0 = int(y0 * (1 - follow) + (H * 0.5 - focus_y * s) * follow)
    xs, ys, xe, ye = max(0, x0), max(0, y0), min(W, x0 + nw), min(H, y0 + nh)
    reg = img[ys - y0:ye - y0, xs - x0:xe - x0]
    a = reg[..., 3:4] / 255
    glow = np.zeros_like(bg)
    glow[ys:ye, xs:xe] = reg[..., :3] * a
    glow = cv2.GaussianBlur(cv2.resize(glow, (W // 4, H // 4)), (0, 0), 10)
    bg += cv2.resize(glow, (W, H)) * 0.45
    bg[ys:ye, xs:xe] = bg[ys:ye, xs:xe] * (1 - a) + reg[..., :3] * a
    return bg


def crt_off(frame_f, p, cy=H * 0.5):
    """Old-TV switch-off: squash to a bright line, then to a dot, then gone. p 0..1."""
    out = np.zeros_like(frame_f)
    out[:] = (6, 5, 5)
    if p < 0.5:
        q = float(ease_io(p / 0.5))
        sy, sx, boost = max(0.004, 1 - q), 1.0, 1 + 2.2 * q
    elif p < 0.85:
        q = float(ease_io((p - 0.5) / 0.35))
        sy, sx, boost = 0.004, max(0.01, 1 - q), 3.2
    else:
        sy, sx, boost = 0.004, 0.01, 3.2 * (1 - (p - 0.85) / 0.15)
    M = np.float32([[sx, 0, W / 2 * (1 - sx)], [0, sy, cy * (1 - sy)]])
    warped = cv2.warpAffine(frame_f, M, (W, H), flags=cv2.INTER_AREA)
    out = np.maximum(out, warped * boost)
    lw = W * 0.92 * sx
    if p >= 0.35:
        k = min(1.0, (p - 0.35) / 0.15) * (1 - max(0.0, (p - 0.85) / 0.15))
        line_ = np.zeros((H, W), np.float32)
        cv2.line(line_, (int(W / 2 - lw / 2), int(cy)), (int(W / 2 + lw / 2), int(cy)), 1.0, 3, cv2.LINE_AA)
        if p > 0.8:
            cv2.circle(line_, (W // 2, int(cy)), 5, 1.0, -1, cv2.LINE_AA)
        g = cv2.GaussianBlur(line_, (0, 0), 14) * 6 + line_
        out += g[..., None] * np.array([255, 245, 235], np.float32) * k
    return out


# ================================================================== "I had a dream"
class DreamText:
    def __init__(self, text, size=236, cy=H * 0.47, seed=8):
        rng = np.random.default_rng(seed)
        f = font([SCRIPT_FONT, SERIF_IT], size)
        im = Image.new("L", (W, H), 0)
        d = ImageDraw.Draw(im)
        bb = d.textbbox((0, 0), text, font=f)
        tw, th = bb[2] - bb[0], bb[3] - bb[1]
        if tw > W * 0.88:  # keep it on screen for long custom lines
            return self.__init__(text, int(size * W * 0.88 / tw), cy, seed)
        self.x0 = (W - tw) / 2 - bb[0]
        y0 = cy - th / 2 - bb[1]
        d.text((self.x0, y0), text, font=f, fill=255)
        self.mask = np.array(im).astype(np.float32) / 255
        ys, xs = np.nonzero(self.mask > 0.5)
        self.bx0, self.bx1 = xs.min(), xs.max()
        self.by0, self.by1 = ys.min(), ys.max()
        # gold gradient, lighter at the top of the letters
        gy = np.clip((np.arange(H) - self.by0) / max(1, self.by1 - self.by0), 0, 1)[:, None, None]
        top = np.array([170, 230, 252], np.float32)
        bot = np.array([70, 160, 228], np.float32)
        self.colour = top * (1 - gy) + bot * gy
        glow = cv2.GaussianBlur(self.mask, (0, 0), 9)
        self.glow = glow[..., None] * np.array([60, 140, 230], np.float32)
        # pen-tip path: mean y of the ink in each column
        colsum = self.mask.sum(0) + 1e-6
        self.col_y = (self.mask * np.arange(H)[:, None]).sum(0) / colsum
        self.col_has = self.mask.sum(0) > 0.5
        # sparks that trail the pen
        k = rng.choice(len(xs), min(1100, len(xs)), replace=False)
        self.sp = np.stack([xs[k], ys[k]], 1).astype(np.float32)
        self.sp_v = np.stack([rng.uniform(-14, 14, len(k)), rng.uniform(-60, -20, len(k))], 1).astype(np.float32)
        self.sp_life = rng.uniform(0.5, 1.1, len(k)).astype(np.float32)
        # particles for the dissolve into the centre
        k2 = rng.choice(len(xs), min(2600, len(xs)), replace=False)
        self.dp = np.stack([xs[k2], ys[k2]], 1).astype(np.float32)
        self.d_delay = ((self.dp[:, 0] - self.bx0) / (self.bx1 - self.bx0)) * 0.18 + rng.uniform(0, 0.15, len(k2))
        self.d_spin = rng.uniform(1.6, 2.8, len(k2))
        self.d_int = rng.uniform(0.25, 0.6, len(k2)).astype(np.float32)

    def front(self, t, dur):
        p = clamp01(t / dur)
        p = 0.5 - 0.5 * math.cos(math.pi * p) if p < 1 else 1.0
        p = 0.25 * p + 0.75 * (p ** 1.0)
        return self.bx0 - 40 + (self.bx1 - self.bx0 + 80) * p

    def write(self, t, dur=1.9, sweep_t=None):
        """t seconds since the write-on started. float32 BGR on black."""
        out = np.zeros((H, W, 3), np.float32)
        fx = self.front(t, dur)
        xs = np.arange(W, dtype=np.float32)
        rev = 1 - smoothstep(fx - 26, fx + 26, xs)
        m = self.mask * rev[None, :]
        breathe = 1 + 0.06 * math.sin(t * 2.4)
        out += self.glow * rev[None, :, None] * 0.75 * breathe
        col = self.colour
        if sweep_t is not None:  # one light sweep across the letters
            sx = self.bx0 - 200 + (self.bx1 - self.bx0 + 400) * clamp01(sweep_t / 0.9)
            band = np.exp(-((xs - sx) / 70.0) ** 2)[None, :, None]
            col = col * (1 + 0.55 * band)
        out = out * (1 - m[..., None]) + col * m[..., None]
        # sparks: each appears when the pen passes it
        born = (self.sp[:, 0] - (self.bx0 - 40)) / (self.bx1 - self.bx0 + 80) * dur
        age = t - born
        live = (age > 0) & (age < self.sp_life)
        if live.any():
            a = age[live]
            pos = self.sp[live] + self.sp_v[live] * a[:, None]
            inten = np.exp(-a / (self.sp_life[live] * 0.45)) * 0.9
            add_glow(out, pos, inten, (150, 225, 255), core=0.9, halo=6, gain=1.0)
        # the pen tip itself
        if t < dur + 0.1:
            cx = int(np.clip(fx, 0, W - 1))
            if self.col_has[cx]:
                add_glow(out, np.array([[fx, self.col_y[cx]]]), np.array([1.6]), (190, 240, 255), core=2.5, halo=16,
                         gain=1.0)
        return out

    def dissolve(self, t, center, dur=0.75):
        """Words break into sparks that spiral into `center`. t seconds since it started."""
        out = np.zeros((H, W, 3), np.float32)
        fade = 1 - smoothstep(0.08, 0.5, t)
        if fade > 0:
            out += self.glow * 0.75 * fade
            out = out * (1 - self.mask[..., None] * fade) + self.colour * self.mask[..., None] * fade
        p = ease_io((t - self.d_delay) / dur)
        v = self.dp - center
        ang = self.d_spin * p
        ca, sa = np.cos(ang), np.sin(ang)
        rv = np.stack([v[:, 0] * ca - v[:, 1] * sa, v[:, 0] * sa + v[:, 1] * ca], 1)
        pos = center + rv * (1 - p)[:, None]
        alive = smoothstep(0.02, 0.35, t) * (1 - smoothstep(0.55, 1.0, p))
        add_glow(out, pos, self.d_int * alive, (140, 215, 255), core=1.0, halo=6, gain=0.9)
        # the sparks gather into a warm point of light where the first bud appears
        g = smoothstep(0.35, 0.95, t) * (1 - smoothstep(1.0, 1.5, t))
        if g > 0:
            add_glow(out, np.array([center]), np.array([0.9 * g]), (120, 200, 255), core=10, halo=60, gain=1.0)
        return out


# ================================================================== the particles
def saturate(col_bgr, k):
    """(N,3) float BGR -> more saturated."""
    g = col_bgr.mean(1, keepdims=True)
    return np.clip(g + (col_bgr - g) * k, 0, 255)


class Swarm:
    """Flower mandala -> big hearts / stars / fish / leaves -> slow wind -> the picture.

    Every particle is a big shaded shape (30-220 px). The mandala breaks into them along a
    slow diagonal wind front; they drift, turn and tumble in a loose cloud, then fly back
    on long curved paths and build the picture coarse -> fine (biggest shapes land first)."""

    def __init__(self, flower_full, picture, focus, shapes_mix, seed=11):
        rng = np.random.default_rng(seed)
        T = shapes.big_mosaic(picture, focus=focus, mix=shapes_mix)
        n = len(T["size"])
        self.n = n
        self.kind = T["kind"].astype(np.int64)
        self.flip = T["flip"].astype(np.float32)
        self.t_pos = T["pos"].astype(np.float32)
        self.t_size = T["size"].astype(np.float32)
        self.t_rot = T["rot"].astype(np.float32)
        self.t_col = np.clip(saturate(T["col"].astype(np.float32), 1.35) * 1.06, 0, 255)
        self.level = T["level"]
        # sources: where each shape pops out of the flower screen
        sx, sy = rng.uniform(0, W, n), rng.uniform(0, H, n)
        self.s_pos = np.stack([sx, sy], 1).astype(np.float32)
        fb = cv2.GaussianBlur(flower_full.astype(np.float32), (0, 0), 6)
        self.s_col = saturate(fb[sy.astype(int), sx.astype(int)], 1.2)
        self.f_size = (self.t_size * rng.uniform(0.75, 1.0, n)).astype(np.float32)
        self.delay_field = self._delay_field(rng)
        D = self.delay_field[sy.astype(int), sx.astype(int)]
        self.d_delay = (D + rng.uniform(0, 0.45, n)).astype(np.float32)
        ang = rng.normal(-1.05, 0.85, n)
        spd = rng.uniform(90, 380, n)
        self.vel = np.stack([np.cos(ang) * spd, np.sin(ang) * spd], 1).astype(np.float32)
        self.phase = rng.uniform(0, 2 * np.pi, n).astype(np.float32)
        self.rot0 = rng.uniform(-25, 25, n).astype(np.float32)
        self.spin = (rng.choice([-1, 1], n) * rng.uniform(12, 60, n)).astype(np.float32)
        lv = self.level.astype(np.float32)
        self.a_delay = (lv * 0.6 + rng.uniform(0, 0.7, n)).astype(np.float32)
        self.a_dur = 3.2
        self.curl = (rng.uniform(-1, 1, n) * 360).astype(np.float32)
        self.renderer = shapes.BigRenderer(W, H)
        self.span = float(self.a_delay.max() + self.a_dur)

    def _delay_field(self, rng, span=2.0):
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        base = 0.62 * yy / H + 0.38 * xx / W
        noise = cv2.resize(rng.normal(0, 1, (12, 8)).astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC)
        f = base + 0.06 * noise
        f = (f - f.min()) / (f.max() - f.min())
        return (f * span).astype(np.float32)

    def screen_alpha(self, t):
        return 1 - smoothstep(self.delay_field + 0.25, self.delay_field + 0.85, t)

    def flight(self, t):
        tau = np.maximum(0.0, t - self.d_delay)[:, None]
        tau0 = 2.0
        f = tau0 * (1 - np.exp(-tau / tau0))
        wob = np.stack([np.sin(self.phase + t * 0.9), np.cos(self.phase * 1.3 + t * 0.75)], 1) * 40 * np.minimum(1, tau)
        pos = self.s_pos + self.vel * f + wob + np.array([12.0, -18.0], np.float32) * tau
        ang = 0.1 * tau[:, 0]
        c = np.array([W / 2, H / 2], np.float32)
        v = pos - c
        ca, sa = np.cos(ang), np.sin(ang)
        pos = c + np.stack([v[:, 0] * ca - v[:, 1] * sa, v[:, 0] * sa + v[:, 1] * ca], 1)
        p = clamp01(tau[:, 0] / 0.55)  # pop out of the screen
        pop = 1 + 3.0 * (p - 1) ** 3 + 2.0 * (p - 1) ** 2
        size = self.f_size * np.clip(pop, 0, None)
        rot = self.rot0 + self.spin * tau[:, 0]
        tw = 1 + 0.12 * np.sin(self.phase * 3 + t * 3.0)
        col = self.s_col * tw[:, None]
        return pos, size, rot, col, tau[:, 0] > 0

    def state(self, t_dis, t_asm=None, melt=0.0):
        pos, size, rot, col, live = self.flight(t_dis)
        e = np.zeros(self.n, np.float32)
        if t_asm is not None:
            e = ease_io((t_asm - self.a_delay) / self.a_dur).astype(np.float32)
            d = self.t_pos - pos
            nrm = np.linalg.norm(d, axis=1, keepdims=True) + 1e-6
            perp = np.stack([-d[:, 1], d[:, 0]], 1) / nrm
            pos = pos + d * e[:, None] + perp * (self.curl * np.sin(np.pi * e))[:, None]
            size = size * (1 - e) + self.t_size * e
            dr = (self.t_rot - rot + 180) % 360 - 180
            rot = rot + dr * e
            ec = (e ** 0.8)[:, None]
            col = col * (1 - ec) + self.t_col * ec
            live = live | (e > 0)
        if melt > 0:
            size = size * (1 - 0.5 * melt)
        return pos, size, rot, col, live, e

    def render(self, pos, size, rot, col, live):
        idx = np.nonzero(live)[0]
        img, mask = self.renderer.render(pos[idx], size[idx], rot[idx], self.kind[idx], col[idx], self.flip[idx])
        return img.astype(np.float32), mask.astype(np.float32)[..., None] / 255


# ================================================================== picture
def load_picture(path, crop_x=0.5):
    img = cv2.imread(path, cv2.IMREAD_COLOR)
    if img is None:
        raise SystemExit(f"Can't read image: {path}")
    h, w = img.shape[:2]
    if w / h > W / H:  # wider than 9:16 -> crop the sides
        cw = int(round(h * W / H))
        x0 = int(np.clip(crop_x * w - cw / 2, 0, w - cw))
        crop, sc, ox, oy = img[:, x0:x0 + cw], H / h, x0, 0
    else:
        ch = int(round(w * H / W))
        y0 = int(np.clip(0.5 * h - ch / 2, 0, h - ch))
        crop, sc, ox, oy = img[y0:y0 + ch], W / w, 0, y0
    pic = cv2.resize(crop, (W, H), interpolation=cv2.INTER_CUBIC if sc > 1 else cv2.INTER_AREA)
    if sc > 1:  # recover a little crispness after upscaling
        pic = cv2.addWeighted(pic, 1.5, cv2.GaussianBlur(pic, (0, 0), 1.6), -0.5, 0)
    return pic, (sc, ox, oy)


def grade(pic):
    """Warm, slightly richer evening grade for the final reveal."""
    f = pic.astype(np.float32) / 255
    f = np.clip((f - 0.5) * 1.06 + 0.5, 0, 1)
    hsv = cv2.cvtColor(f, cv2.COLOR_BGR2HSV)
    hsv[..., 1] = np.clip(hsv[..., 1] * 1.14, 0, 1)
    f = cv2.cvtColor(hsv, cv2.COLOR_HSV2BGR)
    f[..., 2] *= 1.03
    f[..., 0] *= 0.97
    return np.clip(f * 255, 0, 255).astype(np.uint8)


def zoom_frame(img_f, z, cx=W / 2, cy=H / 2, rot=0.0):
    if abs(z - 1) < 1e-4 and abs(rot) < 1e-4:
        return img_f
    M = cv2.getRotationMatrix2D((cx, cy), rot, z)
    return cv2.warpAffine(img_f, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)


def caption(frame_u8, text, y=210, size=70, alpha=1.0):
    if alpha <= 0 or not text:
        return frame_u8
    im = Image.fromarray(cv2.cvtColor(frame_u8, cv2.COLOR_BGR2RGB)).convert("RGBA")
    layer = Image.new("RGBA", im.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    f = font([SERIF_IT, "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"], size)
    tw = d.textlength(text, font=f)
    a = int(255 * alpha)
    d.text(((W - tw) / 2 + 3, y + 3), text, font=f, fill=(0, 0, 0, int(a * 0.8)))
    d.text(((W - tw) / 2, y), text, font=f, fill=GOLD + (a,))
    im = Image.alpha_composite(im, layer).convert("RGB")
    return cv2.cvtColor(np.array(im), cv2.COLOR_RGB2BGR)


# ================================================================== phone look
class PhoneLook:
    def __init__(self, shake=0.6, grain=2.0):
        yy, xx = np.mgrid[0:H, 0:W]
        r2 = ((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2
        self.vig = (1 - 0.26 * np.clip(r2 / 2, 0, 1) ** 1.2)[..., None].astype(np.float32)
        self.rng = np.random.default_rng(1)
        self.shake, self.grain = shake, grain

    def __call__(self, frame_f, t):
        k = self.shake
        ang = k * (0.6 * math.sin(t * 1.3) + 0.3 * math.sin(t * 3.1))
        M = cv2.getRotationMatrix2D((W / 2, H / 2), ang, 1.03)
        M[:, 2] += (k * (8 * math.sin(t * 0.9) + 3 * math.sin(t * 4.7)), k * 6 * math.cos(t * 1.1))
        f = cv2.warpAffine(frame_f, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
        f *= self.vig
        if self.grain > 0:
            f += self.rng.normal(0, self.grain, (H // 2, W // 2, 1)).astype(np.float32).repeat(2, 0).repeat(2, 1)
        f[..., 2] *= 1.03
        return np.clip(f, 0, 255).astype(np.uint8)


# ================================================================== main
def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--photo", required=True)
    ap.add_argument("--out", default="reel.mp4")
    ap.add_argument("--command", default="python3 dream.py", help="what gets run in the terminal pane")
    ap.add_argument("--dream", default="I had a dream", help="the line written on the black screen")
    ap.add_argument("--payoff", default="", help="optional caption over the final picture")
    ap.add_argument("--focus", help="X,Y,RX,RY ellipse in original photo pixels: gets the finest shapes")
    ap.add_argument("--crop-x", type=float, default=0.5, help="horizontal centre of the 9:16 crop (0..1)")
    ap.add_argument("--shapes", default="heart:0.4,star:0.3,fish:0.3",
                    help="mix of heart / star / fish / leaf, e.g. heart:0.4,star:0.3,fish:0.3")
    ap.add_argument("--final", choices=["photo", "oil"], default="photo")
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--crf", type=int, default=18)
    ap.add_argument("--audio")
    ap.add_argument("--range", help="A,B seconds: render only this part (previews)")
    ap.add_argument("--stills", help="comma list of seconds: save PNGs instead of a video")
    a = ap.parse_args()
    fps = a.fps
    mix = {"heart": 0.0, "star": 0.0, "leaf": 0.0, "fish": 0.0}
    for part in a.shapes.split(","):
        k, v = part.split(":")
        mix[k.strip()] = float(v)
    shapes_mix = (mix["heart"], mix["star"], mix["leaf"], mix["fish"])

    print("planting the flower rings...")
    garden = flowers.Garden(W, H)
    pic, (sc, ox, oy) = load_picture(a.photo, a.crop_x)
    if a.final == "oil":
        import painter
        print("painting...")
        final = list(painter.paint(pic, radii=(26, 14, 7, 4, 2), strokes_per_frame=10 ** 9))[-1]
    else:
        final = grade(pic)
    if a.focus:
        fx, fy, frx, fry = [float(v) for v in a.focus.split(",")]
        focus = ((fx - ox) * sc, (fy - oy) * sc, frx * sc, fry * sc)
    else:
        focus = (W / 2, H * 0.45, W * 0.3, H * 0.22)
    final_f = final.astype(np.float32)
    under = cv2.GaussianBlur(final_f, (0, 0), 9)
    n_shapes = len(shapes.big_mosaic(final, focus=focus, mix=shapes_mix)["size"])

    # ---- timeline (seconds)
    T_CODE0, T_CODE1 = 0.5, 7.6           # dream.py gets written
    T_CMD0, T_CMD1 = 8.0, 8.8             # python3 dream.py
    T_ENTER = T_CMD1 + 0.25
    T_CRT = T_ENTER + 1.45
    T_BLACK = T_CRT + 0.45
    T_TXT = T_BLACK + 0.55
    TXT_DUR = 2.3
    T_SWEEP = T_TXT + TXT_DUR + 0.35
    T_TXT_OUT = T_TXT + 3.4
    T_BLOOM = T_TXT_OUT + 0.55
    T_HOLD = T_BLOOM + garden.duration
    T_DIS = T_HOLD + 0.9
    T_ASM = T_DIS + 3.4
    swarm_span = 4 * 0.6 + 0.7 + 3.2
    T_LAND = T_ASM + swarm_span
    T_MELT = T_LAND + 0.8
    T_FINAL = T_MELT + 1.6
    T_END = T_FINAL + 4.0

    code_t = typing_times(CODE, T_CODE0, T_CODE1)
    cmd_t = typing_times(a.command, T_CMD0, T_CMD1, seed=9)
    outs = [f"blooming {garden.nrings} rings of flowers...",
            f"{n_shapes:,} hearts, stars & fish ready",
            "> painting her..."]
    editor = Editor(CODE, a.command, outs)
    dream = DreamText(a.dream)
    center = np.array([W / 2, H / 2], np.float32)
    swarm = None
    flower_full = None
    line_y = [136 + i * Editor.LH + 20 for i in range(CODE.count("\n") + 1)]

    def garden_zoom(tb):
        return 1.0 + 0.04 * float(ease_io(tb / max(1e-3, garden.duration)))

    def editor_frame(t, final_state=False):
        n_code = int((code_t <= t).sum())
        n_cmd = int((cmd_t <= t).sum())
        n_out = int(np.clip((t - T_ENTER) / 0.32 + 1, 0, len(outs))) if t > T_ENTER else 0
        in_term = t >= T_CODE1 + 0.15
        blink = int(t * 2.2) % 2 == 0 or (0 < n_code < len(CODE) and not in_term)
        panel, cur_y, term_y = editor.panel(n_code, n_cmd, n_out, blink, in_term)
        # the camera follows the line being written, then eases down to the terminal
        typed_line = CODE[:max(1, n_code)].count("\n")
        fy = line_y[typed_line]
        if in_term:
            k = float(smoothstep(T_CODE1 + 0.15, T_CMD0, t))
            fy = fy * (1 - k) + (term_y or 900) * k
        zoom = 1.0 + 0.035 * float(smoothstep(T_CODE0, T_CODE0 + 1.2, t))
        return place_panel(panel, zoom, fy, follow=0.75)

    def frame_at(t):
        nonlocal swarm, flower_full
        payoff_a = 0.0
        if t < T_CRT:
            fr = editor_frame(t)
        elif t < T_BLACK:
            fr = crt_off(editor_frame(T_CRT - 1e-3), (t - T_CRT) / (T_BLACK - T_CRT))
        elif t < T_TXT:
            fr = np.zeros((H, W, 3), np.float32)
            fr[:] = (6, 5, 5)
        elif t < T_TXT_OUT:
            lt = t - T_TXT
            sw = t - T_SWEEP if t >= T_SWEEP else None
            fr = dream.write(lt, TXT_DUR, sw)
            fr = zoom_frame(fr, 1.0 + 0.03 * (t - T_TXT) / (T_TXT_OUT - T_TXT))
            fr += 6
        elif t < T_DIS:
            tb = t - T_BLOOM
            if tb > 0:
                amb = 1.0 - smoothstep(T_HOLD, T_DIS, t)
                fr = garden.frame(tb, ambient=amb).astype(np.float32)
                lg = 0.3 * smoothstep(0.0, 0.4, tb) * (1 - smoothstep(0.6, 2.6, tb))
                if lg > 0:
                    add_glow(fr, center[None], np.array([lg]), (110, 190, 255), core=90, halo=200, gain=1.0)
                fr = zoom_frame(fr, garden_zoom(tb))
            else:
                fr = np.zeros((H, W, 3), np.float32)
                fr[:] = (9, 8, 10)
            if t < T_TXT_OUT + 1.6:
                fr = fr + zoom_frame(dream.dissolve(t - T_TXT_OUT, center), 1.03)
        else:
            if swarm is None:
                print("breaking the mandala into hearts, stars & fish...")
                flower_full = zoom_frame(garden.base(garden.duration + 1), garden_zoom(garden.duration))
                swarm = Swarm(flower_full, final, focus, shapes_mix)
                print(f"  {swarm.n:,} shapes")
            td = t - T_DIS
            ta = t - T_ASM if t >= T_ASM else None
            melt = float(smoothstep(T_MELT, T_FINAL, t))
            if t < T_FINAL:
                pos, size, rot, col, live, e = swarm.state(td, ta, melt)
                rgb, al = swarm.render(pos, size, rot, col, live)
                landed = float(e.mean()) if ta is not None else 0.0
                if t > T_LAND - 0.3:  # one light sweep across the finished mosaic
                    q = (t - (T_LAND - 0.3)) / 1.1
                    xs = np.arange(W, dtype=np.float32)[None, :]
                    ys = np.arange(H, dtype=np.float32)[:, None]
                    sx = -500 + (W + H * 0.5 + 1000) * q
                    band = np.exp(-(((xs + ys * 0.5) - sx) / 130.0) ** 2)[..., None]
                    rgb = np.clip(rgb * (1 + 0.5 * band), 0, 255)
                fr = np.zeros((H, W, 3), np.float32)
                fr[:] = (8, 7, 8)
                if td < 3.2:  # the real mandala, peeling away along the wind front
                    sa = swarm.screen_alpha(td)[..., None]
                    fr = fr * (1 - sa) + flower_full * sa
                ua = 0.5 * smoothstep(0.5, 1.0, landed) * (1 - melt)
                fr = fr * (1 - ua) + under * ua
                fr = fr * (1 - melt) + final_f * melt
                k = 1 - melt
                fr = fr * (1 - al * k) + rgb * al * k
                gs = 0.3 * (1 - landed) ** 1.5
                if gs > 0.01:
                    small = cv2.resize(rgb * al, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
                    fr += cv2.resize(cv2.GaussianBlur(small, (0, 0), 5), (W, H)) * gs
            else:
                lt = t - T_FINAL
                fr = zoom_frame(final_f, 1.0 + 0.06 * float(ease_io(lt / (T_END - T_FINAL))), cy=H * 0.42)
                fr = floaters(fr, lt)
                payoff_a = float(smoothstep(0.4, 1.2, lt))
        return fr, (a.payoff, payoff_a)

    rng_f = np.random.default_rng(99)
    NF = 16
    FL = dict(x=rng_f.uniform(80, W - 80, NF), y0=rng_f.uniform(H * 0.75, H * 1.15, NF),
              sp=rng_f.uniform(45, 110, NF), s=rng_f.uniform(40, 80, NF),
              k=rng_f.choice([shapes.HEART, shapes.STAR, shapes.FISH], NF, p=[0.5, 0.3, 0.2]),
              ph=rng_f.uniform(0, 6.28, NF), st=rng_f.uniform(0, 2.0, NF), fl=rng_f.choice([-1.0, 1.0], NF))
    FLC = np.array([[150, 60, 255], [40, 200, 255], [200, 90, 255], [90, 160, 255]], np.float32)
    big = shapes.BigRenderer(W, H)

    def floaters(fr, lt):
        """A few hearts, stars and fish drifting up over the final picture."""
        age = lt - FL["st"]
        on = age > 0
        if not on.any():
            return fr
        x = FL["x"] + 30 * np.sin(FL["ph"] + lt * 1.1)
        y = FL["y0"] - FL["sp"] * np.maximum(age, 0)
        pos = np.stack([x, y], 1)[on]
        img, m = big.render(pos, FL["s"][on], 12 * np.sin(FL["ph"][on] + lt), FL["k"][on],
                            FLC[np.arange(NF)[on] % 4], FL["fl"][on])
        al = m.astype(np.float32)[..., None] / 255 * 0.9 * smoothstep(0.0, 0.8, lt)
        return fr * (1 - al) + img.astype(np.float32) * al

    look = PhoneLook()
    t0, t1 = 0.0, T_END
    if a.range:
        t0, t1 = [float(v) for v in a.range.split(",")]
    print(f"timeline: black {T_CRT:.1f}  text {T_TXT:.1f}  bloom {T_BLOOM:.1f}  shapes {T_DIS:.1f}"
          f"  assemble {T_ASM:.1f}  melt {T_MELT:.1f}  end {T_END:.1f}")

    if a.stills:
        d = os.path.splitext(a.out)[0] + "_stills"
        os.makedirs(d, exist_ok=True)
        for t in sorted(float(v) for v in a.stills.split(",")):
            fr, cap = frame_at(t)
            u8 = caption(look(fr, t), cap[0], alpha=cap[1])
            cv2.imwrite(os.path.join(d, f"t{t:05.2f}.png"), u8)
        print("stills in", d)
        return

    ffcmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "bgr24",
             "-s", f"{W}x{H}", "-r", str(fps), "-i", "-"]
    if a.audio:
        ffcmd += ["-i", a.audio, "-shortest", "-c:a", "aac", "-b:a", "192k"]
    ffcmd += ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", str(a.crf), "-preset", "slow",
              "-profile:v", "high", "-movflags", "+faststart", a.out]
    ff = subprocess.Popen(ffcmd, stdin=subprocess.PIPE)
    for i in range(int(round(t0 * fps)), int(round(t1 * fps))):
        t = i / fps
        fr, cap = frame_at(t)
        u8 = caption(look(fr, t), cap[0], alpha=cap[1])
        ff.stdin.write(u8.tobytes())
        if i % 30 == 0:
            print(f"  {t:5.1f}s / {t1:.1f}s", flush=True)
    ff.stdin.close()
    ff.wait()
    print("saved", a.out)


if __name__ == "__main__":
    main()
