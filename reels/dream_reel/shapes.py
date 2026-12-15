"""
shapes.py - tens of thousands of hearts, stars and leaves, rendered fast.

Every particle is a real little shape (not a dot): a heart with a gloss highlight, a
five-point star with a bright core, or a horizontal leaf with a midrib. Each has a darker
rim so overlapping shapes stay readable.

How it stays fast with ~50k shapes a frame: every (shape, size, rotation) combo is
rasterised ONCE into three lists of pixel offsets (body / rim / detail) at 2x
supersampling. A frame then groups the particles by combo and writes their packed
colours straight into a flat uint32 canvas with numpy fancy indexing, big shapes first
so small detail shapes land on top. Downsampling the 2x canvas gives anti-aliasing.
"""
import math

import cv2
import numpy as np

HEART, STAR, LEAF = 0, 1, 2
NROT = 24          # rotation buckets (15 degrees)
SS = 2             # supersampling


def _outline(kind, n=96):
    """Unit outline centred on 0, roughly in [-0.5, 0.5]."""
    t = np.linspace(0, 2 * np.pi, n, endpoint=False)
    if kind == HEART:
        x = 16 * np.sin(t) ** 3
        y = -(13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t))
        pts = np.stack([x, y + 2.5], 1) / 34.0
    elif kind == STAR:
        k = np.arange(10)
        r = np.where(k % 2 == 0, 0.5, 0.21)
        a = -np.pi / 2 + k * np.pi / 5
        pts = np.stack([r * np.cos(a), r * np.sin(a) + 0.04], 1)
    else:  # horizontal leaf: pointed both ends, a touch of asymmetry
        u = np.linspace(0, 1, n // 2)
        w = np.sin(np.pi * u) ** 0.85 * 0.2
        top = np.stack([u - 0.5, -w * 1.05], 1)
        bot = np.stack([u - 0.5, w * 0.92], 1)[::-1]
        pts = np.concatenate([top, bot])
    return pts


class ShapeAtlas:
    def __init__(self, padded_w):
        self.pw = padded_w
        self.cache = {}

    def get(self, kind, size, rot):
        key = (kind, size, rot)
        hit = self.cache.get(key)
        if hit is not None:
            return hit
        S = size + 4
        a = math.radians(rot * 360 / NROT)
        ca, sa = math.cos(a), math.sin(a)
        p = _outline(kind) * size
        p = np.stack([p[:, 0] * ca - p[:, 1] * sa, p[:, 0] * sa + p[:, 1] * ca], 1) + S / 2
        m = np.zeros((S, S), np.uint8)
        cv2.fillPoly(m, [np.round(p * 8).astype(np.int32)], 255, cv2.LINE_8, 3)
        body = m > 0
        rim = np.zeros_like(body)
        det = np.zeros_like(body)
        if size >= 7:
            k = max(1, size // 9)
            inner = cv2.erode(m, np.ones((2 * k + 1, 2 * k + 1), np.uint8)) > 0
            rim = body & ~inner
            d = np.zeros((S, S), np.uint8)
            if kind == HEART:      # glossy highlight on the upper-left lobe
                hx, hy = -0.2 * size, -0.14 * size
                q = (S / 2 + hx * ca - hy * sa, S / 2 + hx * sa + hy * ca)
                cv2.ellipse(d, (int(q[0] * 8), int(q[1] * 8)), (int(size * 0.11 * 8), int(size * 0.07 * 8)),
                            rot * 360 / NROT - 35, 0, 360, 255, -1, cv2.LINE_8, 3)
            elif kind == STAR:     # bright core
                cv2.circle(d, (int(S / 2 * 8), int((S / 2 + 0.04 * size * ca) * 8)), int(size * 0.12 * 8), 255, -1,
                           cv2.LINE_8, 3)
            else:                  # leaf midrib
                q0 = (S / 2 - 0.42 * size * ca, S / 2 - 0.42 * size * sa)
                q1 = (S / 2 + 0.42 * size * ca, S / 2 + 0.42 * size * sa)
                cv2.line(d, (int(q0[0] * 8), int(q0[1] * 8)), (int(q1[0] * 8), int(q1[1] * 8)), 255,
                         max(1, size // 14), cv2.LINE_8, 3)
            det = (d > 0) & inner
            body = body & ~rim & ~det
        yy, xx = np.nonzero(body)
        off_b = ((yy - S // 2) * self.pw + (xx - S // 2)).astype(np.int64)
        yy, xx = np.nonzero(rim)
        off_r = ((yy - S // 2) * self.pw + (xx - S // 2)).astype(np.int64)
        yy, xx = np.nonzero(det)
        off_d = ((yy - S // 2) * self.pw + (xx - S // 2)).astype(np.int64)
        out = (off_b, off_r, off_d)
        self.cache[key] = out
        return out


DETAIL_GAIN = np.array([1.45, 1.5, 0.68], np.float32)   # heart gloss, star core, leaf midrib
RIM_GAIN = 0.74


def smooth01(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def pack(col):
    """(N,3) float BGR -> uint32 with alpha byte set (so 'covered' is never 0)."""
    c = np.clip(col, 0, 255).astype(np.uint32)
    return c[:, 0] | (c[:, 1] << 8) | (c[:, 2] << 16) | np.uint32(0xFF000000)


class ShapeRenderer:
    def __init__(self, w, h, max_size=80):
        self.w, self.h = w, h
        self.M = max_size * SS // 2 + 4
        self.W2, self.H2 = w * SS + 2 * self.M, h * SS + 2 * self.M
        self.atlas = ShapeAtlas(self.W2)
        self.buf = np.zeros(self.W2 * self.H2, np.uint32)

    def render(self, pos, size, rot_deg, kind, col):
        """pos (N,2) px, size (N,) px (shape width), rot_deg (N,), kind (N,) int, col (N,3) BGR float.
        Returns BGRA uint8 at 1x (alpha = coverage)."""
        buf = self.buf
        buf[:] = 0
        s2 = np.clip(np.round(size * SS), 2, 2 * self.M - 8).astype(np.int64)
        x = np.round(pos[:, 0] * SS).astype(np.int64) + self.M
        y = np.round(pos[:, 1] * SS).astype(np.int64) + self.M
        half = s2 // 2 + 3
        ok = (x - half >= 0) & (y - half >= 0) & (x + half < self.W2) & (y + half < self.H2) & (s2 >= 2)
        if ok.any():
            idx = np.nonzero(ok)[0]
            r = (np.round(rot_deg[idx] / (360 / NROT)).astype(np.int64)) % NROT
            k = kind[idx].astype(np.int64)
            s = s2[idx]
            base = y[idx] * self.W2 + x[idx]
            c = col[idx].astype(np.float32)
            cb = pack(c)
            cr = pack(c * RIM_GAIN)
            cd = pack(c * DETAIL_GAIN[k][:, None] + np.where(k[:, None] == LEAF, 0, 18))
            key = (s * NROT + r) * 3 + k
            # big shapes first, small (detail) shapes last -> land on top
            order = np.lexsort((key, -s))
            key_o = key[order]
            bounds = np.flatnonzero(np.diff(key_o)) + 1
            starts = np.concatenate([[0], bounds])
            ends = np.concatenate([bounds, [len(order)]])
            for a, b in zip(starts, ends):
                g = order[a:b]
                kk = int(key_o[a])
                kind_ = kk % 3
                rr = (kk // 3) % NROT
                ss = kk // 3 // NROT
                ob, orim, od = self.atlas.get(kind_, int(ss), int(rr))
                bg = base[g][:, None]
                buf[bg + ob] = cb[g][:, None]
                if len(orim):
                    buf[bg + orim] = cr[g][:, None]
                if len(od):
                    buf[bg + od] = cd[g][:, None]
        img = buf.view(np.uint8).reshape(self.H2, self.W2, 4)[self.M:self.M + self.h * SS, self.M:self.M + self.w * SS]
        return cv2.resize(img, (self.w, self.h), interpolation=cv2.INTER_AREA)


# ----------------------------------------------------------------- mosaic layout
def mosaic_targets(img, levels=(46, 31, 21, 14, 9), density=0.64, thresh=(0, 9, 12, 15, 999),
                   mix=(0.42, 0.24, 0.34), focus=None, focus_drop=(0, 1.0, 1.0, 1.0, 1.0), seed=21):
    """Lay hearts/stars/leaves over the picture coarse -> fine, like brush strokes.
    A finer level is only added where the picture still has detail at that scale; the
    finest level only inside the focus ellipse.
    focus = (x, y, rx, ry) ellipse (e.g. the face) where fine levels are always used.
    Returns dict(pos, size, rot, kind, col, level)."""
    rng = np.random.default_rng(seed)
    h, w = img.shape[:2]
    imgf = img.astype(np.float32)
    P, S, R, K, C, L = [], [], [], [], [], []
    for li, sz in enumerate(levels):
        blur = cv2.GaussianBlur(imgf, (0, 0), max(1.0, sz / 3.0))
        # local detail = how much the picture varies inside a shape-sized window
        mean = cv2.blur(imgf, (sz, sz))
        var = cv2.blur(imgf * imgf, (sz, sz)) - mean * mean
        std = np.sqrt(np.clip(var, 0, None)).mean(axis=2)
        step = max(2.0, sz * density)
        gy, gx = np.mgrid[step / 2:h:step, step / 2:w:step]
        px = (gx + rng.uniform(-0.5, 0.5, gx.shape) * step).ravel()
        py = (gy + rng.uniform(-0.5, 0.5, gy.shape) * step).ravel()
        px = np.clip(px, 0, w - 1)
        py = np.clip(py, 0, h - 1)
        if li > 0:
            th = np.full(len(px), float(thresh[li]))
            if focus is not None:
                fx, fy, rx, ry = focus
                d = ((px - fx) / rx) ** 2 + ((py - fy) / ry) ** 2
                inside = 1 - smooth01((d - 0.7) / 0.6)
                th = th * (1 - inside * focus_drop[li])
            keep = std[py.astype(int), px.astype(int)] >= th
            px, py = px[keep], py[keep]
        n = len(px)
        kind = rng.choice(3, n, p=np.array(mix) / sum(mix))
        size = sz * rng.uniform(0.9, 1.2, n) * np.where(kind == LEAF, 1.25, 1.0)
        rot = np.where(kind == HEART, rng.uniform(-18, 18, n),
                       np.where(kind == STAR, rng.uniform(-36, 36, n), rng.uniform(-22, 22, n)))
        col = blur[py.astype(int), px.astype(int)]
        P.append(np.stack([px, py], 1)); S.append(size); R.append(rot); K.append(kind); C.append(col)
        L.append(np.full(n, li))
    return dict(pos=np.concatenate(P), size=np.concatenate(S), rot=np.concatenate(R),
                kind=np.concatenate(K), col=np.concatenate(C), level=np.concatenate(L))


# ================================================================== BIG shapes
# For big particles (30-220 px) every shape is drawn individually with cv2 so it can carry
# real shading: glossy hearts, bevelled 3D stars, horizontal fish silhouettes (and optional leaves).
FISH = 3
CAT = 4
KIND_NAMES = {"heart": HEART, "star": STAR, "leaf": LEAF, "fish": FISH, "cat": CAT}


def _fish_outline(n=36):
    """Horizontal fish silhouette (ichthys-like): almond body, small waist, forked tail.
    No eye, no fins - just the shape."""
    u = np.linspace(0, 1, n)
    x = 0.5 - u * 0.74                                   # nose (0.5) -> waist (-0.24)
    top = -(0.2 * np.sin(np.pi * u) ** 0.72 + 0.035 * u)
    upper = np.stack([x, top], 1)
    lower = np.stack([x, -top], 1)[::-1]
    tail = np.array([[-0.5, -0.23], [-0.41, 0.0], [-0.5, 0.23]])
    return np.concatenate([upper, tail, lower])


_FISH = _fish_outline()
_UNIT = {HEART: _outline(HEART, 64), STAR: _outline(STAR), LEAF: _outline(LEAF, 64), FISH: _FISH}


def _xf(p, cx, cy, s, ca, sa, flip=1.0):
    x = p[:, 0] * s * flip
    y = p[:, 1] * s
    return np.stack([cx + x * ca - y * sa, cy + x * sa + y * ca], 1)


def _fp(img, pts, col):
    cv2.fillPoly(img, [np.round(pts * 16).astype(np.int32)], col, cv2.LINE_AA, 4)


def _pl(img, pts, col, th, closed=True):
    cv2.polylines(img, [np.round(pts * 16).astype(np.int32)], closed, col, max(1, int(th)), cv2.LINE_AA, 4)


def _c(col, k=1.0, add=0.0):
    return tuple(float(min(255, max(0, v * k + add))) for v in col)


def draw_big(img, mask, kind, cx, cy, s, rot, col, flip=1.0):
    """One shaded shape of width ~s px. img uint8 BGR (drawn over), mask uint8 coverage."""
    a = math.radians(rot)
    ca, sa = math.cos(a), math.sin(a)
    th = max(1.0, s * 0.028)
    if kind == HEART:
        P = _xf(_UNIT[HEART], cx, cy, s, ca, sa)
        _fp(mask, P, 255)
        _fp(img, P, _c(col, 0.72))
        inner = _xf(_UNIT[HEART] * 0.86 + np.array([-0.02, -0.035]), cx, cy, s, ca, sa)
        _fp(img, inner, _c(col, 1.0))
        core = _xf(_UNIT[HEART] * 0.55 + np.array([-0.06, -0.08]), cx, cy, s, ca, sa)
        _fp(img, core, _c(col, 1.12, 12))
        hx, hy = -0.2 * s, -0.17 * s
        q = (cx + hx * ca - hy * sa, cy + hx * sa + hy * ca)
        cv2.ellipse(img, (int(q[0] * 16), int(q[1] * 16)), (int(s * 0.095 * 16), int(s * 0.055 * 16)),
                    rot - 35, 0, 360, _c(col, 0.35, 175), -1, cv2.LINE_AA, 4)
        _pl(img, P, _c(col, 0.45), th)
    elif kind == STAR:
        P = _xf(_UNIT[STAR], cx, cy, s, ca, sa)
        C = _xf(np.array([[0.0, 0.04]]), cx, cy, s, ca, sa)[0]
        _fp(mask, P, 255)
        for i in range(5):  # bevel: each arm has a lit and a shaded face
            tip, il, ir = P[2 * i], P[(2 * i - 1) % 10], P[2 * i + 1]
            _fp(img, np.array([C, il, tip]), _c(col, 1.18, 22))
            _fp(img, np.array([C, tip, ir]), _c(col, 0.78))
        _pl(img, P, _c(col, 0.45), th)
    elif kind == LEAF:
        P = _xf(_UNIT[LEAF], cx, cy, s, ca, sa)
        _fp(mask, P, 255)
        n = len(P) // 2
        _fp(img, P, _c(col, 0.8))
        _fp(img, P[:n + 1], _c(col, 1.08, 10))  # upper half catches the light
        rib = _xf(np.array([[-0.48, 0.0], [0.48, 0.0]]), cx, cy, s, ca, sa)
        _pl(img, rib, _c(col, 1.3, 35), th * 0.9, closed=False)
        for v in (-0.25, -0.05, 0.15):
            for sg in (-1, 1):
                seg = _xf(np.array([[v, 0.0], [v + 0.13, sg * 0.13]]), cx, cy, s, ca, sa)
                _pl(img, seg, _c(col, 1.25, 25), max(1, th * 0.6), closed=False)
        _pl(img, P, _c(col, 0.45), th)
    elif kind == CAT:
        draw_cat(img, mask, cx, cy, s, rot, col, flip)
    else:  # FISH silhouette: two-tone body + a soft gloss streak, like the hearts
        P = _xf(_FISH, cx, cy, s, ca, sa, flip)
        _fp(mask, P, 255)
        _fp(img, P, _c(col, 0.74))
        n = (len(_FISH) - 3) // 2
        lit = np.concatenate([_FISH[:n + 2], [[-0.41, 0.0], [0.5, 0.0]]])  # upper half + upper tail lobe
        _fp(img, _xf(lit, cx, cy, s, ca, sa, flip), _c(col, 1.05, 8))
        streak = np.stack([np.linspace(0.36, -0.08, 12), -0.13 + 0.06 * np.linspace(0, 1, 12) ** 2], 1)
        _pl(img, _xf(streak, cx, cy, s, ca, sa, flip), _c(col, 0.35, 175), max(1, th * 1.4), closed=False)
        _pl(img, P, _c(col, 0.45), th)


def _ellipse_pts(cx, cy, rx, ry, n=40, a0=0.0, a1=2 * math.pi):
    t = np.linspace(a0, a1, n)
    return np.stack([cx + rx * np.cos(t), cy + ry * np.sin(t)], 1)


def _cat_parts():
    """Kawaii cat head in unit space (width ~1, centred). Returns dict of polygons."""
    head = _ellipse_pts(0.0, 0.07, 0.47, 0.36, 56)
    # ears: rounded-tip triangles
    def ear(sg):
        base_out = np.array([sg * 0.45, -0.02])
        tip = np.array([sg * 0.37, -0.47])
        base_in = np.array([sg * 0.07, -0.25])
        # round the tip with a small arc
        pts = [base_out]
        for u in np.linspace(0, 1, 7):
            a = (1 - u) * (tip + (base_out - tip) * 0.14) + u * (tip + (base_in - tip) * 0.14)
            pts.append(a + (tip - a) * 0.55 * math.sin(math.pi * u))
        pts.append(base_in)
        return np.array(pts)
    def inner_ear(sg):
        return np.array([[sg * 0.36, -0.08], [sg * 0.345, -0.38], [sg * 0.15, -0.22]])
    return {"head": head, "earL": ear(-1), "earR": ear(1), "inL": inner_ear(-1), "inR": inner_ear(1)}


_CAT = _cat_parts()
_CAT_SIL = np.concatenate([_CAT["earL"], _CAT["head"]])  # rough, used for outline-free sampling only
PINK = (180, 150, 255)  # BGR


def _mix(a, b, k):
    return tuple(float(x * (1 - k) + y * k) for x, y in zip(a, b))


def draw_cat(img, mask, cx, cy, s, rot, col, flip=1.0):
    """Kawaii cat head: two-tone fur, pink inner ears, glossy eyes, nose, 'w' mouth, whiskers."""
    a = math.radians(rot)
    ca, sa = math.cos(a), math.sin(a)
    X = lambda p: _xf(np.asarray(p, np.float64), cx, cy, s, ca, sa, flip)  # noqa: E731
    th = max(1.0, s * 0.026)
    dark = _c(col, 0.42)
    for k in ("earL", "earR", "head"):
        _fp(mask, X(_CAT[k]), 255)
    for k, ki in (("earL", "inL"), ("earR", "inR")):
        _fp(img, X(_CAT[k]), _c(col, 0.78))
        if s >= 26:
            _fp(img, X(_CAT[ki]), _mix(_c(col, 1.05, 10), PINK, 0.55))
        _pl(img, X(_CAT[k]), dark, th, closed=False)
    _fp(img, X(_CAT["head"]), _c(col, 0.8))
    lit = _ellipse_pts(-0.03, 0.02, 0.42, 0.3, 40)
    _fp(img, X(lit), _c(col, 1.04, 8))
    # muzzle glow
    _fp(img, X(_ellipse_pts(0.0, 0.2, 0.2, 0.12, 24)), _c(col, 1.18, 30))
    # gloss on the forehead
    _fp(img, X(_ellipse_pts(-0.17, -0.1, 0.1, 0.045, 18)), _c(col, 0.35, 170))
    if s >= 18:
        eye = _c(col, 0.18)
        for sg in (-1, 1):
            _fp(img, X(_ellipse_pts(sg * 0.18, 0.06, 0.06, 0.08, 20)), eye)
            if s >= 34:
                _fp(img, X(_ellipse_pts(sg * 0.18 - 0.02, 0.035, 0.022, 0.026, 10)), (250, 250, 250))
        # nose + mouth
        _fp(img, X([[-0.045, 0.15], [0.045, 0.15], [0.0, 0.195]]), _mix(_c(col, 0.8), PINK, 0.7))
        if s >= 40:
            u = np.linspace(0, 1, 9)
            for sg in (-1, 1):
                m = np.stack([sg * 0.075 * u, 0.2 + 0.045 * np.sin(np.pi * u)], 1)
                _pl(img, X(m), dark, max(1, th * 0.8), closed=False)
            # blush
            for sg in (-1, 1):
                _fp(img, X(_ellipse_pts(sg * 0.3, 0.2, 0.065, 0.035, 14)), _mix(_c(col, 1.0), PINK, 0.6))
        if s >= 70:
            for sg in (-1, 1):
                for dy in (-0.02, 0.04):
                    wpts = X([[sg * 0.33, 0.15 + dy * 0.5], [sg * 0.58, 0.1 + dy * 1.6]])
                    _pl(img, wpts, _c(col, 0.4, 150), max(1, th * 0.55), closed=False)
                    _pl(mask, wpts, 255, max(1, th * 0.55), closed=False)
    _pl(img, X(_CAT["head"]), dark, th)


class BigRenderer:
    """Draws a list of big shaded shapes, biggest first (so small detail ends on top)."""

    def __init__(self, w, h):
        self.w, self.h = w, h

    def render(self, pos, size, rot, kind, col, flip):
        img = np.zeros((self.h, self.w, 3), np.uint8)
        mask = np.zeros((self.h, self.w), np.uint8)
        # size bands, biggest band first; random inside a band so no shape type gets buried
        band = -np.floor(np.log(np.maximum(size, 1.0)) / np.log(1.6))
        jitter = (np.arange(len(size)) * 0.6180339887) % 1.0
        order = np.lexsort((jitter, -band))[::-1] if len(size) else []
        for i in order:
            s = float(size[i])
            x, y = float(pos[i, 0]), float(pos[i, 1])
            if s < 2 or x < -s or y < -s or x > self.w + s or y > self.h + s:
                continue
            draw_big(img, mask, int(kind[i]), x, y, s, float(rot[i]), tuple(float(v) for v in col[i]),
                     float(flip[i]))
        return img, mask


def big_mosaic(img, levels=(200, 128, 80, 50, 32), density=0.7, thresh=(0, 8, 11, 14, 999),
               mix=(0.4, 0.25, 0.0, 0.0, 0.35), focus=None, seed=21):
    """Big-shape mosaic of the picture, coarse -> fine. mix = heart, star, leaf, fish-shape, cat."""
    rng = np.random.default_rng(seed)
    h, w = img.shape[:2]
    imgf = img.astype(np.float32)
    out = {k: [] for k in ("pos", "size", "rot", "kind", "col", "level", "flip")}
    for li, sz in enumerate(levels):
        blur = cv2.GaussianBlur(imgf, (0, 0), max(1.0, sz / 4.0))
        win = max(3, int(sz * 0.6))
        mean = cv2.blur(imgf, (win, win))
        var = cv2.blur(imgf * imgf, (win, win)) - mean * mean
        std = np.sqrt(np.clip(var, 0, None)).mean(axis=2)
        step = sz * density
        gy, gx = np.mgrid[step / 2:h + step / 2:step, step / 2:w + step / 2:step]
        px = np.clip((gx + rng.uniform(-0.4, 0.4, gx.shape) * step).ravel(), 0, w - 1)
        py = np.clip((gy + rng.uniform(-0.4, 0.4, gy.shape) * step).ravel(), 0, h - 1)
        if li > 0:
            th = np.full(len(px), float(thresh[li]))
            if focus is not None:
                fx, fy, rx, ry = focus
                d = ((px - fx) / rx) ** 2 + ((py - fy) / ry) ** 2
                th = th * (1 - (1 - smooth01((d - 0.7) / 0.6)))
            keep = std[py.astype(int), px.astype(int)] >= th
            px, py = px[keep], py[keep]
        n = len(px)
        m = np.array(tuple(mix) + (0.0,) * (5 - len(mix)), float)
        kind = rng.choice(5, n, p=m / m.sum())
        size = sz * rng.uniform(0.85, 1.15, n) * np.select([kind == LEAF, kind == FISH, kind == CAT], [1.2, 1.25, 1.12], 1.0)
        rot = np.select([kind == HEART, kind == STAR, kind == LEAF, kind == CAT],
                        [rng.uniform(-18, 18, n), rng.uniform(-36, 36, n), rng.uniform(-20, 20, n),
                         rng.uniform(-12, 12, n)], rng.uniform(-14, 14, n))
        out["pos"].append(np.stack([px, py], 1)); out["size"].append(size); out["rot"].append(rot)
        out["kind"].append(kind); out["col"].append(blur[py.astype(int), px.astype(int)])
        out["level"].append(np.full(n, li)); out["flip"].append(rng.choice([-1.0, 1.0], n))
    return {k: np.concatenate(v) for k, v in out.items()}
