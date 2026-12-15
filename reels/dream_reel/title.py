"""
title.py - the "I had a dream" title card, film-title style.

  I  H A D  A            small tracked caps (Tenor Sans), letters resolve from blur, tracking tightens
    dream                big Instrument Serif Italic in warm gold; each letter rises out of a blur,
                         a light sheen sweeps across, star glints catch on the letters
  then "dream" turns to gold dust that drifts on a curl-noise wind into the centre of the screen.
"""
import math
import os

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

import fx

W, H = 1080, 1920
HERE = os.path.dirname(os.path.abspath(__file__))
SERIF_IT = os.path.join(HERE, "fonts", "InstrumentSerif-Italic.ttf")
CAPS = os.path.join(HERE, "fonts", "TenorSans-Regular.ttf")


def _ease_out(x):
    x = float(np.clip(x, 0, 1))
    return 1 - (1 - x) ** 3


def _ease_back(x, s=1.4):
    x = float(np.clip(x, 0, 1)) - 1
    return 1 + (s + 1) * x ** 3 + s * x ** 2


def _glyph_masks(text, fnt, origin_x, baseline_y, tracking=0.0):
    """Per-letter masks (crop, x0, y0) laid out with extra tracking (px)."""
    out = []
    x = origin_x
    for ch in text:
        adv = fnt.getlength(ch)
        if ch != " ":
            bb = fnt.getbbox(ch)
            pad = 60
            w, h = int(bb[2] - bb[0] + 2 * pad), int(bb[3] - bb[1] + 2 * pad)
            im = Image.new("L", (w, h), 0)
            ImageDraw.Draw(im).text((pad - bb[0], pad - bb[1]), ch, font=fnt, fill=255)
            out.append((np.array(im, np.float32) / 255.0, x + bb[0] - pad, baseline_y + bb[1] - pad, ch))
        x += (adv + tracking) if ch != " " else adv * 0.9 + tracking * 0.35
    return out, x - tracking - origin_x


