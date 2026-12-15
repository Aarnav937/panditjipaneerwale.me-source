"""
swarm3.py - the particle story after the mandala.

  shatter   a shockwave rolls out from the centre; wherever it passes, the mandala breaks
            into big glossy hearts, stars and kawaii cat heads that burst outward
  vortex    they get caught in a slow galaxy swirl (+ curl-noise turbulence)
  CAT       ...and pour into a giant kawaii cat face, which breathes and winks
  LOVE CAT  the face dissolves into a sitting cat whose tail is a heart - the heart beats twice
  HER       everything flies off on curved paths and builds her portrait, biggest shapes first

Every particle keeps its identity the whole way, so motion is continuous: each phase is a
morph from wherever the particle is to its next target (lerp chain + perpendicular curl).
"""
import math
import os

import cv2
import numpy as np

import fx
import shapes

W, H = 1080, 1920
HERE = os.path.dirname(os.path.abspath(__file__))


def ease_io(x):
    x = np.clip(x, 0, 1)
    return np.where(x < 0.5, 4 * x ** 3, 1 - (-2 * x + 2) ** 3 / 2)


def ease_out_back(x, s=1.25):
    x = np.clip(x, 0, 1) - 1
    return 1 + (s + 1) * x ** 3 + s * x ** 2


def saturate(col, k):
    g = col.mean(1, keepdims=True)
    return np.clip(g + (col - g) * k, 0, 255)


# ------------------------------------------------------------------ formation targets
def sample_formation(img, mask, n, rng, smin=16, smax=78, edge_w=5.0):
    """n target points inside mask (uint8), denser on edges/features; colour from img; size from
    distance to the nearest edge (big shapes inside, small ones trace outlines)."""
    m = (mask > 127).astype(np.uint8)
    lum = img.astype(np.float32).mean(2)
    feat = cv2.Canny(np.clip(lum, 0, 255).astype(np.uint8), 30, 90)
    edge = cv2.dilate(cv2.Canny(m * 255, 50, 150) | feat, np.ones((5, 5), np.uint8))
    wmap = (1.0 + edge_w * (edge > 0)) * m
    p = wmap.ravel().astype(np.float64)
    p /= p.sum()
    idx = rng.choice(len(p), n, replace=False, p=p)
    ys, xs = np.unravel_index(idx, m.shape)
    xs = xs + rng.uniform(-0.5, 0.5, n)
    ys = ys + rng.uniform(-0.5, 0.5, n)
    # distance to a colour/shape edge decides size
    inv = ((edge == 0) & (m > 0)).astype(np.uint8)
    dist = cv2.distanceTransform(inv, cv2.DIST_L2, 5)
    d = dist[ys.astype(int), xs.astype(int)]
    size = np.clip(d * 1.5 + smin, smin, smax) * rng.uniform(0.85, 1.1, n)
    col = cv2.GaussianBlur(img.astype(np.float32), (0, 0), 1.5)[ys.astype(int), xs.astype(int)]
    return np.stack([xs, ys], 1).astype(np.float32), size.astype(np.float32), col.astype(np.float32)


def match_by_angle(src, dst, c):
    """Permutation p so that particle i goes to dst[p[i]]: both sorted by angle around c
    (then radius), which keeps paths from crossing chaotically."""
    def key(P):
        v = P - c
        a = np.arctan2(v[:, 1], v[:, 0])
        r = np.linalg.norm(v, axis=1)
        return a + 1e-4 * r / (r.max() + 1)
    si = np.argsort(key(src))
    di = np.argsort(key(dst))
    p = np.empty(len(src), np.int64)
    p[si] = di
    return p


