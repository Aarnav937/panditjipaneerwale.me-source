"""
make_reel.py (v3) - "I had a dream": 1080x1920, 30 fps, H.264 + AAC, ~52 s, with soundtrack.

   0.0 -  9.6  A code editor: dream.py is typed line by line (real keyboard sound); a kitten
               sits on the window. `python3 dream.py` -> the kitten hops, an ASCII cat prints.
  10.7 - 11.9  The screen glitches (RGB split, slice tears, block noise) -> old-TV switch-off.
  12.3 - 18.2  Title card: "I HAD A" in tracked caps resolves out of blur, "dream" rises letter by
               letter in gold Instrument Serif italic; sheen + star glints; it turns to gold dust.
  16.8 - 24.3  The dust seeds a ring mandala of vibrant flowers: god rays, a rotating light burst,
               butterflies fly out of the centre, petals fall, bokeh drifts in front of the lens.
  24.3 - 39.0  Shockwave: the mandala shatters into big glossy hearts, stars and kawaii cat
               heads -> a galaxy swirl -> a giant heart-eyed cat face (it winks) -> a sitting
               cat whose tail is a heart (it beats twice) -> her portrait, biggest shapes first.
  39.0 - 41.2  Light sweep, then the mosaic melts into the real photo.
  41.2 - 52.0  The photo: slow push-in, glints on her jewellery, petals, floating hearts & cats,
               a kitten waddles in leaving heart paw prints, hops and winks. Fade to black (loops).

  python make_reel.py --photo her.jpg --out reel.mp4 --jobs 4
  --focus X,Y,RX,RY   ellipse (original photo px) that gets the finest shapes (face / hands)
  --stills 3,14,30    save PNGs instead of a video;  --range A,B   render part of the timeline
  --no-audio          skip the soundtrack
"""
import argparse
import math
import os
import re
import subprocess
import sys
import tempfile

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import critters  # noqa: E402
import flowers  # noqa: E402
import fx  # noqa: E402
import shapes  # noqa: E402
import soundtrack  # noqa: E402
import swarm3  # noqa: E402
import title  # noqa: E402

W, H = 1080, 1920
GOLD = (233, 196, 106)  # RGB
FONT_DIR = os.path.join(HERE, "fonts")
SERIF_IT = os.path.join(FONT_DIR, "InstrumentSerif-Italic.ttf")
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


def sm(a, b, x):
    return float(smoothstep(a, b, x))


def ease_io(x):
    x = clamp01(x)
    return np.where(x < 0.5, 4 * x ** 3, 1 - (-2 * x + 2) ** 3 / 2)


# ================================================================== the code editor
CODE = '''# dream.py
from garden import Garden, Swarm
from shapes import heart, star, cat
from cats import meow

garden = Garden(rings=6, colors="vibrant")
garden.bloom(from_center=True)

swarm = Swarm(garden, size=(40, 220),
              shapes=[heart, star, cat])
swarm.become(cat, then=heart)
swarm.paint("her.jpg")

print("I had a dream")'''

KEYWORDS = {"from", "import", "def", "return", "for", "in", "if", "else", "True", "False", "None", "with", "as",
            "class", "while", "and", "or", "not", "print"}
TOK = re.compile(r'(#.*$)|("[^"]*"?)|(\b\d+\b)|([A-Za-z_]\w*)|(\s+)|(.)')
C_KW, C_STR, C_NUM, C_FN, C_CLS = (198, 120, 221), (152, 195, 121), (209, 154, 102), (97, 175, 239), (229, 192, 123)
C_COM, C_TXT, C_PUN, C_ARG = (110, 118, 135), (220, 223, 228), (171, 178, 191), (224, 108, 117)
C_CAT = (255, 150, 200)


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
            elif ident in ("cat", "cats", "meow"):
                c = C_CAT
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
        ttl = "dream.py - reels"
        d.text((self.PW / 2 - d.textlength(ttl, font=self.fs) / 2, 18), ttl, font=self.fs, fill=(150, 155, 165))
        d.rectangle([0, 60, self.PW - 1, 112], fill=(24, 26, 31, 255))
        d.rectangle([0, 60, 230, 112], fill=(30, 33, 39, 255))
        d.rectangle([0, 60, 230, 63], fill=(97, 175, 239, 255))
        d.ellipse([22, 79, 36, 93], fill=(229, 192, 123))
        d.text((48, 73), "dream.py", font=self.fs, fill=(220, 223, 228))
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
        for art, msg in self.out_lines[:n_out]:
            y += self.LH
            d.text((26, y), art, font=self.fb, fill=C_CAT)
            colr = GOLD if msg.startswith(">") else (175, 180, 190)
            d.text((26 + d.textlength(art, font=self.fb), y), msg, font=self.f, fill=colr)
        return cv2.cvtColor(np.array(im), cv2.COLOR_RGBA2BGRA), (cx, cy + 20), (y + 20 if in_term else None)


