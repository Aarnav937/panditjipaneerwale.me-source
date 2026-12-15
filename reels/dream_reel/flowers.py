"""
flowers.py - a directed, petal-by-petal flower bloom drawn entirely in code.

Not stamped sprites: every flower is a small rig of petals, leaves and a centre. Each
petal has its own open time, so outer rings unfurl first, inner rings follow, the whole
head untwists, colour deepens -> brightens, and soft shadows fall from each ring onto the
ring below it. Flowers sit in concentric rings (a mandala): the hero opens first in the
centre, then ring 1, ring 2, ring 3... each sweeping round the circle.

Types: rose, marigold, dahlia, daisy, blossom (sakura). Leaves sit behind each head.

    g = Garden(1080, 1920)
    frame_bgr = g.frame(t)          # t = seconds since the bloom started
"""
import math

import cv2
import numpy as np

SS = 2  # supersampling for petal edges

# RGB palette: saturated, festive, no muddy tones
PAL = {
    "rose": [(255, 40, 120), (255, 30, 70), (255, 105, 170), (255, 120, 60), (190, 60, 255)],
    "marigold": [(255, 150, 0), (255, 205, 0), (255, 105, 0)],
    "dahlia": [(255, 0, 140), (175, 70, 255), (255, 70, 80), (255, 120, 210)],
    "daisy": [(255, 255, 255), (255, 165, 215), (195, 150, 255), (255, 235, 70)],
    "blossom": [(255, 170, 205), (255, 250, 250), (255, 120, 180)],
}
LEAF_GREENS = [(40, 170, 80), (70, 200, 90), (20, 140, 70), (110, 210, 80)]


def ease_out_back(x, s=1.5):
    x = min(max(x, 0.0), 1.0) - 1
    return 1 + (s + 1) * x ** 3 + s * x ** 2


def ease_out(x):
    x = min(max(x, 0.0), 1.0)
    return 1 - (1 - x) ** 3


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def bgr(rgb, k=1.0, add=0.0):
    return tuple(float(min(255, max(0, c * k + add))) for c in rgb[::-1])


# ----------------------------------------------------------------- petal geometry
def petal_outline(L, W, kind, n=28, seed=0):
    """Closed outline of one petal in local coords: base at (0,0), tip at (L,0)."""
    u = np.linspace(0, 1, n)
    if kind == "round":
        w = u ** 0.55 * (1 - u) ** 0.28
    elif kind == "oval":
        w = u ** 0.6 * (1 - u) ** 0.55
    elif kind == "pointed":
        w = u ** 0.75 * (1 - u) ** 0.95
    elif kind == "leaf":
        w = u ** 0.7 * (1 - u) ** 0.85
    else:  # notched / ruffle start from round
        w = u ** 0.5 * (1 - u) ** 0.22
    w = w / w.max() * W / 2
    left = np.stack([u * L, w], 1)
    right = np.stack([u * L, -w], 1)[::-1]
    if kind == "notched":  # sakura notch at the tip
        tip = np.array([[L * 0.86, 0.0]])
        pts = np.concatenate([left[:-2], tip, right[2:]])
    elif kind == "ruffle":  # marigold: frilly tip
        rng = np.random.default_rng(seed)
        k = np.linspace(-1, 1, 9)
        arc = np.stack([L * (0.93 + 0.07 * np.sqrt(1 - k ** 2)) - L * 0.06 * (np.arange(9) % 2) * rng.uniform(0.6, 1.2, 9),
                        k * W / 2 * 0.85], 1)
        cut = int(n * 0.86)
        pts = np.concatenate([left[:cut], arc[::-1], right[n - cut:]])
    else:
        pts = np.concatenate([left, right])
    return pts


def place_pts(pts, ang, cx, cy, off=0.0):
    a = math.radians(ang)
    ca, sa = math.cos(a), math.sin(a)
    x = pts[:, 0] + off
    y = pts[:, 1]
    return np.stack([cx + x * ca - y * sa, cy + x * sa + y * ca], 1)


def poly(img, pts, col, shift=3):
    p = np.round(pts * (1 << shift)).astype(np.int32)
    cv2.fillPoly(img, [p], col, cv2.LINE_AA, shift)


def line(img, pts, col, th=1, shift=3, closed=False):
    p = np.round(pts * (1 << shift)).astype(np.int32)
    cv2.polylines(img, [p], closed, col, th, cv2.LINE_AA, shift)