def cat_face_image(cx, cy, s):
    """The giant heart-eyed kawaii cat (vector), rendered once as a colour reference."""
    img = np.zeros((H, W, 3), np.uint8)
    mask = np.zeros((H, W), np.uint8)
    shapes.draw_cat(img, mask, cx, cy, s, 0.0, (195, 160, 255))
    f = img.astype(np.float32)
    lum = f.mean(2)
    dark = (lum < 90) & (mask > 0)
    f[dark] = (215, 90, 190)  # outline/mouth: bright violet so the lines read on black
    img = np.clip(f, 0, 255).astype(np.uint8)
    m2 = np.zeros_like(mask)
    fur = tuple(float(min(255, v * 1.04 + 8)) for v in (195, 160, 255))
    # paint over the forehead gloss (it reads as a white blob in particles) and the round eyes
    cv2.ellipse(img, (int(cx - 0.17 * s), int(cy - 0.1 * s)), (int(0.13 * s), int(0.07 * s)), 0, 0, 360, fur, -1,
                cv2.LINE_AA)
    for sg in (-1, 1):
        cv2.ellipse(img, (int(cx + sg * 0.18 * s), int(cy + 0.06 * s)), (int(0.085 * s), int(0.105 * s)), 0, 0, 360,
                    fur, -1, cv2.LINE_AA)
    for sg in (-1, 1):  # heart eyes
        shapes.draw_big(img, m2, shapes.HEART, cx + sg * 0.18 * s, cy + 0.065 * s, 0.22 * s, sg * -8, (70, 40, 245))
    nose = np.array([[cx - 0.06 * s, cy + 0.145 * s], [cx + 0.06 * s, cy + 0.145 * s], [cx, cy + 0.205 * s]])
    cv2.fillPoly(img, [np.round(nose * 16).astype(np.int32)], (150, 90, 255), cv2.LINE_AA, 4)
    return img, mask


def love_cat_image(cx, cy, width):
    """Heart-tail cat silhouette (openclipart 293789, CC0) filled with a violet->pink gradient,
    the heart tail in hot pink-red."""
    a = cv2.imread(os.path.join(HERE, "assets", "cats", "openclipart_293789.png"), cv2.IMREAD_UNCHANGED)[..., 3]
    k = width / a.shape[1]
    a = cv2.resize(a, (int(a.shape[1] * k), int(a.shape[0] * k)), interpolation=cv2.INTER_AREA)
    h, w = a.shape
    x0, y0 = int(cx - w / 2), int(cy - h / 2)
    mask = np.zeros((H, W), np.uint8)
    mask[y0:y0 + h, x0:x0 + w] = a
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    u = np.clip(((xx - x0) / w * 0.45 + (yy - y0) / h * 0.75), 0, 1)[..., None]
    c0 = np.array([255, 90, 150], np.float32)   # violet (BGR)
    c1 = np.array([200, 90, 255], np.float32)   # pink
    c2 = np.array([90, 170, 255], np.float32)   # warm gold
    img = np.where(u < 0.55, c0 * (1 - u / 0.55) + c1 * (u / 0.55), c1 * (1 - (u - 0.55) / 0.45) + c2 * ((u - 0.55) / 0.45))
    heart = (xx > x0 + w * 0.56) & (yy < y0 + h * 0.76)
    img[heart] = (90, 40, 255)
    img *= (mask[..., None] > 0)
    hc = (x0 + w * 0.785, y0 + h * 0.47)  # heart centre
    return img.astype(np.uint8), mask, heart & (mask > 127), hc