def place_panel(panel_bgra, zoom, focus_y=None, follow=0.0):
    """Panel centred (96% width) with a soft screen glow. Returns float BGR + (x0, y0, scale)."""
    bg = np.zeros((H, W, 3), np.float32)
    bg[:] = (10, 9, 9)
    ph, pw = panel_bgra.shape[:2]
    s = W * 0.96 / pw * zoom
    nw, nh = int(pw * s), int(ph * s)
    img = cv2.resize(panel_bgra, (nw, nh), interpolation=cv2.INTER_AREA).astype(np.float32)
    x0, y0 = max((W - nw) // 2, -8), int(H * 0.53 - nh / 2)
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
    return bg, (x0, y0, s)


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


# ================================================================== picture
def load_picture(path, crop_x=0.5):
    img = cv2.imread(path, cv2.IMREAD_COLOR)
    if img is None:
        raise SystemExit(f"Can't read image: {path}")
    h, w = img.shape[:2]
    if w / h > W / H:
        cw = int(round(h * W / H))
        x0 = int(np.clip(crop_x * w - cw / 2, 0, w - cw))
        crop, sc, ox, oy = img[:, x0:x0 + cw], H / h, x0, 0
    else:
        ch = int(round(w * H / W))
        y0 = int(np.clip(0.5 * h - ch / 2, 0, h - ch))
        crop, sc, ox, oy = img[y0:y0 + ch], W / w, 0, y0
    pic = cv2.resize(crop, (W, H), interpolation=cv2.INTER_CUBIC if sc > 1 else cv2.INTER_AREA)
    if sc > 1:
        pic = cv2.addWeighted(pic, 1.5, cv2.GaussianBlur(pic, (0, 0), 1.6), -0.5, 0)
    return pic, (sc, ox, oy)


def grade(pic):
    """Warm, slightly richer evening grade for the final reveal."""
    f = pic.astype(np.float32) / 255
    f = np.clip((f - 0.5) * 1.07 + 0.5, 0, 1)
    hsv = cv2.cvtColor(f, cv2.COLOR_BGR2HSV)
    hsv[..., 1] = np.clip(hsv[..., 1] * 1.16, 0, 1)
    f = cv2.cvtColor(hsv, cv2.COLOR_HSV2BGR)
    f[..., 2] *= 1.03
    f[..., 0] *= 0.97
    return np.clip(f * 255, 0, 255).astype(np.uint8)


def sparkle_points(img, n=14, focus=None, seed=2):
    """Brightest small highlights (jewellery, bangles, lights) for twinkling glints."""
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32)
    hp = g - cv2.GaussianBlur(g, (0, 0), 6)
    score = hp + 0.35 * g
    dil = cv2.dilate(score, np.ones((41, 41), np.uint8))
    ys, xs = np.nonzero((score >= dil) & (score > np.percentile(score, 99.3)))
    s = score[ys, xs]
    if focus is not None:
        fx_, fy_, rx, ry = focus
        d = ((xs - fx_) / (rx * 1.6)) ** 2 + ((ys - fy_) / (ry * 1.6)) ** 2
        s = s * (1 + 0.6 * (d < 1))
    order = np.argsort(-s)[:n]
    rng = np.random.default_rng(seed)
    return [(float(xs[i]), float(ys[i]), rng.uniform(0, 6.28), rng.uniform(0.9, 1.7)) for i in order]


def zoom_frame(img_f, z, cx=W / 2, cy=H / 2, rot=0.0):
    if abs(z - 1) < 1e-4 and abs(rot) < 1e-4:
        return img_f
    M = cv2.getRotationMatrix2D((cx, cy), rot, z)
    return cv2.warpAffine(img_f, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)


