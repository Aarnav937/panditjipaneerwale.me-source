"""
make_reel.py - "I had a dream" reel: 1080x1920, 30 fps, H.264, ~25 s.

  0.0 - 4.5   Terminal: you type the command (human rhythm), press Enter, it boots.
  4.5 - 5.0   The screen switches off like an old CRT -> pitch black.
  5.5 - 8.5   "I had a dream" writes itself on in gold script; sparks trail the pen.
  8.5 - 9.4   The words break into sparks that spiral into the centre...
  9.0 - 13.5  ...and seed the garden: a hero rose opens petal by petal, then waves of
              roses, marigolds, dahlias, daisies and blossoms unfurl out to the edges.
              Pollen drifts up, out-of-focus petals fall past the lens.
  14.0 - 15.6 The bouquet crystallises into hearts, stars and leaves and blows away.
  15.6 - 19.7 They fly back on curved paths and build the picture coarse -> fine
              (big shapes first, small detail shapes last), the photo glowing through.
  19.7 - 21.4 A light sweep across the mosaic, then it melts into the real photo.
  21.4 - 25.0 The photo, slow push-in, a few hearts and stars floating up.

  python make_reel.py --photo her.jpg --out reel.mp4 --focus 540,780,220,320
  --focus X,Y,RX,RY   ellipse (original photo pixels) that gets the finest shapes: face/hands
  --range 9,14        render only part of the timeline (quick previews)
  --final oil         end on the brush-stroke painting instead of the photo
"""
import argparse
import math
import os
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


# ================================================================== terminal
def typing_schedule(cmd, t0=0.5, t_end=3.2, seed=5):
    rng = np.random.default_rng(seed)
    gaps = rng.uniform(0.6, 1.4, len(cmd))
    for i, c in enumerate(cmd):
        if c in " -.":
            gaps[i] *= 1.8
    return t0 + np.cumsum(gaps) / gaps.sum() * (t_end - t0)


def terminal_panel(cmd, n_chars, enter, boot_lines, blink_on, w=900, h=820):
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, w - 1, h - 1], 22, fill=(22, 22, 26, 255))
    d.rounded_rectangle([0, 0, w - 1, 60], 22, fill=(40, 40, 46, 255))
    d.rectangle([0, 40, w - 1, 60], fill=(40, 40, 46, 255))
    for i, c in enumerate(((255, 95, 87), (254, 188, 46), (40, 200, 64))):
        d.ellipse([22 + i * 32, 20, 42 + i * 32, 40], fill=c)
    ft = font(MONO, 22)
    title = "zsh - dream.py"
    d.text((w / 2 - d.textlength(title, font=ft) / 2, 17), title, font=ft, fill=(170, 170, 170))
    f, fb = font(MONO, 32), font(MONO_B, 32)
    y = 92
    for l in ["Last login: Tue Dec 15 23:58 on ttys002", ""]:
        d.text((26, y), l, font=f, fill=(150, 150, 150))
        y += 46
    d.text((26, y), PROMPT, font=fb, fill=(120, 220, 140))
    x = 26 + d.textlength(PROMPT, font=fb)
    for ch in cmd[:n_chars]:
        cw = d.textlength(ch, font=f)
        if x + cw > w - 30:
            x, y = 26, y + 46
        d.text((x, y), ch, font=f, fill=(235, 235, 235))
        x += cw
    if not enter and blink_on:
        d.rectangle([x + 2, y + 4, x + 19, y + 38], fill=(235, 235, 235))
    y += 46
    for l in boot_lines:
        colr = (233, 196, 106) if l.startswith(">") else (170, 170, 170)
        d.text((26, y), l, font=f, fill=colr)
        y += 46
    rgba = np.array(im)
    return cv2.cvtColor(rgba, cv2.COLOR_RGBA2BGRA)


