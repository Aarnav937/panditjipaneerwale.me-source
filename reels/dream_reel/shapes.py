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