class TitleCard:
    def __init__(self, top="I HAD A", word="dream", cy=H * 0.43, seed=8):
        rng = np.random.default_rng(seed)
        self.fw = ImageFont.truetype(SERIF_IT, 330)
        self.fc = ImageFont.truetype(CAPS, 50)
        # measure word -> centre it
        _, ww = _glyph_masks(word, self.fw, 0, 0)
        asc = self.fw.getbbox("d")[1]
        self.word_base = cy + 40
        self.word, _ = _glyph_masks(word, self.fw, (W - ww) / 2 - 10, self.word_base - 0)
        trk = 50 * 0.55
        _, cw = _glyph_masks(top, self.fc, 0, 0, trk)
        self.caps_y = cy - 70
        self.caps_final = _glyph_masks(top, self.fc, (W - cw) / 2, self.caps_y, trk)[0]
        _, cw2 = _glyph_masks(top, self.fc, 0, 0, trk * 2.4)
        self.caps_wide = _glyph_masks(top, self.fc, (W - cw2) / 2, self.caps_y, trk * 2.4)[0]
        # full word mask (for gradient, dust and glints)
        self.word_mask = np.zeros((H, W), np.float32)
        for m, x0, y0, _ in self.word:
            self._stamp(self.word_mask, m, x0, y0, 1.0)
        ys, xs = np.nonzero(self.word_mask > 0.5)
        self.bx0, self.bx1, self.by0, self.by1 = xs.min(), xs.max(), ys.min(), ys.max()
        gy = np.clip((np.arange(H) - self.by0) / max(1, self.by1 - self.by0), 0, 1)[:, None, None]
        top_c = np.array([205, 238, 255], np.float32)    # champagne (BGR)
        mid_c = np.array([110, 200, 248], np.float32)    # gold
        bot_c = np.array([70, 140, 220], np.float32)     # deep amber
        self.gold = np.where(gy < 0.5, top_c * (1 - gy * 2) + mid_c * gy * 2, mid_c * (2 - gy * 2) + bot_c * (gy * 2 - 1))
        # glint anchors: top-most ink points of a few letters
        self.glints = []
        for m, x0, y0, ch in self.word:
            yy, xx = np.nonzero(m > 0.6)
            i = np.argmin(yy - 0.3 * xx)
            self.glints.append((x0 + xx[i], y0 + yy[i]))
        # dust particles sampled from the word
        k = rng.choice(len(xs), min(5000, len(xs)), replace=False)
        self.dp = np.stack([xs[k], ys[k]], 1).astype(np.float32)
        self.d_delay = ((self.dp[:, 0] - self.bx0) / (self.bx1 - self.bx0)) * 0.45 + rng.uniform(0, 0.25, len(k))
        self.d_int = rng.uniform(0.25, 0.75, len(k)).astype(np.float32)
        self.d_seed = rng.uniform(0, 1, len(k)).astype(np.float32)
        self.bokeh = fx.Bokeh(n=14, seed=12, palette=((60, 120, 200), (90, 150, 230), (120, 110, 210)))

    @staticmethod
    def _stamp(dst, m, x0, y0, a):
        x0, y0 = int(round(x0)), int(round(y0))
        h, w = m.shape
        xs, ys, xe, ye = max(0, x0), max(0, y0), min(dst.shape[1], x0 + w), min(dst.shape[0], y0 + h)
        if xe > xs and ye > ys:
            dst[ys:ye, xs:xe] = np.maximum(dst[ys:ye, xs:xe], m[ys - y0:ye - y0, xs - x0:xe - x0] * a)

    # ------------------------------------------------------------------
    def frame(self, t, out_t=None):
        """t: seconds since the card started. out_t: seconds since 'dream' began to turn to dust."""
        img = np.zeros((H, W, 3), np.float32)
        img[:] = (5, 4, 4)
        # deep background: faint drifting gold bokeh
        img = self.bokeh.apply(img, t + 3, 0.09 * fx.smooth(0.0, 1.5, t))
        # --- caps line: blur -> sharp, tracking tightens, letters staggered
        caps = np.zeros((H, W), np.float32)
        n = len(self.caps_final)
        for i, ((m, xf, yf, _), (_, xw, _, _)) in enumerate(zip(self.caps_final, self.caps_wide)):
            p = np.clip((t - 0.1 - i * 0.07) / 1.1, 0, 1)
            e = _ease_out(p)
            x = xw + (xf - xw) * _ease_out(np.clip((t - 0.1) / 2.2, 0, 1))
            sig = 8 * (1 - e) + 0.01
            mm = cv2.GaussianBlur(m, (0, 0), sig) if sig > 0.3 else m
            self._stamp(caps, mm, x, yf, e)
        if out_t is not None:
            caps *= 1 - fx.smooth(0.0, 0.6, out_t)
        img += caps[..., None] * np.array([215, 228, 240], np.float32) * 0.92
        # --- the word: letters rise out of a blur, staggered
        word = np.zeros((H, W), np.float32)
        for i, (m, x0, y0, _) in enumerate(self.word):
            p = np.clip((t - 0.55 - i * 0.13) / 1.15, 0, 1)
            e = _ease_out(p)
            rise = 46 * (1 - _ease_back(p, 1.2))
            sig = 14 * (1 - e) ** 1.5 + 0.01
            mm = cv2.GaussianBlur(m, (0, 0), sig) if sig > 0.3 else m
            self._stamp(word, mm, x0, y0 + rise, e)
        dust_fade = 1.0
        if out_t is not None:
            xs = np.arange(W, dtype=np.float32)
            front = self.bx0 - 60 + (self.bx1 - self.bx0 + 160) * np.clip(out_t / 0.9, 0, 1)
            word *= fx.smooth(front - 40, front + 40, xs)[None, :]  # letters burn away left -> right
            dust_fade = 0.0
        # soft glow under the gold
        glow = cv2.resize(cv2.GaussianBlur(cv2.resize(word, (W // 4, H // 4)), (0, 0), 6), (W, H))
        img += glow[..., None] * np.array([40, 110, 210], np.float32) * 0.9
        col = self.gold
        # sheen sweep (one pass) + continuous subtle shimmer
        sh_t = t - 2.35
        if sh_t > 0:
            xs = np.arange(W, dtype=np.float32)[None, :]
            ys = np.arange(H, dtype=np.float32)[:, None]
            sx = self.bx0 - 300 + (self.bx1 - self.bx0 + 600) * np.clip(sh_t / 1.1, 0, 1)
            band = np.exp(-(((xs + (ys - self.by0) * 0.35) - sx) / 55.0) ** 2)[..., None]
            col = col * (1 + 0.75 * band)
        img = img * (1 - word[..., None]) + col * word[..., None]
        # glints on the letters
        for i, (gx, gy) in enumerate(self.glints):
            k = math.exp(-((t - (2.5 + i * 0.16)) / 0.18) ** 2)
            if i == 0:
                k += 0.8 * math.exp(-((t - 3.6) / 0.25) ** 2)
            if k > 0.02 and out_t is None:
                fx.add_glints(img, [(gx, gy)], [150 * (0.6 + 0.4 * k)], [k * 230], color=(0.85, 0.95, 1.0))
        return img, dust_fade

    def dust(self, img, out_t, center):
        """Gold dust peeling off 'dream' and swirling into `center`. out_t seconds since start."""
        p = np.clip((out_t - self.d_delay) / 1.5, 0, 1)
        live = (out_t > self.d_delay) & (p < 1)
        if not live.any():
            return img
        pp = p[live][:, None]
        src = self.dp[live]
        # first lift and drift on the curl wind, then spiral into the centre
        drift = fx.curl(src, out_t, scale=1 / 180, speed=0.8, seed=2) * 120 * np.sin(np.pi * np.minimum(pp, 0.7) / 0.7)
        lift = np.array([0, -60], np.float32) * pp
        e = (pp ** 2.2)
        v = src - center
        ang = 2.6 * e[:, 0]
        ca, sa = np.cos(ang), np.sin(ang)
        rv = np.stack([v[:, 0] * ca - v[:, 1] * sa, v[:, 0] * sa + v[:, 1] * ca], 1)
        pos = (src + drift + lift) * (1 - e) + (center + rv * (1 - e)) * e
        inten = self.d_int[live] * np.sin(np.pi * np.clip(pp[:, 0] * 1.05, 0, 1)) ** 0.6 * 1.3
        _dots(img, pos, inten, (120, 205, 255))
        return img


def _dots(img, pts, inten, color):
    acc = np.zeros((H, W), np.float32)
    x = np.round(pts[:, 0]).astype(int)
    y = np.round(pts[:, 1]).astype(int)
    ok = (x >= 1) & (y >= 1) & (x < W - 1) & (y < H - 1)
    np.add.at(acc, (y[ok], x[ok]), inten[ok])
    core = cv2.GaussianBlur(acc, (0, 0), 1.0) * 6.0
    halo = cv2.resize(cv2.GaussianBlur(cv2.resize(acc, (W // 4, H // 4), interpolation=cv2.INTER_AREA) * 16, (0, 0), 2.0),
                      (W, H)) * 1.2
    img += np.clip(core + halo, 0, 3)[..., None] * np.array(color, np.float32)
    return img
