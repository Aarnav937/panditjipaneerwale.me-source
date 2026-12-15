"""
flowers.py - a directed, petal-by-petal flower bloom drawn entirely in code.

Not stamped sprites: every flower is a small rig of petals, leaves and a centre. Each
petal has its own open time, so outer rings unfurl first, inner rings follow, the whole
head untwists, colour deepens -> brightens, and soft shadows fall from each ring onto the
ring below it. Flowers are placed on an elliptical golden-angle spiral, the hero opens
first in the centre and the rest come in as a wave that rolls out to the screen edges.

Types: rose, marigold, dahlia, daisy, blossom (sakura). Leaves sit behind each head.

    g = Garden(1080, 1920)
    frame_bgr = g.frame(t)          # t = seconds since the bloom started
"""
import math

import cv2
import numpy as np

SS = 2  # supersampling for petal edges

# RGB palette, tuned to the photo (marigold garlands, pink suit, gold bangles, diya light)
PAL = {
    "rose": [(240, 120, 160), (226, 72, 110), (205, 35, 60), (250, 175, 150), (246, 228, 222),
             (190, 120, 210), (250, 150, 120)],
    "marigold": [(250, 140, 20), (252, 186, 30), (240, 100, 20), (255, 205, 60)],
    "dahlia": [(220, 60, 120), (245, 120, 90), (170, 110, 220), (235, 85, 70), (250, 160, 190)],
    "daisy": [(248, 244, 238), (250, 190, 215), (200, 175, 245), (255, 225, 120)],
    "blossom": [(252, 200, 215), (248, 232, 236), (240, 160, 190)],
}
LEAF_GREENS = [(46, 110, 64), (70, 140, 80), (110, 160, 110), (38, 92, 70), (95, 140, 60)]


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
                self._ring(n, L, W, "round", off=R * 0.02, delay=0.06 + 0.11 * i, rng=rng, shade=1 - 0.22 * k,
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
        """Premultiplied BGRA float32 sprite at 1x (includes soft drop shadow), and its top-left."""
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
                bright = 0.72 + 0.28 * min(1.0, max(0.0, p))  # bud is deeper in colour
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
                col[y0:y1, x0:x1] = (reg * (1 - 0.5 * sh[..., None])).astype(np.uint8)
                alpha[y0:y1, x0:x1] = np.maximum(alpha[y0:y1, x0:x1], (sh * 140).astype(np.uint8))
            for pts, pt, bright, ang, L, e in items:
                k = pt["tint"] * bright
                poly(col, pts, bgr(base, k))
                poly(alpha, pts, 255)
                # inner gradient: the base of each petal is deeper
                inner = place_pts(petal_outline(L * 0.5, pt["W"] * SS * 0.55 * min(1.0, e + 0.3), "oval"), ang, c, c,
                                  off=pt["off"] * SS * e)
                poly(col, inner, bgr(base, k * 0.86))
                # rim (darker) + curled tip highlight + a vein
                line(col, pts, bgr(base, k * 0.62), 1, closed=True)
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
            cv2.circle(col, C8, int(cr * 0.12 * g1 * 8), bgr(base, 0.45), -1, cv2.LINE_AA, 3)
            for a, r in self.stamen[:14]:
                q = (c + math.cos(a) * cr * 0.1 * r, c + math.sin(a) * cr * 0.1 * r)
                cv2.circle(col, (int(q[0] * 8), int(q[1] * 8)), int(max(1, cr * 0.018) * 8), bgr((250, 210, 90)), -1,
                           cv2.LINE_AA, 3)
        elif self.center == "swirl":
            for j in range(3):
                rr = cr * (0.05 + 0.05 * j) * g1
                a0 = int(self.rot + j * 120 + tw * 2)
                cv2.ellipse(col, C8, (int(rr * 8), int(rr * 0.8 * 8)), a0, 0, 250, bgr(base, 0.5), max(1, SS),
                            cv2.LINE_AA, 3)
        # ---- down to 1x, then depth: everything darkens toward the heart of the flower
        s1 = S // SS
        colf = cv2.resize(col, (s1, s1), interpolation=cv2.INTER_AREA).astype(np.float32)
        a1 = cv2.resize(alpha, (s1, s1), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
        if getattr(self, "_dark", None) is None or self._dark.shape[0] != s1:
            yy, xx = np.mgrid[0:s1, 0:s1].astype(np.float32)
            d = np.hypot(xx - s1 / 2, yy - s1 / 2) / (R + 1e-6)
            self._dark = (self.dark + (1 - self.dark) * smooth(0.0, 0.85, d))[..., None].astype(np.float32)
        colf *= self._dark
        # soft drop shadow (only darkens what's under the flower)
        shadow = cv2.GaussianBlur(a1, (0, 0), max(2.0, R * 0.08))
        shadow = np.roll(np.roll(shadow, int(R * 0.06), 0), int(R * 0.03), 1) * 0.55
        a_tot = a1 + shadow * (1 - a1)
        out = (np.dstack([colf, a_tot]), (int(round(self.x)) - s1 // 2, int(round(self.y)) - s1 // 2))
        if tau >= 1.0:
            self.cache = out
        return out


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
    """Hero flower opens in the centre, then waves of flowers roll out to the screen edges."""

    def __init__(self, w, h, n=95, seed=4, hero_r=190, spread=2.7, first=0.55):
        rng = np.random.default_rng(seed)
        self.w, self.h = w, h
        cx, cy = w / 2, h / 2
        self.flowers = []
        self.flowers.append(Flower(cx, cy, hero_r, "rose", PAL["rose"][1], 0.0, 1.7, rng, twist=-45))
        golden = math.pi * (3 - math.sqrt(5))
        ax, ay = w * 0.78, h * 0.74  # ellipse that covers the screen
        kinds = ["rose"] * 30 + ["marigold"] * 26 + ["dahlia"] * 16 + ["daisy"] * 18 + ["blossom"] * 10
        for k in range(1, n):
            rn = math.sqrt((k + 0.5) / n)
            a = k * golden + 0.3
            x, y = cx + ax * rn * math.cos(a), cy + ay * rn * math.sin(a)
            x += rng.uniform(-18, 18)
            y += rng.uniform(-18, 18)
            kind = kinds[int(rng.integers(len(kinds)))]
            R = rng.uniform(0.85, 1.1) * (92 + 55 * rn)
            if kind == "blossom":
                R *= 0.7
            if kind == "daisy":
                R *= 0.95
            if x < -R * 0.6 or x > w + R * 0.6 or y < -R * 0.6 or y > h + R * 0.6:
                continue
            st = first + spread * rn ** 1.1 + rng.uniform(0, 0.18)
            pal = PAL[kind]
            self.flowers.append(Flower(x, y, R, kind, pal[int(rng.integers(len(pal)))], st,
                                       rng.uniform(0.95, 1.25), rng, depth=rn))
        # fill any gaps that would show black at the end with small blossoms
        cov = np.zeros((h, w), np.uint8)
        for f in self.flowers:
            cv2.circle(cov, (int(f.x), int(f.y)), int(f.R * 1.05), 255, -1)
        extra = 0
        while extra < 60:
            dist = cv2.distanceTransform(255 - cov, cv2.DIST_L2, 5)
            yx = np.unravel_index(np.argmax(dist), dist.shape)
            if dist[yx] < 16:
                break
            y, x = yx
            rn = min(1.0, math.hypot((x - cx) / ax, (y - cy) / ay))
            kind = ["blossom", "daisy", "marigold"][extra % 3]
            R = min(95.0, max(45.0, dist[yx] * 1.25))
            pal = PAL[kind]
            st = first + spread * rn ** 1.1 + rng.uniform(0.1, 0.3)
            self.flowers.append(Flower(x, y, R, kind, pal[int(rng.integers(len(pal)))], st,
                                       rng.uniform(0.9, 1.1), rng, depth=rn))
            cv2.circle(cov, (int(x), int(y)), int(R * 1.05), 255, -1)
            extra += 1
        # draw order: latest bloomers underneath, so new flowers emerge from behind the bouquet
        self.flowers.sort(key=lambda f: -f.start)
        self.duration = max(f.start + f.dur for f in self.flowers)
        # ambient: pollen motes + a few big out-of-focus petals drifting in front
        self.motes = dict(x=rng.uniform(0, w, 220), y=rng.uniform(0, h, 220), r=rng.uniform(1.0, 3.2, 220),
                          sp=rng.uniform(15, 60, 220), ph=rng.uniform(0, 6.28, 220))
        self.fg = []
        for i in range(9):
            pal = PAL["blossom"] + PAL["rose"][:2]
            self.fg.append(dict(x=rng.uniform(-100, w), y=rng.uniform(-h * 0.6, h * 0.3), vx=rng.uniform(40, 110),
                                vy=rng.uniform(120, 230), s=rng.uniform(40, 80), rot=rng.uniform(0, 360),
                                spin=rng.uniform(-90, 90), col=pal[i % len(pal)], blur=rng.uniform(3, 7)))
        self.full = None

    def base(self, t):
        """Flowers only (no ambient), float32 BGR. Finished flowers are merged into one cached layer."""
        if not hasattr(self, "_order") or t < getattr(self, "_last_t", -1):
            self._order = sorted(self.flowers, key=lambda f: f.start)  # top of the stack first
            self._top = np.zeros((self.h, self.w, 4), np.float32)    # premultiplied, everything finished
            self._ndone = 0
        self._last_t = t
        # flowers finish in roughly start order; a finished flower sits UNDER every earlier one
        while self._ndone < len(self._order) and (t - self._order[self._ndone].start) / self._order[self._ndone].dur >= 1:
            f = self._order[self._ndone]
            spr, org = f.sprite(1.0)
            tmp = np.zeros((self.h, self.w, 4), np.float32)
            composite4(tmp, spr, org)
            self._top += tmp * (1 - self._top[..., 3:4])
            f.cache = None  # free memory, it lives in _top now
            self._ndone += 1
        canvas = np.empty((self.h, self.w, 3), np.float32)
        canvas[:] = (9, 8, 10)
        for f in self._order[self._ndone:][::-1]:
            tau = (t - f.start) / f.dur
            if tau <= 0:
                continue
            spr, org = f.sprite(tau)
            composite(canvas, spr, org)
        canvas *= (1 - self._top[..., 3:4])
        canvas += self._top[..., :3]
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
        # foreground petals (bokeh, close to the lens)
        for p in self.fg:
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