# ------------------------------------------------------------------ the swarm
class Swarm3:
    def __init__(self, mandala, picture, focus, mix, center, seed=11):
        rng = np.random.default_rng(seed)
        self.c = np.array(center, np.float32)
        T = shapes.big_mosaic(picture, focus=focus, mix=mix)
        n = self.n = len(T["size"])
        self.kind = T["kind"].astype(np.int64)
        self.flip = T["flip"].astype(np.float32)
        self.level = T["level"]
        self.t_pos = T["pos"].astype(np.float32)
        self.t_size = T["size"].astype(np.float32)
        self.t_rot = T["rot"].astype(np.float32)
        self.t_col = np.clip(saturate(T["col"].astype(np.float32), 1.3) * 1.05, 0, 255)
        # --- sources on the mandala (weighted by brightness: the shapes come out of flowers)
        lum = cv2.resize(mandala, (W // 4, H // 4)).astype(np.float32).mean(2)
        p = (lum.ravel() + 2) ** 1.5
        p /= p.sum()
        idx = rng.choice(len(p), n, replace=True, p=p)
        sy, sx = np.unravel_index(idx, lum.shape)
        sx = sx * 4 + rng.uniform(0, 4, n)
        sy = sy * 4 + rng.uniform(0, 4, n)
        self.s_pos = np.stack([sx, sy], 1).astype(np.float32)
        mb = cv2.GaussianBlur(mandala.astype(np.float32), (0, 0), 5)
        self.s_col = saturate(mb[sy.astype(int).clip(0, H - 1), sx.astype(int).clip(0, W - 1)], 1.25)
        self.s_size = np.clip(self.t_size * rng.uniform(0.45, 0.75, n), 22, 130).astype(np.float32)
        v = self.s_pos - self.c
        self.r0 = np.linalg.norm(v, axis=1) + 1e-3
        self.th0 = np.arctan2(v[:, 1], v[:, 0])
        self.wave_speed = 1250.0
        self.d_delay = (self.r0 / self.wave_speed + rng.uniform(0, 0.12, n)).astype(np.float32)
        self.burst = rng.uniform(160, 520, n).astype(np.float32)
        self.phase = rng.uniform(0, 2 * np.pi, n).astype(np.float32)
        self.rot0 = rng.uniform(-30, 30, n).astype(np.float32)
        self.spin = (rng.choice([-1, 1], n) * rng.uniform(20, 90, n)).astype(np.float32)
        # --- formation 1: giant kawaii cat face
        fc = (W / 2, H * 0.47)
        self.cat_s = 900
        img1, m1 = cat_face_image(fc[0], fc[1], self.cat_s)
        P1, S1, C1 = sample_formation(img1, m1, n, rng, smin=16, smax=70)
        p1 = match_by_angle(self.s_pos, P1, self.c)
        self.f1_pos, self.f1_size, self.f1_col = P1[p1], S1[p1], saturate(C1[p1], 1.15)
        self.f1_rot = rng.uniform(-15, 15, n).astype(np.float32)
        ex, ey = fc[0] + 0.18 * self.cat_s, fc[1] + 0.065 * self.cat_s
        d = ((self.f1_pos[:, 0] - ex) / (0.115 * self.cat_s)) ** 2 + ((self.f1_pos[:, 1] - ey) / (0.11 * self.cat_s)) ** 2
        self.wink_eye = (d < 1.0).astype(np.float32)
        self.eye_y = ey
        self.f1_c = np.array(fc, np.float32)
        # --- formation 2: sitting cat with a heart tail
        img2, m2, heart_m, hc = love_cat_image(W / 2, H * 0.5, 1010)
        P2, S2, C2 = sample_formation(img2, m2, n, rng, smin=14, smax=70, edge_w=7.0)
        p2 = match_by_angle(self.f1_pos, P2, self.f1_c)
        self.f2_pos, self.f2_size, self.f2_col = P2[p2], S2[p2], C2[p2]
        self.f2_rot = rng.uniform(-12, 12, n).astype(np.float32)
        self.in_heart = heart_m[self.f2_pos[:, 1].astype(int).clip(0, H - 1), self.f2_pos[:, 0].astype(int).clip(0, W - 1)]
        self.hc = np.array(hc, np.float32)
        self.f2_c = np.array([W / 2, H * 0.5], np.float32)
        # --- timings (seconds after the shockwave)
        self.T1, self.T2, self.T3 = 2.4, 6.0, 9.3
        self.d1 = (rng.uniform(0, 0.45, n) + 0.2 * (1 - (np.arctan2(*(self.s_pos - self.c).T[::-1]) + np.pi) / (2 * np.pi))).astype(np.float32)
        self.d2 = rng.uniform(0, 0.55, n).astype(np.float32)
        self.d3 = (self.level * 0.5 + rng.uniform(0, 0.6, n)).astype(np.float32)
        self.dur1, self.dur2, self.dur3 = 1.7, 1.5, 2.7
        self.curl1 = (rng.uniform(-1, 1, n) * 260).astype(np.float32)
        self.curl2 = (rng.uniform(-1, 1, n) * 200).astype(np.float32)
        self.curl3 = (rng.uniform(-1, 1, n) * 320).astype(np.float32)
        self.span = self.T3 + float(self.d3.max()) + self.dur3
        self.renderer = shapes.BigRenderer(W, H)
        self.WINK = self.T1 + 2.75
        self.BEATS = (self.T2 + 1.95, self.T2 + 2.7)

    # ------------------------------------------------------------------
    def screen_alpha(self, t):
        """Mandala visibility: gone where the shockwave has passed."""
        yy, xx = fx._grid()
        r = np.sqrt((xx - self.c[0]) ** 2 + (yy - self.c[1]) ** 2)
        R = t * self.wave_speed
        return fx.smooth(R - 60, R + 20, r)

    def vortex(self, t):
        tau = np.maximum(0.0, t - self.d_delay)
        out = 1 - np.exp(-tau / 0.55)
        r = self.r0 + self.burst * out
        # swirl: angular speed rises then settles, faster near the centre
        g = 1.6 * (1 - np.exp(-tau / 1.4)) * (420 / (r + 300)) * (1 + 0.3 * np.sin(self.phase))
        th = self.th0 + g * tau * 0.55
        pos = self.c + np.stack([np.cos(th) * r, np.sin(th) * r], 1)
        turb = fx.curl(pos, t, scale=1 / 240, speed=0.5) * (55 * np.minimum(tau, 1.0))[:, None]
        pos = pos + turb
        p = np.clip(tau / 0.45, 0, 1)
        pop = np.clip(ease_out_back(p, 1.6), 0, None)
        size = self.s_size * pop
        rot = self.rot0 + self.spin * tau
        col = self.s_col * (1 + 0.15 * np.sin(self.phase * 3 + t * 3.0))[:, None]
        return pos.astype(np.float32), size, rot, col, tau > 0

    @staticmethod
    def _morph(pos, size, rot, col, tp, ts, tr, tc, e, curl):
        d = tp - pos
        nrm = np.linalg.norm(d, axis=1, keepdims=True) + 1e-6
        perp = np.stack([-d[:, 1], d[:, 0]], 1) / nrm
        pos = pos + d * e[:, None] + perp * (curl * np.sin(np.pi * e))[:, None]
        size = size * (1 - e) + ts * e
        dr = (tr - rot + 180) % 360 - 180
        rot = rot + dr * e
        ec = (e ** 0.7)[:, None]
        col = col * (1 - ec) + tc * ec
        return pos, size, rot, col

    def state(self, t, melt=0.0):
        pos, size, rot, col, live = self.vortex(t)
        e1 = ease_io((t - self.T1 - self.d1) / self.dur1).astype(np.float32)
        e2 = ease_io((t - self.T2 - self.d2) / self.dur2).astype(np.float32)
        e3 = ease_io((t - self.T3 - self.d3) / self.dur3).astype(np.float32)
        # formation 1 (with breathing + wink)
        if e1.max() > 0:
            br = 1 + 0.018 * math.sin((t - self.T1) * 2.6)
            tp = self.f1_c + (self.f1_pos - self.f1_c) * br
            w = math.exp(-((t - self.WINK) / 0.16) ** 2)
            if w > 0.01:
                tp = tp.copy()
                tp[:, 1] = tp[:, 1] + (self.eye_y - tp[:, 1]) * 0.85 * w * self.wink_eye
            jig = np.stack([np.sin(self.phase + t * 2.1), np.cos(self.phase * 1.7 + t * 1.8)], 1) * 2.5
            tr = self.f1_rot + 8 * np.sin(self.phase + t * 1.5)
            pos, size, rot, col = self._morph(pos, size, rot, col, tp + jig, self.f1_size, tr, self.f1_col, e1, self.curl1)
        # formation 2 (heart tail beats)
        if e2.max() > 0:
            beat = sum(math.exp(-((t - b) / 0.09) ** 2) + 0.55 * math.exp(-((t - b - 0.24) / 0.1) ** 2) for b in self.BEATS)
            tp = self.f2_pos.copy()
            k = 1 + 0.2 * beat
            tp[self.in_heart] = self.hc + (tp[self.in_heart] - self.hc) * k
            ts = self.f2_size * np.where(self.in_heart, 1 + 0.25 * beat, 1.0)
            tc = self.f2_col * np.where(self.in_heart, 1 + 0.35 * beat, 1.0)[:, None]
            br = 1 + 0.012 * math.sin((t - self.T2) * 2.4)
            tp = self.f2_c + (tp - self.f2_c) * br
            tr = self.f2_rot + 6 * np.sin(self.phase + t * 1.4)
            pos, size, rot, col = self._morph(pos, size, rot, col, tp, ts, tr, np.clip(tc, 0, 255), e2, self.curl2)
        # her portrait
        if e3.max() > 0:
            pos, size, rot, col = self._morph(pos, size, rot, col, self.t_pos, self.t_size, self.t_rot, self.t_col, e3,
                                              self.curl3)
        live = live | (e1 > 0)
        if melt > 0:
            size = size * (1 - 0.5 * melt)
        return pos, size, rot, np.clip(col, 0, 255), live, e3

    def render(self, pos, size, rot, col, live):
        idx = np.nonzero(live)[0]
        img, mask = self.renderer.render(pos[idx], size[idx], rot[idx], self.kind[idx], col[idx], self.flip[idx])
        return img, mask