def caption(frame_u8, text, y=210, size=86, alpha=1.0):
    if alpha <= 0 or not text:
        return frame_u8
    im = Image.fromarray(cv2.cvtColor(frame_u8, cv2.COLOR_BGR2RGB)).convert("RGBA")
    layer = Image.new("RGBA", im.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    f = font([SERIF_IT], size)
    tw = d.textlength(text, font=f)
    a = int(255 * alpha)
    d.text(((W - tw) / 2 + 3, y + 3), text, font=f, fill=(0, 0, 0, int(a * 0.7)))
    d.text(((W - tw) / 2, y), text, font=f, fill=GOLD + (a,))
    im = Image.alpha_composite(im, layer).convert("RGB")
    return cv2.cvtColor(np.array(im), cv2.COLOR_RGB2BGR)


# ================================================================== camera / finish
class Finish:
    """Handheld drift, soft tonemap, vignette, grain."""

    def __init__(self, shake=0.5, grain=2.2):
        self.vig = fx.vignette_mask(0.28, 1.2)
        self.shake, self.grain = shake, grain

    def __call__(self, f, t, fade=1.0):
        k = self.shake
        ang = k * (0.6 * math.sin(t * 1.3) + 0.3 * math.sin(t * 3.1))
        M = cv2.getRotationMatrix2D((W / 2, H / 2), ang, 1.03)
        M[:, 2] += (k * (8 * math.sin(t * 0.9) + 3 * math.sin(t * 4.7)), k * 6 * math.cos(t * 1.1))
        f = cv2.warpAffine(f, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
        # soft shoulder above ~200 so glows roll off instead of clipping flat
        f = np.where(f > 200, 200 + 55 * np.tanh((f - 200) / 55), f)
        f *= self.vig * fade
        if self.grain > 0:
            rng = np.random.default_rng(int(t * 1000) % 100000)
            f += rng.normal(0, self.grain, (H // 2, W // 2, 1)).astype(np.float32).repeat(2, 0).repeat(2, 1)
        f[..., 2] *= 1.02
        return np.clip(f, 0, 255).astype(np.uint8)


# ================================================================== the reel
class Reel:
    def __init__(self, a):
        self.a = a
        mix = {"heart": 0.0, "star": 0.0, "leaf": 0.0, "fish": 0.0, "cat": 0.0}
        for part in a.shapes.split(","):
            k, v = part.split(":")
            mix[k.strip()] = float(v)
        self.mix = (mix["heart"], mix["star"], mix["leaf"], mix["fish"], mix["cat"])
        self.garden = flowers.Garden(W, H)
        pic, (sc, ox, oy) = load_picture(a.photo, a.crop_x)
        self.final = grade(pic)
        if a.focus:
            fx_, fy_, frx, fry = [float(v) for v in a.focus.split(",")]
            self.focus = ((fx_ - ox) * sc, (fy_ - oy) * sc, frx * sc, fry * sc)
        else:
            self.focus = (W / 2, H * 0.45, W * 0.3, H * 0.22)
        self.final_f = self.final.astype(np.float32)
        self.under = cv2.GaussianBlur(self.final_f, (0, 0), 9)
        self.n_shapes = len(shapes.big_mosaic(self.final, focus=self.focus, mix=self.mix)["size"])
        self.center = np.array([W / 2, H / 2], np.float32)

        # ---- timeline
        T = self.T = {}
        T["code0"], T["code1"] = 0.6, 8.2
        T["cmd0"], T["cmd1"] = 8.6, 9.3
        T["enter"] = T["cmd1"] + 0.25
        T["out_lines"] = [T["enter"] + 0.2 + 0.3 * i for i in range(3)]
        T["glitch0"] = T["enter"] + 1.15
        T["crt"] = T["glitch0"] + 0.75
        T["black"] = T["crt"] + 0.45
        T["title"] = T["black"] + 0.45
        T["sheen"] = T["title"] + 2.35
        T["dust"] = T["title"] + 4.0
        T["bloom"] = T["title"] + 4.5
        T["hold"] = T["bloom"] + self.garden.duration
        T["break"] = T["hold"] + 0.6
        self.code_t = typing_times(CODE, T["code0"], T["code1"])
        self.cmd_t = typing_times(a.command, T["cmd0"], T["cmd1"], seed=9)
        outs = [(" /\\_/\\   ", f"blooming {self.garden.nrings} rings of flowers..."),
                ("( o.o )  ", f"{self.n_shapes:,} hearts, stars & cats ready"),
                (" > ^ <   ", "> painting her...")]
        self.editor = Editor(CODE, a.command, outs)
        self.n_out_total = len(outs)
        self.line_y = [136 + i * Editor.LH + 20 for i in range(CODE.count("\n") + 1)]
        self.titlecard = title.TitleCard()
        self.swarm = None  # built lazily (needs the finished mandala)
        # swarm-relative marks (Swarm3 constants)
        S_T1, S_T2, S_T3 = 2.4, 6.0, 9.3
        T["form1"], T["form2"], T["portrait"] = T["break"] + S_T1, T["break"] + S_T2, T["break"] + S_T3
        T["wink"] = T["break"] + S_T1 + 2.75
        T["beats"] = [T["break"] + S_T2 + 1.95, T["break"] + S_T2 + 2.75]
        T["land"] = T["break"] + 14.6
        T["melt"] = T["land"] + 0.7
        T["final"] = T["melt"] + 1.5
        T["kit0"] = T["final"] + 1.2
        T["kit_stop"] = T["kit0"] + 3.4
        T["kit_jump"] = T["kit_stop"] + 1.2
        T["end"] = T["final"] + 10.8
        # ---- extras
        self.kitten = critters.Kitten(height=300)
        self.kitten_small = critters.Kitten(height=190)
        self.bfly = critters.Butterflies(6, T["bloom"] + 3.6, T["hold"] - 0.4, seed=4, origin=(W / 2, H / 2),
                                         size=(130, 185))
        self.bfly_final = critters.Butterflies(3, T["final"] + 0.5, T["end"] - 3, seed=9, size=(60, 95))
        self.petals = critters.Petals(44, seed=6)
        self.floaters = critters.Floaters(18, seed=99)
        self.bokeh = fx.Bokeh(n=22, seed=5)
        self.leaks = fx.LightLeaks(seed=3)
        kx0, kx1, ky = -160, W * 0.62, H - 120
        self.kit_path = (kx0, kx1, ky)
        steps = critters.paw_path(kx0 + 60, kx1 - 40, ky - 18, 11, stride_y=16, ang=-90)
        self.paws = critters.PawTrail(steps, T["kit0"] + 0.35, step_dt=(T["kit_stop"] - T["kit0"]) / 11.5, size=58,
                                      life=3.2)
        self.glint_pts = sparkle_points(self.final, 14, self.focus)
        rng = np.random.default_rng(31)
        self.fl_glints = [(rng.uniform(80, W - 80), rng.uniform(250, H - 250), rng.uniform(0, 6.28),
                           rng.uniform(0.8, 1.6)) for _ in range(26)]
        self.trail = None
        self.finish = Finish()
        self.flower_full = None

    # ------------------------------------------------------------------ scenes
    def editor_frame(self, t):
        T = self.T
        n_code = int((self.code_t <= t).sum())
        n_cmd = int((self.cmd_t <= t).sum())
        n_out = int(sum(1 for x in T["out_lines"] if t >= x))
        in_term = t >= T["code1"] + 0.15
        blink = int(t * 2.2) % 2 == 0 or (0 < n_code < len(CODE) and not in_term)
        panel, (cx, cy), term_y = self.editor.panel(n_code, n_cmd, n_out, blink, in_term)
        typed_line = CODE[:max(1, n_code)].count("\n")
        fy = self.line_y[typed_line]
        if in_term:
            k = sm(T["code1"] + 0.15, T["cmd0"], t)
            fy = fy * (1 - k) + (term_y or 900) * k
        zoom = 1.0 + 0.035 * sm(T["code0"], T["code0"] + 1.2, t)
        fr, (x0, y0, s) = place_panel(panel, zoom, fy, follow=0.72)
        # cursor glow + a tiny spark on each keypress
        if not in_term and 0 < n_code < len(CODE):
            px, py = x0 + cx * s, y0 + cy * s
            since = t - self.code_t[n_code - 1]
            fx.stamp(fr, "circle_05", px, py, 70, (239, 175, 97), 0.25)
            if since < 0.15 and CODE[n_code - 1] not in " \n":
                fx.stamp(fr, "star_07", px, py, 60, (255, 230, 200), 0.9 * (1 - since / 0.15))
        # the kitten sits on the terminal's tab bar (right side); hops when Enter is pressed
        kx, ky = x0 + 0.8 * self.editor.PW * s, y0 + 832 * s
        jt = t - T["enter"]
        if 0 <= jt < 0.75:
            hop = 120 * math.sin(math.pi * jt / 0.75)
            spr = self.kitten_small.jump
            squash = 1.0
        else:
            hop = 0
            spr = self.kitten_small.idle
            squash = 1 + 0.025 * math.sin(t * 3.2)  # breathing
            if -0.12 < jt < 0:
                squash = 0.9
        self.kitten_small.draw(fr, spr, kx, ky - hop, 1.0, squash)
        if 0.1 < jt < 1.6:
            for i in range(3):  # hearts float up from the kitten
                u = (jt - 0.1 - i * 0.18) / 1.2
                if 0 < u < 1:
                    hx = kx + (i - 1) * 40 + 15 * math.sin(u * 6 + i)
                    hy = ky - 200 - 220 * u
                    lay = np.zeros((H, W, 3), np.uint8)
                    m = np.zeros((H, W), np.uint8)
                    shapes.draw_big(lay, m, shapes.HEART, hx, hy, 46 * (0.6 + 0.4 * min(1, u * 4)), 0,
                                    (120, 70, 255))
                    critters.comp_layer(fr, lay, m, (1 - u) ** 0.7)
        return fr

    def title_frame(self, t):
        T = self.T
        lt = t - T["title"]
        out_t = t - T["dust"] if t >= T["dust"] else None
        fr, _ = self.titlecard.frame(lt, out_t)
        if out_t is not None:
            self.titlecard.dust(fr, out_t, self.center)
        fr = zoom_frame(fr, 1.0 + 0.035 * lt / 4.5)
        return fr

    def garden_zoom(self, tb):
        return 1.0 + 0.05 * float(ease_io(tb / max(1e-3, self.garden.duration + 1.0)))

    def bloom_frame(self, t):
        T = self.T
        tb = t - T["bloom"]
        if tb > 0:
            amb = 1.0 - sm(T["hold"], T["break"], t)
            fr = self.garden.frame(tb, ambient=amb).astype(np.float32)
            # rotating light burst + god rays from behind the hero rose
            rk = sm(0.6, 3.0, tb)
            fx.stamp(fr, "rp_effect_1", W / 2, H / 2, 1700, (90, 170, 255), 0.33 * rk, rot=tb * 9)
            fr = fx.god_rays(fr, (W / 2, H / 2), 0.4 * rk, thresh=185)
            lg = 0.6 * sm(0.0, 0.4, tb) * (1 - sm(0.6, 2.6, tb))
            fx.stamp(fr, "circle_05", W / 2, H / 2, 700, (150, 210, 255), lg)
            fr = zoom_frame(fr, self.garden_zoom(tb), rot=1.2 * float(ease_io(tb / 8)))
            gl = []
            self.bfly.draw(fr, t, gl)
            for (x, y) in gl:
                fx.stamp(fr, "star_06", x, y + 25, 50, (220, 240, 255), 0.25)
            for i, (x, y, ph, sp) in enumerate(self.fl_glints):
                k = max(0.0, math.sin(ph + t * sp * 2)) ** 8 * sm(1.0, 3.0, tb)
                fx.stamp(fr, "star_07", x, y, 110, (220, 240, 255), 0.9 * k, rot=15)
            self.petals.draw(fr, t, 0.85 * sm(2.0, 4.0, tb))
        else:
            fr = np.zeros((H, W, 3), np.float32)
            fr[:] = (6, 5, 5)
        if t < T["dust"] + 2.2:  # the title dust still falling into the centre
            out_t = t - T["dust"]
            dust = np.zeros((H, W, 3), np.float32)
            self.titlecard.dust(dust, out_t, self.center)
            fr += zoom_frame(dust, 1.035)
        return fr

    def swarm_frame(self, t, seq):
        T = self.T
        if self.swarm is None:
            print("  breaking the mandala into hearts, stars & cats...", flush=True)
            self.flower_full = zoom_frame(self.garden.base(self.garden.duration + 1).astype(np.float32),
                                          self.garden_zoom(T["break"] - T["bloom"]),
                                          rot=1.2 * float(ease_io((T["break"] - T["bloom"]) / 8)))
            self.swarm = swarm3.Swarm3(np.clip(self.flower_full, 0, 255).astype(np.uint8), self.final, self.focus,
                                       self.mix, self.center)
        S = self.swarm
        ts = t - T["break"]
        melt = sm(T["melt"], T["final"], t)
        pos, size, rot, col, live, e3 = S.state(ts, melt)
        rgb, m = S.render(pos, size, rot, col, live)
        al = m.astype(np.float32)[..., None] / 255
        rgb = rgb.astype(np.float32)
        landed = float(e3.mean())
        fr = np.zeros((H, W, 3), np.float32)
        fr[:] = (7, 6, 8)
        # background glows behind the formations
        f1 = sm(S.T1 + 0.4, S.T1 + 1.6, ts) * (1 - sm(S.T2, S.T2 + 1.0, ts))
        f2 = sm(S.T2 + 0.3, S.T2 + 1.4, ts) * (1 - sm(S.T3, S.T3 + 1.2, ts))
        if f1 > 0:
            fx.stamp(fr, "circle_05", W / 2, H * 0.47, 1500, (150, 90, 200), 0.45 * f1)
        if f2 > 0:
            fx.stamp(fr, "circle_05", W / 2, H * 0.5, 1500, (170, 80, 170), 0.4 * f2)
            fx.stamp(fr, "rp_effect_2", S.hc[0], S.hc[1], 900, (120, 90, 255), 0.25 * f2, rot=ts * 12)
        if ts < 1.6:  # the mandala, still standing where the shockwave hasn't passed
            sa = S.screen_alpha(ts)[..., None]
            fr = fr * (1 - sa) + self.flower_full * sa
        ua = 0.5 * sm(0.5, 1.0, landed) * (1 - melt)
        fr = fr * (1 - ua) + self.under * ua
        fr = fr * (1 - melt) + self.final_f * melt
        if T["land"] - 0.4 < t < T["land"] + 1.2:  # light sweep across the finished mosaic
            q = (t - (T["land"] - 0.4)) / 1.3
            xs = np.arange(W, dtype=np.float32)[None, :]
            ys = np.arange(H, dtype=np.float32)[:, None]
            sx = -500 + (W + H * 0.5 + 1000) * q
            band = np.exp(-(((xs + ys * 0.5) - sx) / 140.0) ** 2)[..., None]
            rgb = np.clip(rgb * (1 + 0.55 * band), 0, 255)
        k = 1 - melt
        fr = fr * (1 - al * k) + rgb * al * k
        # motion trails during the swirl (feedback buffer; sequential renders only)
        tr_k = sm(0.2, 0.8, ts) * (1 - sm(S.T1 + 0.5, S.T1 + 1.6, ts))
        if seq and tr_k > 0:
            cur = cv2.resize(rgb * al, (W // 2, H // 2), interpolation=cv2.INTER_AREA)
            self.trail = cur if self.trail is None else np.maximum(self.trail * 0.78, cur)
            fr += cv2.resize(cv2.GaussianBlur(self.trail, (0, 0), 2), (W, H)) * 0.35 * tr_k
            fx.stamp(fr, "rp_effect_4", W / 2, H / 2, 1600, (200, 140, 255), 0.22 * tr_k, rot=-ts * 40)
        else:
            self.trail = None
        # shockwave + flash
        if ts < 1.4:
            R = ts * S.wave_speed
            fr = fx.shockwave(fr, self.center, R, width=110, amp=46 * (1 - ts / 1.4) ** 1.5, fringe=1.0)
            fl = math.exp(-ts / 0.09)
            fr += fl * np.array([140, 190, 255], np.float32) * 0.7
            fx.stamp(fr, "rp_spotlight_2", W / 2, H / 2, 2600, (255, 200, 160), 1.2 * fl, aspect=0.35)
        # heartbeats: flash + streak at the heart tail
        for b in S.BEATS:
            d = ts - b
            if -0.05 < d < 0.6:
                p = math.exp(-max(d, 0) / 0.18)
                fx.stamp(fr, "rp_spotlight_2", S.hc[0], S.hc[1], 1600, (200, 120, 255), 0.7 * p, aspect=0.3)
                fx.stamp(fr, "circle_05", S.hc[0], S.hc[1], 600, (120, 80, 255), 0.5 * p)
                if d > 0:
                    fr = fx.shockwave(fr, S.hc, 60 + d * 900, width=50, amp=18 * (1 - d / 0.6), fringe=0.6)
        # glints riding on random particles
        rng = np.random.default_rng(int(t * 7))
        idx = np.nonzero(live & (size > 30))[0]
        if len(idx):
            for i in rng.choice(idx, min(14, len(idx)), replace=False):
                k_ = max(0.0, math.sin(float(S.phase[i]) * 5 + t * 4)) ** 6
                fx.stamp(fr, "star_07", pos[i, 0], pos[i, 1] - size[i] * 0.25, size[i] * 1.1, (220, 240, 255), 0.8 * k_)
        return fr, landed

    def final_frame(self, t):
        T = self.T
        lt = t - T["final"]
        z = 1.0 + 0.07 * float(ease_io(lt / (T["end"] - T["final"])))
        fr = zoom_frame(self.final_f, z, cy=H * 0.42)
        fr = fx.god_rays(fr, (W * 0.5, -150), 0.3 * sm(0.0, 2.0, lt), thresh=200, tint=(0.7, 0.85, 1.0))
        for i, (x, y, ph, sp) in enumerate(self.glint_pts):  # twinkles on jewellery / lights
            xx = W / 2 + (x - W / 2) * z
            yy = H * 0.42 + (y - H * 0.42) * z
            k = max(0.0, math.sin(ph + lt * sp * 2.2)) ** 6 * sm(0.3, 1.5, lt)
            fx.stamp(fr, "star_07", xx, yy, 120, (210, 235, 255), 0.85 * k, rot=10)
        self.petals.draw(fr, t, 0.9 * sm(0.0, 1.5, lt))
        self.floaters.draw(fr, lt, sm(0.0, 1.0, lt))
        gl = []
        self.bfly_final.draw(fr, t, gl)
        # the kitten: waddles in (walk cycle) -> idles -> happy hop + wink, hearts pop
        self.paws.draw(fr, t)
        kx0, kx1, ky = self.kit_path
        if t >= T["kit0"]:
            u = float(np.clip((t - T["kit0"]) / (T["kit_stop"] - T["kit0"]), 0, 1))
            u = u if u < 0.85 else 0.85 + (1 - (1 - (u - 0.85) / 0.15) ** 2) * 0.15
            kx = kx0 + (kx1 - kx0) * u
            if t < T["kit_stop"]:
                spr, hop = self.kitten.sprite("walk", t), 0.0
            elif t < T["kit_jump"]:
                spr, hop = self.kitten.idle, 0.0
            else:
                jt = t - T["kit_jump"]
                spr = self.kitten.jump if jt < 1.4 else self.kitten.idle
                hop = 90 * math.sin(math.pi * min(1.0, jt / 0.6)) if jt < 0.6 else 0.0
            self.kitten.draw(fr, spr, kx, ky + 40 - hop, 1.0)
            jt = t - T["kit_jump"]
            if 0 < jt < 2.4:
                lay = np.zeros((H, W, 3), np.uint8)
                m = np.zeros((H, W), np.uint8)
                for i in range(5):
                    q = (jt - i * 0.13) / 1.8
                    if 0 < q < 1:
                        ang = -math.pi / 2 + (i - 2) * 0.38
                        hx = kx + math.cos(ang) * (90 + 260 * q)
                        hy = ky - 230 + math.sin(ang) * (60 + 300 * q)
                        sz = 58 * min(1, q * 5) * (1 - 0.3 * q)
                        shapes.draw_big(lay, m, shapes.HEART, hx, hy, sz, (i - 2) * 10,
                                        [(120, 70, 255), (90, 40, 240), (200, 110, 255), (150, 90, 255), (60, 80, 255)][i])
                critters.comp_layer(fr, lay, m, max(0.0, 1 - max(0.0, jt - 1.4)))
        self.petals.draw(fr, t * 1.1 + 7, 0.75 * sm(0.5, 2.0, lt), front=True)
        return fr

    # ------------------------------------------------------------------ the frame
    def frame(self, t, seq=False):
        T = self.T
        cap = ("", 0.0)
        bl, st, ch, leak, bok = 0.35, 0.0, 0.0012, 0.0, 0.0
        if t < T["crt"]:
            fr = self.editor_frame(t)
            g = sm(T["glitch0"], T["crt"], t)
            if g > 0:
                amt = g ** 1.5 * (0.6 + 0.4 * math.sin(t * 40) ** 2)
                fr = fx.glitch(fr, amt, int(t * 30))
                ch = 0.002 + 0.012 * g
            fr *= sm(0.0, 0.4, t) * 0.999 + 0.001
        elif t < T["black"]:
            src = fx.glitch(self.editor_frame(T["crt"] - 1e-3), 0.5, 77)
            fr = crt_off(src, (t - T["crt"]) / (T["black"] - T["crt"]))
            bl = 0.6
        elif t < T["title"]:
            fr = np.zeros((H, W, 3), np.float32)
            fr[:] = (5, 4, 4)
        elif t < T["bloom"]:
            fr = self.title_frame(t)
            bl, st = 0.55, 0.25 * sm(T["sheen"] - 0.2, T["sheen"] + 0.5, t)
        elif t < T["break"]:
            fr = self.bloom_frame(t)
            tb = t - T["bloom"]
            bl, st, leak, bok = 0.5, 0.12, 0.3 * sm(1.0, 3.0, tb), 0.55 * sm(1.5, 4.0, tb)
        elif t < T["final"]:
            fr, landed = self.swarm_frame(t, seq)
            ts = t - T["break"]
            bl = 0.45 + 0.4 * math.exp(-ts / 0.3)
            st = 0.15
            ch = 0.0015 + 0.012 * math.exp(-ts / 0.25)
            leak = 0.18 * (1 - landed)
            bok = 0.35 * (1 - sm(0.0, 1.0, landed)) * sm(0.5, 2.0, ts)
        else:
            fr = self.final_frame(t)
            lt = t - T["final"]
            bl, st, leak, bok = 0.3, 0.06, 0.22, 0.4 * sm(0.5, 2.0, lt)
        if leak > 0:
            fr = self.leaks.apply(fr, t, leak)
        if bok > 0:
            fr = self.bokeh.apply(fr, t, bok)
        fr = fx.bloom(fr, bl)
        if st > 0:
            fr = fx.streaks(fr, st)
        fr = fx.chroma(fr, ch)
        fade = min(1.0, (T["end"] - t) / 0.9) if t > T["end"] - 0.9 else 1.0
        if self.a.payoff and t > T["final"]:
            cap = (self.a.payoff, sm(T["final"] + 1.0, T["final"] + 2.0, t))
        u8 = self.finish(fr, t, max(0.0, fade))
        return caption(u8, cap[0], alpha=cap[1] * fade)


# ================================================================== CLI
def render_range(a, f0, f1, out, warm=0):
    reel = Reel(a)
    fps = a.fps
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "bgr24",
                           "-s", f"{W}x{H}", "-r", str(fps), "-i", "-", "-c:v", "libx264", "-pix_fmt", "yuv420p",
                           "-crf", str(a.crf), "-preset", "slow", "-profile:v", "high", out], stdin=subprocess.PIPE)
    for i in range(max(0, f0 - warm), f0):  # warm up the trail buffer
        reel.frame(i / fps, seq=True)
    for i in range(f0, f1):
        u8 = reel.frame(i / fps, seq=True)
        ff.stdin.write(u8.tobytes())
        if i % 30 == 0:
            print(f"  [{f0}-{f1}] {i / fps:5.1f}s", flush=True)
    ff.stdin.close()
    ff.wait()


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--photo", required=True)
    ap.add_argument("--out", default="reel.mp4")
    ap.add_argument("--command", default="python3 dream.py")
    ap.add_argument("--payoff", default="", help="optional caption over the final picture")
    ap.add_argument("--focus", help="X,Y,RX,RY ellipse in original photo pixels: gets the finest shapes")
    ap.add_argument("--crop-x", type=float, default=0.5)
    ap.add_argument("--shapes", default="heart:0.4,star:0.25,cat:0.35", help="mix of heart/star/cat/leaf/fish")
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--crf", type=int, default=18)
    ap.add_argument("--jobs", type=int, default=max(1, (os.cpu_count() or 2)))
    ap.add_argument("--no-audio", action="store_true")
    ap.add_argument("--range", help="A,B seconds: render only this part")
    ap.add_argument("--stills", help="comma list of seconds: save PNGs instead of a video")
    ap.add_argument("--_seg", help=argparse.SUPPRESS)
    a = ap.parse_args()

    if a._seg:  # worker process
        f0, f1, warm, out = a._seg.split(":", 3)
        render_range(a, int(f0), int(f1), out, int(warm))
        return

    reel = Reel(a)
    T = reel.T
    print(f"timeline: enter {T['enter']:.1f}  black {T['black']:.1f}  title {T['title']:.1f}  bloom {T['bloom']:.1f}"
          f"  break {T['break']:.1f}  cat {T['form1']:.1f}  love-cat {T['form2']:.1f}  her {T['portrait']:.1f}"
          f"  final {T['final']:.1f}  end {T['end']:.1f}   ({reel.n_shapes:,} shapes)", flush=True)
    if a.stills:
        d = os.path.splitext(a.out)[0] + "_stills"
        os.makedirs(d, exist_ok=True)
        for t in sorted(float(v) for v in a.stills.split(",")):
            cv2.imwrite(os.path.join(d, f"t{t:05.2f}.png"), reel.frame(t))
        print("stills in", d)
        return

    fps = a.fps
    t0, t1 = 0.0, T["end"]
    if a.range:
        t0, t1 = [float(v) for v in a.range.split(",")]
    F0, F1 = int(round(t0 * fps)), int(round(t1 * fps))
    tmp = tempfile.mkdtemp(prefix="reel_", dir=os.path.dirname(os.path.abspath(a.out)) or ".")
    n = max(1, a.jobs)
    # equal-ish work split: the swarm part costs ~3x the rest per frame
    w = np.array([3.0 if T["break"] <= i / fps < T["final"] else 1.0 for i in range(F0, F1)])
    cum = np.cumsum(w) / w.sum()
    cuts = [F0] + [F0 + int(np.searchsorted(cum, k / n)) for k in range(1, n)] + [F1]
    procs, segs = [], []
    for k in range(n):
        if cuts[k + 1] <= cuts[k]:
            continue
        seg = os.path.join(tmp, f"seg{k:02d}.mp4")
        segs.append(seg)
        cmd = [sys.executable, os.path.abspath(__file__)] + [x for x in sys.argv[1:]] + \
              ["--_seg", f"{cuts[k]}:{cuts[k + 1]}:20:{seg}"]
        procs.append(subprocess.Popen(cmd))
    for p in procs:
        if p.wait() != 0:
            raise SystemExit("a render worker failed")
    lst = os.path.join(tmp, "list.txt")
    with open(lst, "w") as f:
        f.writelines(f"file '{s}'\n" for s in segs)
    video = os.path.join(tmp, "video.mp4")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", video],
                   check=True)
    if a.no_audio or a.range:
        os.replace(video, a.out)
    else:
        wav = soundtrack.build(os.path.join(tmp, "mix.wav"), T, T["end"])
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", video, "-i", wav, "-c:v", "copy", "-c:a", "aac",
                        "-b:a", "192k", "-shortest", "-movflags", "+faststart", a.out], check=True)
    for s in segs:
        os.remove(s)
    print("saved", a.out)


if __name__ == "__main__":
    main()
