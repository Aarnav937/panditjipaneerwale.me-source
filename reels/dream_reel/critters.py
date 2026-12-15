"""
critters.py - the living extras: glossy butterflies, tumbling petals, heart paw prints,
the walking kitten (CC0 gameart2d sprite cycle) and sprite helpers.
"""
import math
import os

import cv2
import numpy as np

import shapes

W, H = 1080, 1920
HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, "assets")


def comp_rgba(img, spr, x0, y0, alpha=1.0, add_glow=0.0):
    """Alpha-over a BGRA uint8 sprite onto float img at integer top-left (x0, y0)."""
    h, w = spr.shape[:2]
    x0, y0 = int(round(x0)), int(round(y0))
    xs, ys, xe, ye = max(0, x0), max(0, y0), min(img.shape[1], x0 + w), min(img.shape[0], y0 + h)
    if xe <= xs or ye <= ys or alpha <= 0:
        return img
    s = spr[ys - y0:ye - y0, xs - x0:xe - x0].astype(np.float32)
    a = s[..., 3:4] / 255.0 * alpha
    reg = img[ys:ye, xs:xe]
    img[ys:ye, xs:xe] = reg * (1 - a) + s[..., :3] * a
    return img


def comp_layer(img, layer, mask, alpha=1.0):
    """layer uint8 BGR + mask uint8 -> alpha-over onto float img (full frame)."""
    ys, xs = np.nonzero(mask)
    if len(ys) == 0:
        return img
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    a = mask[y0:y1, x0:x1, None].astype(np.float32) / 255.0 * alpha
    img[y0:y1, x0:x1] = img[y0:y1, x0:x1] * (1 - a) + layer[y0:y1, x0:x1].astype(np.float32) * a
    return img


def load_rgba(path):
    im = cv2.imread(path, cv2.IMREAD_UNCHANGED)
    if im is None:
        raise SystemExit(f"missing asset {path}")
    if im.shape[2] == 3:
        im = np.dstack([im, np.full(im.shape[:2], 255, np.uint8)])
    return im


def bezier(p, t):
    """Cubic bezier through 4 control points p (4,2) at t (scalar)."""
    u = 1 - t
    return u ** 3 * p[0] + 3 * u * u * t * p[1] + 3 * u * t * t * p[2] + t ** 3 * p[3]


# ================================================================== butterflies
def _chaikin(P, it=3):
    P = np.asarray(P, float)
    for _ in range(it):
        Q = np.roll(P, -1, 0)
        P = np.stack([0.75 * P + 0.25 * Q, 0.25 * P + 0.75 * Q], 1).reshape(-1, 2)
    return P


_FORE = _chaikin([(0.03, -0.05), (0.2, -0.3), (0.47, -0.44), (0.63, -0.36), (0.62, -0.13), (0.46, 0.01),
                  (0.2, 0.05), (0.04, 0.03)])
_HIND = _chaikin([(0.03, 0.04), (0.24, 0.05), (0.46, 0.14), (0.5, 0.31), (0.37, 0.46), (0.18, 0.44),
                  (0.05, 0.24)])
_VEINS = [[(0.04, -0.02), (0.55, -0.36)], [(0.04, -0.01), (0.58, -0.17)], [(0.04, 0.0), (0.42, 0.0)],
          [(0.04, 0.06), (0.45, 0.26)], [(0.04, 0.07), (0.28, 0.42)]]


