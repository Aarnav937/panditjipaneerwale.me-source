"""
fx.py - cinematic post effects for 1080x1920 float32 BGR frames (0..255 range, may exceed 255).

Everything heavy runs at 1/4 or 1/8 resolution and is upsampled, so a full stack of effects
costs ~0.1-0.3 s per frame on a laptop CPU.

  bloom()            multi-scale highlight glow (pyramid of thresholded blurs)
  streaks()          anamorphic horizontal lens streaks from the brightest points
  chroma()           radial chromatic aberration (R/B channels scaled around the centre)
  glitch()           RGB split + horizontal slice displacement + scanlines + block noise
  god_rays()         volumetric light: radial blur of highlights toward a light source
  shockwave()        expanding ring that refracts the image (remap) with an RGB fringe
  LightLeaks         drifting warm film light leaks (screen blend)
  Bokeh              out-of-focus discs drifting in front of the lens
  flare()            lens flare ghosts along the light->centre axis + starburst
  glint_sprite()     4/6-point star glint sprite (cached), add_glints() to scatter them
  curl()             2-D curl-noise velocity field (divergence-free swirls) for particles
"""
import math

import cv2
import numpy as np

W, H = 1080, 1920


def _s(x):
    return float(np.clip(x, 0.0, 1.0))


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------------ bloom / streaks
def _lum(img):
    return img[..., 0:1] * 0.11 + img[..., 1:2] * 0.59 + img[..., 2:3] * 0.30