# ----------------------------------------------------------------- one flower rig
class Flower:
    def __init__(self, x, y, R, kind, rgb, start, dur, rng, twist=None, leaves=True, depth=0.0):
        self.x, self.y, self.R, self.kind, self.rgb = x, y, R, kind, rgb
        self.start, self.dur, self.depth = start, dur, depth
        self.twist = rng.uniform(-38, 38) if twist is None else twist
        self.rot = rng.uniform(0, 360)
        self.cache = None
        self.rings = []  # list of rings, outer first; each ring = list of petal dicts
        if kind == "rose":
            nr = 6
            for i in range(nr):
                k = i / (nr - 1)
                n = [7, 7, 6, 6, 5, 4][i]
                L = R * (0.98 - 0.66 * k)
                W = L * (1.05 - 0.15 * k)
                self._ring(n, L, W, "round", off=R * 0.02, delay=0.06 + 0.11 * i, rng=rng,
                           shade=(1.1 - 0.32 * k) * (1.0 if i % 2 == 0 else 0.9),
                           ang0=i * 31 + rng.uniform(-8, 8))
            self.center = "swirl"
            self.dark = 0.6
        elif kind == "marigold":
            nr = 7
            for i in range(nr):
                k = i / (nr - 1)
                n = int(15 - 5 * k)
                L = R * (1.0 - 0.72 * k)
                self._ring(n, L, L * 0.62, "ruffle", off=R * 0.03, delay=0.05 + 0.085 * i, rng=rng,
                           shade=1 - 0.18 * k, ang0=i * 23.0)
            self.center = "deep"
            self.dark = 0.55
        elif kind == "dahlia":
            nr = 5
            for i in range(nr):
                k = i / (nr - 1)
                n = int(13 - 3 * k)
                L = R * (1.0 - 0.62 * k)
                self._ring(n, L, L * 0.42, "pointed", off=R * 0.05, delay=0.05 + 0.1 * i, rng=rng,
                           shade=1 - 0.2 * k, ang0=i * 360 / n / 2 + rng.uniform(-5, 5))
            self.center = "dot"
            self.dark = 0.55
        elif kind == "daisy":
            n = int(rng.integers(13, 18))
            self._ring(n, R, R * 0.27, "oval", off=R * 0.12, delay=0.05, rng=rng, shade=1.0, ang0=0)
            self._ring(n, R * 0.88, R * 0.25, "oval", off=R * 0.12, delay=0.14, rng=rng, shade=0.96,
                       ang0=180 / n)
            self.center = "disk"
            self.dark = 0.82
        else:  # blossom
            self._ring(5, R, R * 0.95, "notched", off=R * 0.04, delay=0.05, rng=rng, shade=1.0, ang0=0)
            self.center = "stamens"
            self.dark = 0.75
        self.leaves = []
        if leaves:
            nl = int(rng.integers(2, 5))
            a0 = rng.uniform(0, 360)
            for j in range(nl):
                self.leaves.append(dict(ang=a0 + j * 360 / nl + rng.uniform(-25, 25),
                                        L=R * rng.uniform(1.15, 1.5), W=R * rng.uniform(0.45, 0.6),
                                        col=LEAF_GREENS[int(rng.integers(len(LEAF_GREENS)))],
                                        delay=rng.uniform(0.0, 0.08)))
        self.stamen = [(rng.uniform(0, 2 * math.pi), rng.uniform(0, 1)) for _ in range(36)]
        self.span = 1.55 * R if leaves else 1.12 * R

    def _ring(self, n, L, W, shape, off, delay, rng, shade, ang0):
        ring = []
        for p in range(n):
            ring.append(dict(ang=ang0 + p * 360 / n + rng.uniform(-6, 6), L=L * rng.uniform(0.92, 1.06),
                             W=W * rng.uniform(0.9, 1.08), shape=shape, off=off,
                             delay=delay + rng.uniform(0, 0.06), tint=rng.uniform(0.94, 1.05) * shade,
                             seed=int(rng.integers(1 << 30))))
        self.rings.append(ring)

    # tau: 0..1 bloom progress (>1 = fully open)
    def sprite(self, tau):
        """Premultiplied BGRA float32 sprite at 1x (includes soft drop shadow)."""
        if tau >= 1.0 and self.cache is not None:
            return self.cache
        R = self.R
        half = int(math.ceil(self.span + R * 0.25)) + 4
        S = 2 * half * SS
        c = S / 2
        col = np.zeros((S, S, 3), np.uint8)   # drawn over black with AA = premultiplied colour
        alpha = np.zeros((S, S), np.uint8)
        tw = self.twist * (1 - ease_out(tau))
        grow = ease_out(min(1.0, tau / 0.18))  # the bud appears
        # ---- leaves (behind everything)
        for lf in self.leaves:
            p = (tau - lf["delay"]) / 0.55
            if p <= 0:
                continue
            e = ease_out_back(p, 1.2)
            L, W = lf["L"] * SS * e, lf["W"] * SS * (0.4 + 0.6 * min(1, e))
            ang = self.rot + lf["ang"] + tw * 0.6
            a = math.radians(ang)
            d = np.array([math.cos(a), math.sin(a)])
            nrm = np.array([-d[1], d[0]])
            b0 = np.array([c, c]) + d * R * SS * 0.15
            pts = place_pts(petal_outline(L, W, "leaf"), ang, c, c, off=R * SS * 0.15)
            g = lf["col"]
            poly(col, pts, bgr(g, 1.0))
            poly(alpha, pts, 255)
            half_pts = np.concatenate([pts[: len(pts) // 2], [b0]])  # folded: one half darker
            poly(col, half_pts, bgr(g, 0.78))
            line(col, np.array([b0, b0 + d * L * 0.92]), bgr(g, 1.35, 12), max(1, SS))
            for v in np.linspace(0.18, 0.75, 5):
                o = b0 + d * L * v
                for sgn in (1, -1):
                    line(col, np.array([o, o + (d * 0.55 + nrm * sgn) * W * 0.42]), bgr(g, 1.2, 6), 1)
        # ---- petals, ring by ring (outer -> inner); each ring casts a soft shadow on what's below
        base = self.rgb
        for ri, ring in enumerate(self.rings):
            items = []
            for pt in ring:
                p = (tau - pt["delay"]) / 0.62
                e = ease_out_back(p, 1.6) if p > 0 else 0.0
                e = max(e, 0.12) * grow  # closed-bud size before it opens
                L = pt["L"] * SS * (0.18 + 0.82 * e)
                W = pt["W"] * SS * (0.4 + 0.6 * min(1.0, e))
                ang = self.rot + pt["ang"] + tw * (1 + 0.25 * ri)
                pts = place_pts(petal_outline(L, W, pt["shape"], seed=pt["seed"]), ang, c, c, off=pt["off"] * SS * e)
                bright = 0.85 + 0.15 * min(1.0, max(0.0, p))  # bud is deeper in colour
                items.append((pts, pt, bright, ang, L, e))
            # shadow of this ring onto the layers below (worked on a crop at 1/4 res)
            allp = np.concatenate([it[0] for it in items])
            off = np.array([R * SS * 0.03, R * SS * 0.05])
            sig = max(1.5, R * SS * 0.05)
            x0 = int(max(0, allp[:, 0].min() - 3 * sig)); x1 = int(min(S, allp[:, 0].max() + off[0] + 3 * sig))
            y0 = int(max(0, allp[:, 1].min() - 3 * sig)); y1 = int(min(S, allp[:, 1].max() + off[1] + 3 * sig))
            if x1 - x0 > 8 and y1 - y0 > 8:
                q = 4
                sh = np.zeros(((y1 - y0) // q + 1, (x1 - x0) // q + 1), np.uint8)
                for it in items:
                    poly(sh, (it[0] + off - np.array([x0, y0])) / q, 255)
                sh = cv2.GaussianBlur(sh.astype(np.float32) / 255, (0, 0), sig / q)
                sh = cv2.resize(sh, (x1 - x0, y1 - y0))
                reg = col[y0:y1, x0:x1].astype(np.float32)
                col[y0:y1, x0:x1] = (reg * (1 - 0.26 * sh[..., None])).astype(np.uint8)
                alpha[y0:y1, x0:x1] = np.maximum(alpha[y0:y1, x0:x1], (sh * 90).astype(np.uint8))
            for pts, pt, bright, ang, L, e in items:
                k = pt["tint"] * bright
                poly(col, pts, bgr(base, k))
                poly(alpha, pts, 255)
                # inner gradient: the base of each petal is deeper
                inner = place_pts(petal_outline(L * 0.5, pt["W"] * SS * 0.55 * min(1.0, e + 0.3), "oval"), ang, c, c,
                                  off=pt["off"] * SS * e)
                poly(col, inner, bgr(base, k * 0.93))
                # rim (darker) + curled tip highlight + a vein
                line(col, pts, bgr(base, k * 0.74), 1, closed=True)
                n = len(pts)
                line(col, pts[int(n * 0.30):int(n * 0.70)], bgr(base, k * 1.22, 28), max(1, SS))
                a = math.radians(ang)
                o = np.array([c, c]) + np.array([math.cos(a), math.sin(a)]) * pt["off"] * SS * e
                d = np.array([math.cos(a), math.sin(a)])
                line(col, np.array([o + d * L * 0.08, o + d * L * 0.62]), bgr(base, k * 0.8), 1)
        # ---- centre
        cr = R * SS
        g1 = grow
        C8 = (int(c * 8), int(c * 8))
        if self.center == "disk":
            rr = cr * 0.26 * g1
            cv2.circle(col, C8, int(rr * 8), bgr((200, 120, 20)), -1, cv2.LINE_AA, 3)
            cv2.circle(col, C8, int(rr * 0.8 * 8), bgr((245, 185, 40)), -1, cv2.LINE_AA, 3)
            for a, r in self.stamen:
                q = (c + math.cos(a) * r * rr * 0.85, c + math.sin(a) * r * rr * 0.85)
                cv2.circle(col, (int(q[0] * 8), int(q[1] * 8)), int(max(1, rr * 0.08) * 8),
                           bgr((255, 225, 110)) if r > 0.4 else bgr((180, 100, 20)), -1, cv2.LINE_AA, 3)
            cv2.circle(alpha, C8, int(rr * 8), 255, -1, cv2.LINE_AA, 3)
        elif self.center == "stamens":
            rr = cr * 0.42 * g1
            cv2.circle(col, C8, int(cr * 0.14 * g1 * 8), bgr(base, 0.7), -1, cv2.LINE_AA, 3)
            for a, r in self.stamen[:16]:
                q = (c + math.cos(a) * rr * (0.6 + 0.4 * r), c + math.sin(a) * rr * (0.6 + 0.4 * r))
                line(col, np.array([[c, c], q]), bgr((200, 90, 120)), 1)
                cv2.circle(col, (int(q[0] * 8), int(q[1] * 8)), int(max(1.2, cr * 0.03) * 8), bgr((255, 215, 90)), -1,
                           cv2.LINE_AA, 3)
        elif self.center == "dot":
            cv2.circle(col, C8, int(cr * 0.14 * g1 * 8), bgr((255, 190, 20)), -1, cv2.LINE_AA, 3)
            for a, r in self.stamen[:22]:
                q = (c + math.cos(a) * cr * 0.12 * r, c + math.sin(a) * cr * 0.12 * r)
                cv2.circle(col, (int(q[0] * 8), int(q[1] * 8)), int(max(1, cr * 0.022) * 8), bgr((255, 245, 150)), -1,
                           cv2.LINE_AA, 3)
        elif self.center == "deep":  # marigold: a bright tuft of tiny florets
            for a, r in self.stamen:
                q = (c + math.cos(a) * cr * 0.13 * r * g1, c + math.sin(a) * cr * 0.13 * r * g1)
                cv2.circle(col, (int(q[0] * 8), int(q[1] * 8)), int(max(1, cr * 0.03) * 8), bgr(base, 1.2, 40), -1,
                           cv2.LINE_AA, 3)
        elif self.center == "swirl":
            for j in range(3):
                rr = cr * (0.05 + 0.05 * j) * g1
                a0 = int(self.rot + j * 120 + tw * 2)
                cv2.ellipse(col, C8, (int(rr * 8), int(rr * 0.8 * 8)), a0, 0, 250, bgr(base, 1.15, 25), max(1, SS),
                            cv2.LINE_AA, 3)
        # ---- down to 1x
        s1 = S // SS
        colf = cv2.resize(col, (s1, s1), interpolation=cv2.INTER_AREA).astype(np.float32)
        a1 = cv2.resize(alpha, (s1, s1), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
        # soft drop shadow (only darkens what's under the flower)
        shadow = cv2.GaussianBlur(a1, (0, 0), max(2.0, R * 0.08))
        shadow = np.roll(np.roll(shadow, int(R * 0.06), 0), int(R * 0.03), 1) * 0.55
        a_tot = a1 + shadow * (1 - a1)
        spr = np.dstack([colf, a_tot])
        if tau >= 1.0:
            self.cache = spr
        return spr

    def origin(self, spr):
        return int(round(self.x)) - spr.shape[1] // 2, int(round(self.y)) - spr.shape[0] // 2


def composite(canvas, spr, origin):
    """canvas float32 BGR 0..255, spr premultiplied BGRA."""
    h, w = canvas.shape[:2]
    sh, sw = spr.shape[:2]
    x0, y0 = origin
    xs, ys, xe, ye = max(0, x0), max(0, y0), min(w, x0 + sw), min(h, y0 + sh)
    if xs >= xe or ys >= ye:
        return
    s = spr[ys - y0:ye - y0, xs - x0:xe - x0]
    reg = canvas[ys:ye, xs:xe]
    reg *= (1 - s[..., 3:4])
    reg += s[..., :3]


def composite4(dst, spr, origin):
    """Premultiplied over, into a premultiplied BGRA float buffer (dst is the bottom)."""
    h, w = dst.shape[:2]
    sh, sw = spr.shape[:2]
    x0, y0 = origin
    xs, ys, xe, ye = max(0, x0), max(0, y0), min(w, x0 + sw), min(h, y0 + sh)
    if xs >= xe or ys >= ye:
        return
    s = spr[ys - y0:ye - y0, xs - x0:xe - x0]
    reg = dst[ys:ye, xs:xe]
    reg *= (1 - s[..., 3:4])
    reg += s


# ----------------------------------------------------------------- the garden
class Garden:
    """A mandala of flowers. The hero opens in the centre, then ring 1, ring 2, ring 3...
    each ring blooms in a sweep around the circle, small blossoms bead the gaps between
    rings, and the rings turn gently in alternating directions before settling."""

    # (kind, colours) per ring, cycling outward
    RINGS = [("marigold", [(255, 205, 0), (255, 150, 0)]),
             ("dahlia", [(255, 0, 140), (175, 70, 255)]),
             ("rose", [(255, 30, 70), (255, 105, 170)]),
             ("daisy", [(255, 255, 255), (255, 165, 215)]),
             ("marigold", [(255, 105, 0), (255, 205, 0)]),
             ("rose", [(190, 60, 255), (255, 40, 120)]),
             ("dahlia", [(255, 70, 80), (255, 120, 210)]),
             ("daisy", [(195, 150, 255), (255, 235, 70)])]

    def __init__(self, w, h, seed=4, hero_r=165, ring_gap=0.8, sweep=0.55, dur=1.35, spin=11.0):
        rng = np.random.default_rng(seed)
        self.w, self.h = w, h
        cx, cy = w / 2, h / 2
        self.cx, self.cy = cx, cy
        far = math.hypot(w / 2, h / 2)
        self.flowers = []
        hero = Flower(cx, cy, hero_r, "rose", (255, 40, 120), 0.0, 1.9, rng, twist=-50)
        hero.ring, hero.r, hero.theta, hero.key = 0, 0.0, 0.0, 0
        self.flowers.append(hero)
        r_out = hero_r * 0.92
        k = 1
        while True:
            R = min(150.0, 72 + 11 * k)
            r = r_out + R * 0.86
            if r - R > far:
                break
            n = max(6, int(round(2 * math.pi * r / (1.72 * R))))
            kind, cols = self.RINGS[(k - 1) % len(self.RINGS)]
            Rk = R * (0.8 if kind == "daisy" else 1.0)
            s0 = 0.75 + (k - 1) * ring_gap
            off = (k % 2) * math.pi / n
            for j in range(n):
                th = off + 2 * math.pi * j / n
                f = Flower(0, 0, Rk, kind, cols[j % len(cols)], s0 + sweep * j / n + rng.uniform(0, 0.05), dur, rng,
                           leaves=True)
                f.ring, f.r, f.theta, f.key = k, r, th, 2 * k
                self.flowers.append(f)
            # little blossoms beading the boundary to the next ring
            rb = r + R * 0.95
            for j in range(n):
                th = off + 2 * math.pi * (j + 0.5) / n
                pal = PAL["blossom"]
                f = Flower(0, 0, R * 0.36, "blossom", pal[j % len(pal)], s0 + 0.35 + sweep * j / n, dur * 0.8, rng,
                           leaves=False)
                f.ring, f.r, f.theta, f.key = k, rb, th, 2 * k + 1
                self.flowers.append(f)
            r_out = r + R * 0.8
            k += 1
        self.nrings = k - 1
        self.duration = max(f.start + f.dur for f in self.flowers) + 0.2
        self.spin = spin
        # draw order: outer rings first (bottom), the hero last (top)
        self.flowers.sort(key=lambda f: -f.key)
        self.motes = dict(x=rng.uniform(0, w, 220), y=rng.uniform(0, h, 220), r=rng.uniform(1.0, 3.2, 220),
                          sp=rng.uniform(15, 60, 220), ph=rng.uniform(0, 6.28, 220))
        self.fg = []
        for i in range(9):
            pal = PAL["blossom"] + PAL["rose"][:2]
            self.fg.append(dict(x=rng.uniform(-100, w), y=rng.uniform(-h * 0.6, h * 0.3), vx=rng.uniform(30, 80),
                                vy=rng.uniform(80, 160), s=rng.uniform(40, 80), rot=rng.uniform(0, 360),
                                spin=rng.uniform(-90, 90), col=pal[i % len(pal)], blur=rng.uniform(3, 7)))

    def ring_angle(self, ring, t):
        """Rings turn in alternating directions, then settle by the end of the bloom."""
        if ring == 0:
            return 0.0
        sgn = 1 if ring % 2 else -1
        amp = math.radians(self.spin) * (1 + 0.15 * ring)
        return sgn * amp * float(smooth(0.0, self.duration, t))

    def base(self, t):
        canvas = np.empty((self.h, self.w, 3), np.float32)
        canvas[:] = (9, 8, 10)
        for f in self.flowers:
            tau = (t - f.start) / f.dur
            if tau <= 0:
                continue
            a = f.theta + self.ring_angle(f.ring, t)
            f.x = self.cx + f.r * math.cos(a)
            f.y = self.cy + f.r * math.sin(a)
            m = f.span + f.R * 0.3
            if f.x < -m or f.x > self.w + m or f.y < -m or f.y > self.h + m:
                continue
            spr = f.sprite(tau)
            composite(canvas, spr, f.origin(spr))
        return canvas

    def ambient(self, canvas, t, strength=1.0):
        m = self.motes
        x = (m["x"] + 18 * np.sin(m["ph"] + t * 0.9)) % self.w
        y = (m["y"] - m["sp"] * t) % self.h
        glow = np.zeros((self.h // 2, self.w // 2), np.float32)
        tw = 0.5 + 0.5 * np.sin(m["ph"] * 3 + t * 4.0)
        for xi, yi, ri, ti in zip(x, y, m["r"], tw):
            cv2.circle(glow, (int(xi / 2 * 4), int(yi / 2 * 4)), int(ri * 2), float(ti), -1, cv2.LINE_AA, 2)
        glow = cv2.resize(cv2.GaussianBlur(glow, (0, 0), 1.2), (self.w, self.h))
        canvas += glow[..., None] * np.array([150, 215, 255], np.float32) * 0.9 * strength
        for p in self.fg:  # out-of-focus petals close to the lens
            px, py = p["x"] + p["vx"] * t, p["y"] + p["vy"] * t
            if py > self.h + 100:
                continue
            S = int(p["s"] * 2.6)
            spr = np.zeros((S, S), np.float32)
            pts = place_pts(petal_outline(p["s"], p["s"] * 0.8, "notched"), p["rot"] + p["spin"] * t, S / 2 - p["s"] / 2,
                            S / 2, off=0)
            poly(spr, pts, 1.0)
            spr = cv2.GaussianBlur(spr, (0, 0), p["blur"]) * 0.85 * strength
            colr = np.array(bgr(p["col"]), np.float32)
            x0, y0 = int(px - S / 2), int(py - S / 2)
            xs, ys, xe, ye = max(0, x0), max(0, y0), min(self.w, x0 + S), min(self.h, y0 + S)
            if xs >= xe or ys >= ye:
                continue
            a = spr[ys - y0:ye - y0, xs - x0:xe - x0, None]
            canvas[ys:ye, xs:xe] = canvas[ys:ye, xs:xe] * (1 - a) + colr * a
        return canvas

    def frame(self, t, ambient=1.0):
        c = self.base(t)
        if ambient > 0:
            c = self.ambient(c, t, ambient)
        return np.clip(c, 0, 255).astype(np.uint8)