def draw_butterfly(img, mask, cx, cy, s, heading, flap, col_a, col_b):
    """Glossy butterfly seen from above, head toward -y. flap 0..1 (0 = open, 1 = closed)."""
    ca, sa = math.cos(heading), math.sin(heading)
    open_k = 0.12 + 0.88 * abs(math.cos(flap * math.pi / 2))

    def X(p, side=1, k=1.0):
        p = np.asarray(p, float)
        x = p[:, 0] * s * k * side
        y = p[:, 1] * s
        return np.stack([cx + x * ca - y * sa, cy + x * sa + y * ca], 1)

    def fill(target, pts, c):
        cv2.fillPoly(target, [np.round(pts * 16).astype(np.int32)], c, cv2.LINE_AA, 4)

    def line(target, pts, c, th, closed=False):
        cv2.polylines(target, [np.round(pts * 16).astype(np.int32)], closed, c, max(1, int(th)), cv2.LINE_AA, 4)

    dark = tuple(float(v * 0.28) for v in col_a)
    th = s * 0.022
    for side in (-1, 1):
        for poly, c in ((_HIND, col_b), (_FORE, col_a)):
            root = poly[0]
            P = X(poly, side, open_k)
            fill(mask, P, 255)
            fill(img, P, tuple(float(v * 0.55) for v in c))                       # dark edge band
            inner = root + (poly - root) * 0.8
            fill(img, X(inner, side, open_k), tuple(float(min(255, v * 1.0)) for v in c))
            core = root + (poly - root) * 0.45
            fill(img, X(core, side, open_k), tuple(float(min(255, v * 1.15 + 45)) for v in c))
            line(img, P, dark, th, True)
            # white dots along the outer edge
            n = len(poly)
            for u in np.linspace(0.3, 0.75, 4):
                q = root + (poly[int(u * (n - 1))] - root) * 0.9
                Q = X(q[None], side, open_k)[0]
                r = max(1.0, s * 0.024) * (0.4 + 0.6 * open_k)
                cv2.ellipse(img, (int(Q[0] * 16), int(Q[1] * 16)), (int(r * 16 * max(open_k, 0.3)), int(r * 16)),
                            math.degrees(heading), 0, 360, (250, 250, 255), -1, cv2.LINE_AA, 4)
        for v in _VEINS:
            line(img, X(v, side, open_k), tuple(float(x * 0.7) for x in col_a), th * 0.38)
        # gloss
        g = X([(0.16, -0.2), (0.32, -0.3)], side, open_k)
        line(img, g, (255, 255, 255), th * 1.4)
    # body: thorax + abdomen + head, antennae with clubs
    body = _chaikin([(0, -0.12), (0.045, -0.06), (0.04, 0.12), (0.025, 0.36), (0, 0.4), (-0.025, 0.36),
                     (-0.04, 0.12), (-0.045, -0.06)], 2)
    B = X(body)
    fill(mask, B, 255)
    fill(img, B, (45, 30, 50))
    hd = X([(0, -0.14)])[0]
    cv2.circle(img, (int(hd[0] * 16), int(hd[1] * 16)), int(s * 0.045 * 16), (45, 30, 50), -1, cv2.LINE_AA, 4)
    cv2.circle(mask, (int(hd[0] * 16), int(hd[1] * 16)), int(s * 0.045 * 16), 255, -1, cv2.LINE_AA, 4)
    for side in (-1, 1):
        A = X([(0.0, -0.16), (side * 0.06, -0.3), (side * 0.14, -0.4)])
        line(img, A, (60, 45, 70), th * 0.7)
        line(mask, A, 255, th * 0.7)
        cv2.circle(img, (int(A[-1][0] * 16), int(A[-1][1] * 16)), int(s * 0.022 * 16), (60, 45, 70), -1, cv2.LINE_AA, 4)
        cv2.circle(mask, (int(A[-1][0] * 16), int(A[-1][1] * 16)), int(s * 0.022 * 16), 255, -1, cv2.LINE_AA, 4)


BUTTERFLY_COLS = [((255, 120, 60), (255, 70, 170)),    # blue -> violet   (BGR)
                  ((80, 60, 255), (40, 160, 255)),     # pink-red -> orange
                  ((230, 90, 200), (255, 160, 120)),   # purple -> lavender
                  ((40, 200, 255), (30, 120, 255)),    # gold -> orange
                  ((180, 120, 255), (255, 140, 230))]  # pink -> lilac