def bloom(img, strength=0.35, thresh=190.0, knee=50.0, tint=(1.0, 1.0, 1.0)):
    """Highlights above `thresh` luminance (soft knee) glow at 4 scales. Weights are normalised,
    so strength is roughly 'fraction of the highlight added back as glow'."""
    if strength <= 0:
        return img
    small = cv2.resize(img, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    lum = _lum(small)
    k = np.clip((lum - thresh + knee) / (2 * knee), 0, 1)
    hi = small * (k * k)
    acc = np.zeros_like(hi)
    cur = hi
    wsum = 0.0
    for wgt in (1.0, 0.85, 0.7, 0.55):
        acc += cv2.resize(cv2.GaussianBlur(cur, (0, 0), 2.0), (W // 4, H // 4)) * wgt
        wsum += wgt
        cur = cv2.resize(cur, (max(1, cur.shape[1] // 2), max(1, cur.shape[0] // 2)), interpolation=cv2.INTER_AREA)
    acc *= np.array(tint, np.float32) / wsum
    return img + cv2.resize(acc, (W, H), interpolation=cv2.INTER_LINEAR) * strength


def streaks(img, strength=0.35, thresh=225.0, color=(255, 190, 150), length=0.3):
    """Anamorphic streaks from point-like highlights only (high-pass), soft-compressed."""
    if strength <= 0:
        return img
    small = cv2.resize(img, (W // 8, H // 8), interpolation=cv2.INTER_AREA)
    lum = _lum(small)[..., 0]
    hp = lum - cv2.GaussianBlur(lum, (0, 0), 3)
    hi = np.clip(hp - 12, 0, None) * (lum > thresh)
    sig = W // 8 * length
    st = cv2.GaussianBlur(hi, (0, 0), sigmaX=sig, sigmaY=0.7) * 30.0
    st = 120 * np.tanh(st / 120)
    st = cv2.resize(st, (W, H), interpolation=cv2.INTER_LINEAR)
    return img + st[..., None] * (np.array(color, np.float32) / 255.0) * strength


# ------------------------------------------------------------------ chroma / glitch
def chroma(img, amount=0.004, cx=W / 2, cy=H / 2):
    """Radial chromatic aberration: red scaled out, blue scaled in."""
    if amount <= 1e-5:
        return img
    out = img.copy()
    for ch, k in ((2, 1 + amount), (0, 1 - amount)):
        M = np.float32([[k, 0, cx * (1 - k)], [0, k, cy * (1 - k)]])
        out[..., ch] = cv2.warpAffine(img[..., ch], M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    return out


def glitch(img, amount, seed):
    """Digital glitch. amount 0..1. seed changes the pattern (use frame index)."""
    if amount <= 0.01:
        return img
    rng = np.random.default_rng(seed)
    out = img.copy()
    # RGB split
    dx = int(rng.integers(8, 34) * amount)
    if dx:
        out[..., 2] = np.roll(img[..., 2], dx, axis=1)
        out[..., 0] = np.roll(img[..., 0], -dx, axis=1)
    # horizontal slice displacement
    for _ in range(int(4 + 18 * amount)):
        h = int(rng.integers(6, 90))
        y = int(rng.integers(0, H - h))
        sh = int(rng.normal(0, 90 * amount))
        out[y:y + h] = np.roll(out[y:y + h], sh, axis=1)
        if rng.random() < 0.35:  # colour-shifted slice
            out[y:y + h] *= np.array(rng.choice([[1.4, 0.6, 1.4], [0.5, 1.3, 1.5], [1.6, 1.2, 0.5]]), np.float32)
    # blocky noise squares
    for _ in range(int(10 * amount)):
        bw, bh = int(rng.integers(20, 160)), int(rng.integers(8, 40))
        x, y = int(rng.integers(0, W - bw)), int(rng.integers(0, H - bh))
        out[y:y + bh, x:x + bw] = rng.uniform(0, 255, 3).astype(np.float32) * rng.uniform(0.3, 1.0)
    # scanlines
    out[::3] *= 1 - 0.35 * amount
    return out


# ------------------------------------------------------------------ god rays
def god_rays(img, src_xy, strength=0.6, decay=0.94, samples=28, thresh=120.0, tint=(0.75, 0.9, 1.0), mask=None):
    """Radial blur of highlights toward src_xy (screen px). Works at 1/4 res."""
    if strength <= 0:
        return img
    sw, sh = W // 4, H // 4
    small = cv2.resize(img, (sw, sh), interpolation=cv2.INTER_AREA)
    lum = _lum(small)
    occ = small * np.clip((lum - thresh) / 60.0, 0, 1)
    if mask is not None:
        occ = occ * mask
    cx, cy = src_xy[0] / 4, src_xy[1] / 4
    acc = np.zeros_like(occ)
    wgt = 1.0
    for i in range(samples):
        sc = 1.0 - i * 0.022
        M = np.float32([[sc, 0, cx * (1 - sc)], [0, sc, cy * (1 - sc)]])
        acc += cv2.warpAffine(occ, M, (sw, sh), flags=cv2.INTER_LINEAR) * wgt
        wgt *= decay
    acc *= strength / samples * 3.0
    acc = cv2.GaussianBlur(acc, (0, 0), 1.5) * np.array(tint, np.float32)
    return img + cv2.resize(acc, (W, H), interpolation=cv2.INTER_LINEAR)


# ------------------------------------------------------------------ shockwave
_YY, _XX = None, None


def _grid():
    global _YY, _XX
    if _YY is None:
        _YY, _XX = np.mgrid[0:H, 0:W].astype(np.float32)
    return _YY, _XX


def shockwave(img, center, radius, width=90.0, amp=40.0, fringe=0.5):
    """Refracting ring at `radius` px from center. Returns warped img + bright rim."""
    if amp <= 0.1:
        return img
    yy, xx = _grid()
    dx, dy = xx - center[0], yy - center[1]
    r = np.sqrt(dx * dx + dy * dy) + 1e-3
    d = (r - radius) / width
    prof = np.exp(-d * d * 2.0) * d * (-2.2)  # derivative-of-gaussian push
    off = amp * prof
    ux, uy = dx / r, dy / r
    mx, my = xx - ux * off, yy - uy * off
    out = np.empty_like(img)
    for ch, f in ((0, 1 - 0.04 * fringe), (1, 1.0), (2, 1 + 0.04 * fringe)):
        out[..., ch] = cv2.remap(img[..., ch], xx - ux * off * f * 1.0 + (mx - xx) * 0, my if ch == 1 else yy - uy * off * f,
                                 cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    rim = np.exp(-d * d * 3.0)[..., None]
    return out + rim * (amp / 40.0) * np.array([60, 50, 45], np.float32)


# ------------------------------------------------------------------ light leaks / bokeh
class LightLeaks:
    """Soft warm blobs drifting over the frame (film light leak). Add with screen blend."""

    def __init__(self, seed=3, n=4, palette=((40, 120, 255), (90, 60, 255), (30, 170, 255), (160, 80, 255))):
        rng = np.random.default_rng(seed)
        self.p = rng.uniform(0, 2 * np.pi, (n, 4))
        self.r = rng.uniform(0.35, 0.65, n)
        self.col = np.array([palette[i % len(palette)] for i in range(n)], np.float32)
        self.sw, self.sh = 54, 96
        yy, xx = np.mgrid[0:self.sh, 0:self.sw].astype(np.float32)
        self.xx, self.yy = xx / self.sw, yy / self.sh

    def layer(self, t, strength=1.0):
        acc = np.zeros((self.sh, self.sw, 3), np.float32)
        for i in range(len(self.r)):
            px = 0.5 + 0.75 * math.sin(self.p[i, 0] + t * 0.23 * (1 + i * 0.13))
            py = 0.5 + 0.6 * math.sin(self.p[i, 1] + t * 0.17 * (1 + i * 0.11))
            d2 = ((self.xx - px) / self.r[i]) ** 2 + ((self.yy - py) / (self.r[i] * 0.8)) ** 2
            acc += np.exp(-d2 * 2.2)[..., None] * self.col[i] * (0.6 + 0.4 * math.sin(self.p[i, 2] + t * 0.7))
        return cv2.resize(acc, (W, H), interpolation=cv2.INTER_CUBIC) * strength

    def apply(self, img, t, strength=0.35):
        if strength <= 0:
            return img
        L = self.layer(t, strength)
        a = np.clip(img / 255.0, 0, 1)
        return img + L * (1 - a)  # screen-like: brightens darks more than highlights


class Bokeh:
    """Out-of-focus discs (soft rim, slightly hexagonal feel) drifting slowly."""

    def __init__(self, n=26, seed=5, palette=((120, 170, 255), (200, 140, 255), (110, 220, 255), (255, 200, 230))):
        rng = np.random.default_rng(seed)
        self.x = rng.uniform(0, W, n)
        self.y = rng.uniform(0, H, n)
        self.r = rng.uniform(18, 70, n)
        self.vx = rng.uniform(-8, 8, n)
        self.vy = rng.uniform(-26, -6, n)
        self.ph = rng.uniform(0, 6.28, n)
        self.col = np.array([palette[i % len(palette)] for i in range(n)], np.float32)
        self.cache = {}

    def _disc(self, r):
        r = int(r)
        if r not in self.cache:
            s = 2 * r + 9
            yy, xx = np.mgrid[0:s, 0:s].astype(np.float32) - s / 2
            d = np.sqrt(xx * xx + yy * yy) / r
            body = np.clip((1.0 - d) * r / 2.5, 0, 1)
            rim = np.exp(-((d - 0.93) / 0.07) ** 2) * 0.6
            self.cache[r] = ((body * 0.35 + rim) * (body > 0) + rim * (body <= 0))[..., None].astype(np.float32)
        return self.cache[r]

    def apply(self, img, t, strength=1.0):
        if strength <= 0.01:
            return img
        sw, sh = W // 2, H // 2
        acc = np.zeros((sh, sw, 3), np.float32)
        for i in range(len(self.x)):
            x = (self.x[i] + self.vx[i] * t) % (W + 200) - 100
            y = (self.y[i] + self.vy[i] * t) % (H + 200) - 100
            tw = 0.55 + 0.45 * math.sin(self.ph[i] + t * 0.9)
            d = self._disc(self.r[i] / 2)
            s = d.shape[0]
            x0, y0 = int(x / 2 - s / 2), int(y / 2 - s / 2)
            xs, ys, xe, ye = max(0, x0), max(0, y0), min(sw, x0 + s), min(sh, y0 + s)
            if xe <= xs or ye <= ys:
                continue
            acc[ys:ye, xs:xe] += d[ys - y0:ye - y0, xs - x0:xe - x0] * self.col[i] * tw
        return img + cv2.resize(acc, (W, H), interpolation=cv2.INTER_LINEAR) * strength


# ------------------------------------------------------------------ flare / glints
def flare(img, light_xy, strength=1.0, color=(150, 200, 255)):
    """Lens flare: soft core, ghosts mirrored through the centre, faint halo ring."""
    if strength <= 0.01:
        return img
    sw, sh = W // 4, H // 4
    acc = np.zeros((sh, sw, 3), np.float32)
    lx, ly = light_xy[0] / 4, light_xy[1] / 4
    cx, cy = sw / 2, sh / 2
    vx, vy = cx - lx, cy - ly
    col = np.array(color, np.float32)
    cv2.circle(acc, (int(lx), int(ly)), 6, tuple(float(c) for c in col * 1.0), -1, cv2.LINE_AA)
    ghosts = ((0.5, 5, (0.4, 0.8, 1.0)), (0.9, 10, (1.0, 0.6, 0.8)), (1.3, 3, (0.6, 1.0, 0.7)),
              (1.6, 16, (0.9, 0.7, 1.0)), (2.1, 7, (1.0, 0.9, 0.6)))
    g = np.zeros_like(acc)
    for k, r, c in ghosts:
        p = (int(lx + vx * k), int(ly + vy * k))
        cv2.circle(g, p, r, tuple(float(v) for v in np.array(c) * 80), -1, cv2.LINE_AA)
    cv2.circle(g, (int(cx + vx * 0.0), int(cy)), int(min(sw, sh) * 0.42), (40, 35, 30), 2, cv2.LINE_AA)
    acc = cv2.GaussianBlur(acc, (0, 0), 6) * 4 + cv2.GaussianBlur(g, (0, 0), 1.6)
    return img + cv2.resize(acc, (W, H), interpolation=cv2.INTER_LINEAR) * strength


_GLINT = {}


def glint_sprite(size, points=4):
    """Starburst glint, float32 (s,s) intensity 0..1."""
    key = (int(size), points)
    if key not in _GLINT:
        s = int(size) | 1
        yy, xx = np.mgrid[0:s, 0:s].astype(np.float32) - s // 2
        r = np.sqrt(xx * xx + yy * yy) + 1e-3
        a = np.arctan2(yy, xx)
        rays = np.abs(np.cos(a * points / 2)) ** 60
        g = rays * np.clip(1 - r / (s / 2), 0, 1) ** 1.5 + np.exp(-(r / (s * 0.06)) ** 2) * 1.2
        if points == 4:  # thinner diagonal rays
            g += 0.35 * np.abs(np.cos(a * 2 + np.pi / 2)) ** 120 * np.clip(1 - r / (s * 0.3), 0, 1)
        _GLINT[key] = np.clip(g, 0, 1.5).astype(np.float32)
    return _GLINT[key]


def add_glints(img, pts, sizes, inten, color=(220, 240, 255), points=4):
    """Stamp starburst glints (additive)."""
    col = np.array(color, np.float32)
    for (x, y), s, k in zip(pts, sizes, inten):
        if k <= 0.01:
            continue
        g = glint_sprite(max(9, int(s)), points)
        n = g.shape[0]
        x0, y0 = int(x) - n // 2, int(y) - n // 2
        xs, ys, xe, ye = max(0, x0), max(0, y0), min(W, x0 + n), min(H, y0 + n)
        if xe <= xs or ye <= ys:
            continue
        img[ys:ye, xs:xe] += g[ys - y0:ye - y0, xs - x0:xe - x0, None] * col * float(k)
    return img


# ------------------------------------------------------------------ curl noise
def curl(pos, t, scale=1.0 / 260.0, speed=0.35, seed=0):
    """Divergence-free 2-D velocity from a sum-of-sines stream function psi.
    v = (dpsi/dy, -dpsi/dx). Returns (N,2) unit-ish velocities."""
    x = pos[:, 0] * scale
    y = pos[:, 1] * scale
    s = seed * 1.7
    tt = t * speed
    # psi = sin(1.0x+1.3y+tt+s) + 0.7 sin(-1.7x+0.9y-1.1tt) + 0.5 sin(2.3x-2.1y+0.7tt+2s)
    a1, a2, a3 = 1.0 * x + 1.3 * y + tt + s, -1.7 * x + 0.9 * y - 1.1 * tt, 2.3 * x - 2.1 * y + 0.7 * tt + 2 * s
    c1, c2, c3 = np.cos(a1), np.cos(a2) * 0.7, np.cos(a3) * 0.5
    dpdx = c1 * 1.0 + c2 * -1.7 + c3 * 2.3
    dpdy = c1 * 1.3 + c2 * 0.9 + c3 * -2.1
    return np.stack([dpdy, -dpdx], 1).astype(np.float32)


# ------------------------------------------------------------------ misc
def vignette_mask(strength=0.3, power=1.2):
    yy, xx = np.mgrid[0:H, 0:W]
    r2 = ((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2
    return (1 - strength * np.clip(r2 / 2, 0, 1) ** power)[..., None].astype(np.float32)


def tonemap(img, white=300.0):
    """Soft shoulder so additive effects roll off instead of clipping hard."""
    x = np.maximum(img, 0) / 255.0
    w = white / 255.0
    y = x * (1 + x / (w * w)) / (1 + x)
    return y * 255.0 * (1 + 1 / (w * w)) / (1 + 1 / (w * w)) * 1.0


def heartbeat(t, period=0.86):
    """Lub-dub pulse 0..1 (two bumps per period)."""
    p = (t % period) / period
    return float(math.exp(-((p - 0.08) / 0.05) ** 2) + 0.6 * math.exp(-((p - 0.3) / 0.06) ** 2))


# ------------------------------------------------------------------ CC0 texture stamps
import os as _os

_TEX_DIR = _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), "assets", "vfx")
_TEX = {}
_TEX_CACHE = {}


def tex(name):
    """Grayscale intensity 0..1 from a CC0 texture (Kenney: white on alpha; RPicster: white on black)."""
    if name not in _TEX:
        im = cv2.imread(_os.path.join(_TEX_DIR, name + ".png"), cv2.IMREAD_UNCHANGED)
        if im is None:
            raise SystemExit("missing texture " + name)
        if im.ndim == 3 and im.shape[2] == 4:
            g = im[..., 3].astype(np.float32) / 255 * (im[..., :3].mean(2) / 255)
        elif im.ndim == 3:
            g = im.mean(2).astype(np.float32) / 255
        else:
            g = im.astype(np.float32) / 255
        _TEX[name] = g
    return _TEX[name]


def stamp(img, name, x, y, size, color, k=1.0, rot=0.0, aspect=1.0):
    """Additive stamp of texture `name` centred at (x,y), `size` px wide, tinted color (BGR 0..255)."""
    if k <= 0.003 or size < 2:
        return img
    g = tex(name)
    sw = max(2, int(size))
    sh = max(2, int(size * aspect))
    key = (name, sw, sh, int(round(rot)) % 360)
    s = _TEX_CACHE.get(key)
    if s is None:
        s = cv2.resize(g, (sw, sh), interpolation=cv2.INTER_AREA if sw < g.shape[1] else cv2.INTER_LINEAR)
        if key[3]:
            d = int(math.hypot(sw, sh)) + 2
            pad = np.zeros((d, d), np.float32)
            pad[(d - sh) // 2:(d - sh) // 2 + sh, (d - sw) // 2:(d - sw) // 2 + sw] = s
            s = cv2.warpAffine(pad, cv2.getRotationMatrix2D((d / 2, d / 2), key[3], 1.0), (d, d))
        if len(_TEX_CACHE) > 3000:
            _TEX_CACHE.clear()
        _TEX_CACHE[key] = s
    h, w = s.shape
    x0, y0 = int(x - w / 2), int(y - h / 2)
    xs, ys, xe, ye = max(0, x0), max(0, y0), min(img.shape[1], x0 + w), min(img.shape[0], y0 + h)
    if xe <= xs or ye <= ys:
        return img
    img[ys:ye, xs:xe] += s[ys - y0:ye - y0, xs - x0:xe - x0, None] * (np.array(color, np.float32) * k)
    return img