def place_panel(panel_bgra, zoom):
    """Panel centred at 53% height, 96% width, soft screen glow around it. float32 BGR."""
    bg = np.zeros((H, W, 3), np.float32)
    bg[:] = (10, 9, 9)
    ph, pw = panel_bgra.shape[:2]
    s = W * 0.96 / pw * zoom
    nw, nh = int(pw * s), int(ph * s)
    img = cv2.resize(panel_bgra, (nw, nh), interpolation=cv2.INTER_AREA).astype(np.float32)
    x0, y0 = (W - nw) // 2, int(H * 0.53 - nh / 2)
    xs, ys, xe, ye = max(0, x0), max(0, y0), min(W, x0 + nw), min(H, y0 + nh)
    reg = img[ys - y0:ye - y0, xs - x0:xe - x0]
    a = reg[..., 3:4] / 255
    glow = np.zeros_like(bg)
    glow[ys:ye, xs:xe] = reg[..., :3] * a
    glow = cv2.GaussianBlur(cv2.resize(glow, (W // 4, H // 4)), (0, 0), 10)
    bg += cv2.resize(glow, (W, H)) * 0.45
    bg[ys:ye, xs:xe] = bg[ys:ye, xs:xe] * (1 - a) + reg[..., :3] * a
    return bg


def crt_off(frame_f, p, cy=H * 0.53):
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
    # white-hot line + glow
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
class Swarm:
    """Flower screen -> hearts/stars/leaves -> wind -> the picture.

    Flyers (the big and medium shapes) are what the bouquet breaks into: they blow away,
    swirl and fly back on curved paths. Settlers (the fine detail shapes on the face,
    hands, bangles...) don't make the long trip: they sparkle in close to their spot at
    the end, like glitter settling, so the cloud stays readable as individual shapes."""

    FLY_LEVELS = 2  # mosaic levels 0..2 fly, finer levels settle

    def __init__(self, flower_full, picture, focus, seed=11):
        rng = np.random.default_rng(seed)
        T = shapes.mosaic_targets(picture, focus=focus)
        order = np.argsort(T["level"] > self.FLY_LEVELS, kind="stable")  # flyers first
        for k in T:
            T[k] = T[k][order]
        n = len(T["size"])
        self.n = n
        self.kind = T["kind"].astype(np.int64)
        self.t_pos = T["pos"].astype(np.float32)
        self.t_size = T["size"].astype(np.float32)
        self.t_rot = T["rot"].astype(np.float32)
        self.t_col = T["col"].astype(np.float32)
        self.level = T["level"]
        nf = int((self.level <= self.FLY_LEVELS).sum())
        self.nf = nf
        # ---- flyers: sources are an even sprinkle over the whole flower screen
        step = math.sqrt(W * H / nf)
        gy, gx = np.mgrid[step / 2:H:step, step / 2:W:step]
        g = np.stack([gx.ravel(), gy.ravel()], 1)
        if len(g) >= nf:
            pick = rng.choice(len(g), nf, replace=False)
            sx = g[pick, 0] + rng.uniform(-step / 2, step / 2, nf)
            sy = g[pick, 1] + rng.uniform(-step / 2, step / 2, nf)
        else:
            sx, sy = rng.uniform(0, W, nf), rng.uniform(0, H, nf)
        self.s_pos = np.stack([np.clip(sx, 0, W - 1), np.clip(sy, 0, H - 1)], 1).astype(np.float32)
        fb = cv2.GaussianBlur(flower_full.astype(np.float32), (0, 0), 2.0)
        self.s_col = np.clip(fb[self.s_pos[:, 1].astype(int), self.s_pos[:, 0].astype(int)] * 1.06, 0, 255)
        self.s_size = (step * 1.55 * rng.uniform(0.85, 1.15, nf)).astype(np.float32)
        self.delay_field = self._delay_field(rng)
        D = self.delay_field[self.s_pos[:, 1].astype(int), self.s_pos[:, 0].astype(int)]
        self.d_delay = (D + rng.uniform(0, 0.3, nf)).astype(np.float32)
        ang = rng.normal(-1.05, 0.8, nf)  # mostly up and to the right
        spd = rng.uniform(320, 1350, nf)
        self.vel = np.stack([np.cos(ang) * spd, np.sin(ang) * spd], 1).astype(np.float32)
        self.phase = rng.uniform(0, 2 * np.pi, nf).astype(np.float32)
        self.rot0 = rng.uniform(-30, 30, nf).astype(np.float32)
        self.spin = (rng.choice([-1, 1], nf) * rng.uniform(60, 260, nf)).astype(np.float32)
        self.f_size = np.clip(self.t_size[:nf] * rng.uniform(0.5, 0.65, nf), 12, 24).astype(np.float32)
        lv = self.level[:nf].astype(np.float32)
        self.a_delay = (lv * 0.5 + rng.uniform(0, 0.55, nf)).astype(np.float32)
        self.curl = (rng.uniform(-1, 1, nf) * 300).astype(np.float32)
        # ---- settlers: appear near their target and drift in
        ns = n - nf
        a2 = rng.uniform(0, 2 * np.pi, ns)
        r2 = rng.uniform(30, 140, ns)
        self.st_off = np.stack([np.cos(a2) * r2, np.sin(a2) * r2 - 60], 1).astype(np.float32)
        lv2 = (self.level[nf:] - self.FLY_LEVELS - 1).astype(np.float32)
        self.st_delay = (2.3 + lv2 * 0.35 + rng.uniform(0, 1.0, ns)).astype(np.float32)
        self.st_spin = rng.uniform(-200, 200, ns).astype(np.float32)
        self.renderer = shapes.ShapeRenderer(W, H, max_size=int(max(self.t_size.max(), self.s_size.max()) * 1.3 + 6))

    def _delay_field(self, rng, span=1.3):
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        base = 0.62 * yy / H + 0.38 * xx / W
        noise = cv2.resize(rng.normal(0, 1, (12, 8)).astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC)
        f = base + 0.06 * noise
        f = (f - f.min()) / (f.max() - f.min())
        return (f * span).astype(np.float32)

    def screen_alpha(self, t):
        """How much of the real flower screen is still there (H,W)."""
        return 1 - smoothstep(self.delay_field + 0.12, self.delay_field + 0.42, t)

    def flight(self, t):
        tau = np.maximum(0.0, t - self.d_delay)[:, None]
        tau0 = 0.95
        f = tau0 * (1 - np.exp(-tau / tau0))
        wob = np.stack([np.sin(self.phase + t * 2.1), np.cos(self.phase * 1.3 + t * 1.7)], 1) * 28 * np.minimum(1, tau)
        drift = np.array([22.0, -30.0], np.float32) * tau
        pos = self.s_pos + self.vel * f + wob + drift
        # the whole cloud slowly turns, so it never looks frozen
        ang = 0.22 * tau[:, 0]
        c = np.array([W / 2, H / 2], np.float32)
        v = pos - c
        ca, sa = np.cos(ang), np.sin(ang)
        pos = c + np.stack([v[:, 0] * ca - v[:, 1] * sa, v[:, 0] * sa + v[:, 1] * ca], 1)
        k = smoothstep(0.0, 0.5, tau[:, 0])
        size = self.s_size * (1 - k) + self.f_size * k
        rot = self.rot0 + self.spin * tau[:, 0]
        tw = 1 + 0.35 * np.sin(self.phase * 3 + t * 7.0) * smoothstep(0.0, 0.4, tau[:, 0])
        col = self.s_col * tw[:, None]
        return pos, size, rot, col, tau[:, 0] > 0

    def state(self, t_dis, t_asm=None, melt=0.0):
        """t_dis: seconds since the dissolve started; t_asm: seconds since assembly started."""
        nf = self.nf
        pos, size, rot, col, live = self.flight(t_dis)
        e = np.zeros(nf, np.float32)
        if t_asm is not None:
            e = ease_io((t_asm - self.a_delay) / 2.5).astype(np.float32)
            d = self.t_pos[:nf] - pos
            nrm = np.linalg.norm(d, axis=1, keepdims=True) + 1e-6
            perp = np.stack([-d[:, 1], d[:, 0]], 1) / nrm
            pos = pos + d * e[:, None] + perp * (self.curl * np.sin(np.pi * e))[:, None]
            size = size * (1 - e) + self.t_size[:nf] * e
            dr = (self.t_rot[:nf] - rot + 180) % 360 - 180
            rot = rot + dr * e
            ec = (e ** 0.7)[:, None]
            col = col * (1 - ec) + self.t_col[:nf] * ec
            live = live | (e > 0)
            # settlers
            p = clamp01((t_asm - self.st_delay) / 0.75)
            q = ease_out(p).astype(np.float32)
            sp = self.t_pos[nf:] + self.st_off * (1 - q)[:, None]
            pop = 1 + 3.2 * (p - 1) ** 3 + 2.2 * (p - 1) ** 2  # ease-out-back: pops slightly past full size
            ssz = self.t_size[nf:] * np.clip(pop, 0, None)
            srot = self.t_rot[nf:] + self.st_spin * (1 - q)
            sparkle = 1 + 0.9 * (1 - q)
            scol = self.t_col[nf:] * sparkle[:, None] + 40 * (1 - q)[:, None]
            pos = np.concatenate([pos, sp]); size = np.concatenate([size, ssz]); rot = np.concatenate([rot, srot])
            col = np.concatenate([col, scol]); live = np.concatenate([live, p > 0])
            e = np.concatenate([e, q])
        if melt > 0:
            size = size * (1 - 0.45 * melt)
        return pos, size, rot, col, live, e

    def render(self, pos, size, rot, col, live):
        idx = np.nonzero(live)[0]
        return self.renderer.render(pos[idx], size[idx], rot[idx], self.kind[idx], col[idx])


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
    hsv[..., 1] = np.clip(hsv[..., 1] * 1.08, 0, 1)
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
        self.vig = (1 - 0.38 * np.clip(r2 / 2, 0, 1) ** 1.2)[..., None].astype(np.float32)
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
    ap.add_argument("--command", default="python3 dream.py --photo her.jpg --style bloom")
    ap.add_argument("--dream", default="I had a dream", help="the line written on the black screen")
    ap.add_argument("--hook", default="", help="optional caption during the typing")
    ap.add_argument("--payoff", default="", help="optional caption over the final picture")
    ap.add_argument("--focus", help="X,Y,RX,RY ellipse in original photo pixels: gets the finest shapes")
    ap.add_argument("--crop-x", type=float, default=0.5, help="horizontal centre of the 9:16 crop (0..1)")
    ap.add_argument("--final", choices=["photo", "oil"], default="photo")
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--crf", type=int, default=18)
    ap.add_argument("--audio")
    ap.add_argument("--range", help="A,B seconds: render only this part (previews)")
    ap.add_argument("--stills", help="comma list of seconds: save PNGs instead of a video")
    a = ap.parse_args()
    fps = a.fps

    # ---- timeline (seconds)
    T_CRT = 4.5
    T_BLACK = T_CRT + 0.45
    T_TXT = 5.5
    TXT_DUR = 1.9
    T_SWEEP = T_TXT + TXT_DUR + 0.35
    T_TXT_OUT = 8.5
    T_BLOOM = T_TXT_OUT + 0.55
    print("growing the garden...")
    garden = flowers.Garden(W, H)
    T_HOLD = T_BLOOM + garden.duration
    T_DIS = T_HOLD + 0.55
    T_ASM = T_DIS + 1.7
    T_LAND = T_ASM + 4.35
    T_MELT = T_LAND + 0.45
    T_FINAL = T_MELT + 1.3
    T_END = T_FINAL + 3.6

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
    under = cv2.GaussianBlur(final_f, (0, 0), 7)

    cmd = a.command
    ctimes = typing_schedule(cmd)
    t_enter = ctimes[-1] + 0.25
    boot = ["loading photo... 1 face found",
            "growing 120 flowers...",
            "> painting her with hearts, stars & leaves"]
    dream = DreamText(a.dream)
    center = np.array([W / 2, H / 2], np.float32)
    swarm = None
    flower_full = None

    def t_asm_ok(t):
        return t >= T_ASM

    def garden_zoom(tb):
        return 1.0 + 0.045 * float(ease_io(tb / max(1e-3, garden.duration)))

    def frame_at(t):
        nonlocal swarm, flower_full
        payoff_a = 0.0
        if t < T_CRT:
            n = int((ctimes <= t).sum())
            enter = t > t_enter
            k = int(np.clip((t - t_enter - 0.1) / 0.14 + 1, 0, len(boot))) if enter else 0
            panel = terminal_panel(cmd, n, enter, boot[:k], int(t * 2.2) % 2 == 0)
            fr = place_panel(panel, 0.98 + 0.03 * t / T_CRT)
            cap = (a.hook, 1.0)
        elif t < T_BLACK:
            panel = terminal_panel(cmd, len(cmd), True, boot, False)
            fr = crt_off(place_panel(panel, 1.01), (t - T_CRT) / (T_BLACK - T_CRT))
            cap = (a.hook, max(0.0, 1 - (t - T_CRT) / 0.2))
        elif t < T_TXT:
            fr = np.zeros((H, W, 3), np.float32)
            fr[:] = (6, 5, 5)
            cap = ("", 0)
        elif t < T_TXT_OUT:
            lt = t - T_TXT
            sw = t - T_SWEEP if t >= T_SWEEP else None
            fr = dream.write(lt, TXT_DUR, sw)
            fr = zoom_frame(fr, 1.0 + 0.03 * (t - T_TXT) / (T_TXT_OUT - T_TXT))
            fr += 6
            cap = ("", 0)
        elif t < T_DIS:
            tb = t - T_BLOOM
            if tb > 0:
                amb = 1.0 - smoothstep(T_HOLD, T_DIS, t)
                fr = garden.frame(tb, ambient=amb).astype(np.float32)
                # warm light behind the hero while the screen is still dark
                lg = 0.3 * smoothstep(0.0, 0.4, tb) * (1 - smoothstep(0.6, 2.6, tb))
                if lg > 0:
                    add_glow(fr, center[None], np.array([lg]), (110, 190, 255), core=90, halo=200, gain=1.0)
                fr = zoom_frame(fr, garden_zoom(tb))
            else:
                fr = np.zeros((H, W, 3), np.float32)
                fr[:] = (9, 8, 10)
            if t < T_TXT_OUT + 1.6:
                z = 1.03
                over = zoom_frame(dream.dissolve(t - T_TXT_OUT, center), z)
                fr = fr + over
            cap = ("", 0)
        else:
            if swarm is None:
                print("crystallising the bouquet into shapes...")
                flower_full = zoom_frame(garden.base(garden.duration + 1), garden_zoom(garden.duration))
                swarm = Swarm(flower_full, final, focus)
                print(f"  {swarm.n:,} hearts / stars / leaves")
            td = t - T_DIS
            ta = t - T_ASM if t >= T_ASM else None
            melt = float(smoothstep(T_MELT, T_FINAL, t))
            if t < T_FINAL:
                pos, size, rot, col, live, e = swarm.state(td, ta, melt)
                lay = swarm.render(pos, size, rot, col, live).astype(np.float32)
                al = lay[..., 3:4] / 255
                rgb = lay[..., :3]
                landed = float(e.mean()) if t_asm_ok(t) else 0.0
                # light sweep across the finished mosaic
                if t > T_LAND - 0.2:
                    q = (t - (T_LAND - 0.2)) / 0.9
                    xs = np.arange(W, dtype=np.float32)[None, :]
                    ys = np.arange(H, dtype=np.float32)[:, None]
                    sx = -400 + (W + H * 0.5 + 800) * q
                    band = np.exp(-(((xs + ys * 0.5) - sx) / 110.0) ** 2)[..., None]
                    rgb = rgb * (1 + 0.6 * band)
                fr = np.zeros((H, W, 3), np.float32)
                fr[:] = (8, 7, 8)
                if td < 2.0:  # the real flower screen, peeling away along the wind front
                    sa = swarm.screen_alpha(td)[..., None]
                    fr = fr * (1 - sa) + flower_full * sa
                # the picture glows through as the shapes land, then takes over in the melt
                ua = 0.45 * smoothstep(0.45, 1.0, landed) * (1 - melt)
                fr = fr * (1 - ua) + under * ua
                fr = fr * (1 - melt) + final_f * melt
                k = 1 - melt
                fr = fr * (1 - al * k) + rgb * k
                gs = 0.55 * (1 - landed) ** 1.5 + 0.08 * k
                if gs > 0.01:  # glow from the shapes only
                    small = cv2.resize(rgb, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
                    fr += cv2.resize(cv2.GaussianBlur(small, (0, 0), 4), (W, H)) * gs
            else:
                lt = t - T_FINAL
                fr = zoom_frame(final_f, 1.0 + 0.06 * float(ease_io(lt / (T_END - T_FINAL))), cy=H * 0.42)
                fr = floaters(fr, lt, swarm)
                payoff_a = float(smoothstep(0.4, 1.2, lt))
            cap = (a.payoff, payoff_a)
        return fr, cap

    rng_f = np.random.default_rng(99)
    FL = dict(x=rng_f.uniform(60, W - 60, 46), y0=rng_f.uniform(H * 0.55, H * 1.1, 46),
              sp=rng_f.uniform(60, 150, 46), s=rng_f.uniform(12, 26, 46), k=rng_f.choice(3, 46, p=[0.6, 0.3, 0.1]),
              ph=rng_f.uniform(0, 6.28, 46), st=rng_f.uniform(0, 1.8, 46))
    PINKGOLD = np.array([[150, 110, 240], [110, 190, 245], [180, 150, 250], [120, 220, 255]], np.float32)

    def floaters(fr, lt, sw):
        """A few hearts/stars drifting up over the final picture."""
        age = lt - FL["st"]
        on = age > 0
        if not on.any():
            return fr
        x = FL["x"] + 30 * np.sin(FL["ph"] + lt * 1.4)
        y = FL["y0"] - FL["sp"] * np.maximum(age, 0)
        pos = np.stack([x, y], 1)[on]
        lay = sw.renderer.render(pos, FL["s"][on], 15 * np.sin(FL["ph"][on] + lt), FL["k"][on],
                                 PINKGOLD[np.arange(46)[on] % 4]).astype(np.float32)
        al = lay[..., 3:4] / 255 * 0.85
        fade = smoothstep(0.0, 0.6, lt)
        out = fr * (1 - al * fade) + lay[..., :3] * 0.85 * fade
        small = cv2.resize(lay[..., :3], (W // 4, H // 4), interpolation=cv2.INTER_AREA)
        return out + cv2.resize(cv2.GaussianBlur(small, (0, 0), 3), (W, H)) * 0.7 * fade

    look = PhoneLook()
    t0, t1 = 0.0, T_END
    if a.range:
        t0, t1 = [float(v) for v in a.range.split(",")]
    print(f"timeline: bloom {T_BLOOM:.2f}  dissolve {T_DIS:.2f}  assemble {T_ASM:.2f}  melt {T_MELT:.2f}"
          f"  end {T_END:.2f}")

    if a.stills:
        os.makedirs(os.path.splitext(a.out)[0] + "_stills", exist_ok=True)
        times = sorted(float(v) for v in a.stills.split(","))
        # run the garden forward in order so its cache is valid
        for t in times:
            fr, cap = frame_at(t)
            u8 = look(fr, t)
            u8 = caption(u8, cap[0], alpha=cap[1])
            p = os.path.join(os.path.splitext(a.out)[0] + "_stills", f"t{t:05.2f}.png")
            cv2.imwrite(p, u8)
            print("saved", p)
        return

    ffcmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "bgr24",
             "-s", f"{W}x{H}", "-r", str(fps), "-i", "-"]
    if a.audio:
        ffcmd += ["-i", a.audio, "-shortest", "-c:a", "aac", "-b:a", "192k"]
    ffcmd += ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", str(a.crf), "-preset", "slow",
              "-profile:v", "high", "-movflags", "+faststart", a.out]
    ff = subprocess.Popen(ffcmd, stdin=subprocess.PIPE)
    i0, i1 = int(round(t0 * fps)), int(round(t1 * fps))
    for i in range(i0, i1):
        t = i / fps
        fr, cap = frame_at(t)
        u8 = look(fr, t)
        u8 = caption(u8, cap[0], alpha=cap[1])
        ff.stdin.write(u8.tobytes())
        if i % 30 == 0:
            print(f"  {t:5.1f}s / {t1:.1f}s", flush=True)
    ff.stdin.close()
    ff.wait()
    print("saved", a.out)


if __name__ == "__main__":
    main()