class Butterflies:
    """A few butterflies on curved bezier flights with sparkle trails."""

    def __init__(self, n, t0, t1, seed=4, origin=None, size=(70, 120)):
        rng = np.random.default_rng(seed)
        self.items = []
        for i in range(n):
            st = t0 + rng.uniform(0, (t1 - t0) * 0.5)
            dur = rng.uniform(3.5, 6.0)
            if origin is not None:
                p0 = np.array(origin, float) + rng.normal(0, 30, 2)
            else:
                p0 = np.array([rng.choice([-120, W + 120]), rng.uniform(H * 0.25, H * 0.85)])
            p3 = np.array([rng.uniform(-150, W + 150), rng.choice([-200.0, rng.uniform(-200, H * 0.3)])])
            if origin is not None:
                ang = rng.uniform(0, 2 * np.pi)
                p3 = np.array(origin) + np.array([math.cos(ang), math.sin(ang)]) * 1500
            p1 = p0 + rng.normal(0, 280, 2)
            p2 = p3 + rng.normal(0, 380, 2)
            self.items.append(dict(st=st, dur=dur, P=np.stack([p0, p1, p2, p3]), s=rng.uniform(*size),
                                   ph=rng.uniform(0, 6.28), fr=rng.uniform(5.5, 8.0), col=BUTTERFLY_COLS[i % 5]))

    def draw(self, img, t, glints=None):
        layer = np.zeros((H, W, 3), np.uint8)
        mask = np.zeros((H, W), np.uint8)
        any_ = False
        for b in self.items:
            u = (t - b["st"]) / b["dur"]
            if u <= 0 or u >= 1:
                continue
            any_ = True
            p = bezier(b["P"], u)
            p2 = bezier(b["P"], min(1, u + 0.01))
            heading = math.atan2(p2[1] - p[1], p2[0] - p[0]) + math.pi / 2
            flap = 0.5 + 0.5 * math.sin(b["ph"] + t * b["fr"] * 2 * math.pi / 2)
            bob = 10 * math.sin(b["ph"] + t * b["fr"])
            grow = min(1.0, u * 6) * min(1.0, (1 - u) * 6)
            draw_butterfly(layer, mask, p[0], p[1] + bob, b["s"] * (0.4 + 0.6 * grow), heading, flap, *b["col"])
            if glints is not None:
                glints.append((p[0], p[1] + bob))
        if any_:
            sh = cv2.GaussianBlur(mask, (0, 0), 7).astype(np.float32)[..., None] / 255.0
            img *= 1 - 0.45 * sh  # soft shadow halo so they read over the flowers
            comp_layer(img, layer, mask)
        return img


# ================================================================== petals
class Petals:
    """Falling, tumbling rose / blossom petals."""

    def __init__(self, n=40, seed=6, cols=((150, 110, 255), (190, 170, 255), (120, 70, 240), (210, 200, 255))):
        rng = np.random.default_rng(seed)
        self.x = rng.uniform(-50, W + 50, n)
        self.y = rng.uniform(-H, H, n)
        self.vy = rng.uniform(70, 160, n)
        self.sway = rng.uniform(30, 90, n)
        self.ph = rng.uniform(0, 6.28, n)
        self.spin = rng.uniform(1.0, 3.0, n)
        self.s = rng.uniform(22, 46, n)
        self.col = [cols[i % len(cols)] for i in range(n)]
        t = np.linspace(0, 2 * np.pi, 28)
        r = 0.5 * (1 - 0.18 * np.abs(np.sin(t / 2)) ** 8)  # little notch at the top
        self.poly = np.stack([np.sin(t) * r * 0.8, -np.cos(t) * r], 1)

    def draw(self, img, t, alpha=1.0, front=False):
        if alpha <= 0.01:
            return img
        layer = np.zeros((H, W, 3), np.uint8)
        mask = np.zeros((H, W), np.uint8)
        n = len(self.x)
        sel = range(n // 2, n) if front else range(0, n // 2)
        for i in sel:
            y = (self.y[i] + self.vy[i] * t) % (H + 200) - 100
            x = self.x[i] + self.sway[i] * math.sin(self.ph[i] + t * 1.1)
            s = self.s[i] * (1.6 if front else 1.0)
            fl = math.cos(self.ph[i] + t * self.spin[i])
            rot = self.ph[i] + t * 0.8
            P = self.poly.copy()
            P[:, 0] *= 0.25 + 0.75 * abs(fl)
            ca, sa = math.cos(rot), math.sin(rot)
            Q = np.stack([x + (P[:, 0] * ca - P[:, 1] * sa) * s, y + (P[:, 0] * sa + P[:, 1] * ca) * s], 1)
            c = np.array(self.col[i], float) * (0.75 + 0.25 * abs(fl))
            cv2.fillPoly(mask, [np.round(Q * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
            cv2.fillPoly(layer, [np.round(Q * 16).astype(np.int32)], tuple(float(v) for v in c), cv2.LINE_AA, 4)
            inner = np.stack([x + (P[:, 0] * 0.55 * ca - (P[:, 1] * 0.6 - 0.1) * sa) * s,
                              y + (P[:, 0] * 0.55 * sa + (P[:, 1] * 0.6 - 0.1) * ca) * s], 1)
            cv2.fillPoly(layer, [np.round(inner * 16).astype(np.int32)], tuple(float(min(255, v * 1.12 + 25)) for v in c),
                         cv2.LINE_AA, 4)
        if front:
            mask = cv2.GaussianBlur(mask, (0, 0), 3)
            layer = cv2.GaussianBlur(layer, (0, 0), 3)
        comp_layer(img, layer, mask, alpha * (0.85 if front else 0.95))
        return img


# ================================================================== paw prints
class PawTrail:
    """Pink heart-paw prints that appear one after another along a path, then fade."""

    def __init__(self, path_pts, t0, step_dt=0.28, size=70, life=2.4):
        src = load_rgba(os.path.join(ASSETS, "cats", "openclipart_308483.png"))
        a = src[..., 3]
        self.size, self.life, self.t0, self.dt = size, life, t0, step_dt
        k = size / max(a.shape)
        a = cv2.resize(a, (int(a.shape[1] * k), int(a.shape[0] * k)), interpolation=cv2.INTER_AREA)
        col = np.zeros(a.shape + (3,), np.uint8)
        col[:] = (170, 110, 255)
        g = np.linspace(1.15, 0.85, a.shape[0])[:, None, None]
        col = np.clip(col * g, 0, 255).astype(np.uint8)
        self.spr = np.dstack([col, a])
        self.pts = path_pts

    def draw(self, img, t):
        for i, (x, y, ang) in enumerate(self.pts):
            age = t - (self.t0 + i * self.dt)
            if age < 0 or age > self.life:
                continue
            al = min(1.0, age / 0.12) * (1 - max(0.0, (age - self.life * 0.6) / (self.life * 0.4)))
            pop = 1 + 0.35 * math.exp(-age / 0.1) * (age < 0.3)
            M = cv2.getRotationMatrix2D((self.spr.shape[1] / 2, self.spr.shape[0] / 2), ang, pop)
            s = cv2.warpAffine(self.spr, M, (self.spr.shape[1], self.spr.shape[0]), flags=cv2.INTER_LINEAR)
            comp_rgba(img, s, x - s.shape[1] / 2, y - s.shape[0] / 2, al * 0.9)
        return img


def paw_path(x0, x1, y, n, stride_y=26, ang=-90):
    """Alternating left/right prints walking horizontally from x0 to x1."""
    out = []
    for i in range(n):
        x = x0 + (x1 - x0) * i / max(1, n - 1)
        out.append((x, y + (stride_y if i % 2 else -stride_y), ang + (6 if i % 2 else -6)))
    return out


# ================================================================== the kitten
class Kitten:
    """gameart2d CC0 kitten: walk cycle -> idle -> happy wink. Sprite frames 542x474."""

    def __init__(self, height=330):
        d = os.path.join(ASSETS, "cats")
        k = height / 474.0
        self.walk = [self._prep(load_rgba(os.path.join(d, f"cat_walk_{i:02d}.png")), k) for i in range(1, 11)]
        self.idle = self._prep(load_rgba(os.path.join(d, "cat_idle_01.png")), k)
        self.jump = self._prep(load_rgba(os.path.join(d, "cat_jump_04.png")), k)
        self.cache = {}

    @staticmethod
    def _prep(im, k):
        im = cv2.resize(im, (int(im.shape[1] * k), int(im.shape[0] * k)), interpolation=cv2.INTER_AREA)
        # soft contact shadow baked under the feet
        h, w = im.shape[:2]
        sh = np.zeros((h, w), np.float32)
        cv2.ellipse(sh, (w // 2, int(h * 0.96)), (int(w * 0.22), int(h * 0.035)), 0, 0, 360, 1.0, -1)
        sh = cv2.GaussianBlur(sh, (0, 0), 6) * 0.45
        a = im[..., 3].astype(np.float32) / 255
        out_a = a + sh * (1 - a)
        rgb = im[..., :3].astype(np.float32) * (a / np.maximum(out_a, 1e-4))[..., None]
        return np.dstack([np.clip(rgb, 0, 255), np.clip(out_a * 255, 0, 255)]).astype(np.uint8)

    def sprite(self, mode, t, flip=False):
        if mode == "walk":
            spr = self.walk[int(t * 14) % 10]
        elif mode == "idle":
            spr = self.idle
        else:
            spr = self.jump
        return spr[:, ::-1] if flip else spr

    def draw(self, img, spr, cx, base_y, alpha=1.0, squash=1.0):
        if squash != 1.0:
            h, w = spr.shape[:2]
            spr = cv2.resize(spr, (int(w / squash ** 0.5), int(h * squash)), interpolation=cv2.INTER_LINEAR)
        comp_rgba(img, spr, cx - spr.shape[1] / 2, base_y - spr.shape[0], alpha)
        return img


# ================================================================== floaters (vector)
class Floaters:
    """Hearts, stars and little cat heads drifting upward (vector, glossy)."""

    def __init__(self, n=18, seed=99, kinds=(shapes.HEART, shapes.STAR, shapes.CAT), p=(0.5, 0.2, 0.3), size=(40, 90)):
        rng = np.random.default_rng(seed)
        side = rng.choice([-1, 1], n)
        self.x = W / 2 + side * rng.uniform(W * 0.2, W * 0.45, n)  # keep the middle (her face) clear
        self.y0 = rng.uniform(H * 0.78, H * 1.15, n)
        self.sp = rng.uniform(55, 120, n)
        self.s = rng.uniform(*size, n)
        self.k = rng.choice(list(kinds), n, p=list(p))
        self.ph = rng.uniform(0, 6.28, n)
        self.st = rng.uniform(0, 3.0, n)
        self.col = np.array([[140, 70, 255], [60, 190, 255], [210, 110, 255], [120, 120, 255], [240, 200, 255]],
                            np.float32)[np.arange(n) % 5]
        self.big = shapes.BigRenderer(W, H)

    def draw(self, img, lt, alpha=1.0):
        age = lt - self.st
        on = age > 0
        if not on.any() or alpha <= 0:
            return img
        x = self.x + 34 * np.sin(self.ph + lt * 1.1)
        y = self.y0 - self.sp * np.maximum(age, 0)
        pos = np.stack([x, y], 1)[on]
        pop = np.clip(age[on] / 0.4, 0, 1)
        lay, m = self.big.render(pos, self.s[on] * (0.3 + 0.7 * pop), 14 * np.sin(self.ph[on] + lt), self.k[on],
                                 self.col[on], np.ones(on.sum()))
        comp_layer(img, lay, m, alpha * 0.92)
        return img
