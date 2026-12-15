"""
painter.py - turns any photo into an animated "oil painting" made of brush strokes.

Core idea (same trick as the reel's oil_painter.py):
  1. Blur the photo at a few brush sizes (big -> small).
  2. For each size, drop short oval strokes on a grid wherever the canvas still
     looks different from the photo. Each stroke takes the photo's colour and is
     turned to follow the edges (perpendicular to the image gradient).
  3. Big strokes first = blocky underpainting, small strokes last = detail.
  4. Some strokes get a thin dark rim -> the little "flecks" you see in the reel.
Also has draw_iris() for the "eyes follow your cursor" bit.
"""
import math
import random

import cv2
import numpy as np


def load_photo(path, long_side=900):
    img = cv2.imread(path, cv2.IMREAD_COLOR)
    if img is None:
        raise SystemExit(f"Can't read image: {path}")
    h, w = img.shape[:2]
    s = long_side / max(h, w)
    img = cv2.resize(img, (int(w * s), int(h * s)), interpolation=cv2.INTER_AREA)
    return img, s  # BGR uint8, scale factor (use it to scale eye coords)


def paint(ref, radii=(22, 12, 6, 3), threshold=18, strokes_per_frame=350,
          rim_chance=0.18, seed=7, bg=(18, 16, 14)):
    """Generator. Yields the canvas (BGR uint8) every `strokes_per_frame` strokes,
    and the finished canvas last. Use list(paint(...))[-1] if you only want the end."""
    rnd = random.Random(seed)
    h, w = ref.shape[:2]
    canvas = np.full_like(ref, bg, dtype=np.uint8)
    count = 0
    for li, r in enumerate(radii):
        blur = cv2.GaussianBlur(ref, (0, 0), max(1.0, r / 2.0))
        gray = cv2.cvtColor(blur, cv2.COLOR_BGR2GRAY).astype(np.float32)
        gx = cv2.Sobel(gray, cv2.CV_32F, 1, 0, ksize=3)
        gy = cv2.Sobel(gray, cv2.CV_32F, 0, 1, ksize=3)
        # how far is the canvas from the target, averaged over a brush-sized area
        err = np.abs(canvas.astype(np.int16) - blur.astype(np.int16)).sum(axis=2).astype(np.float32) / 3
        err = cv2.blur(err, (r, r))
        pts = []
        step = max(2, int(r * 0.9))
        for y in range(0, h, step):
            for x in range(0, w, step):
                jx = min(w - 1, max(0, x + rnd.randint(-step // 2, step // 2)))
                jy = min(h - 1, max(0, y + rnd.randint(-step // 2, step // 2)))
                if li == 0 or err[jy, jx] > threshold:
                    pts.append((jx, jy))
        rnd.shuffle(pts)
        for (x, y) in pts:
            b, g, rr = (int(c) for c in blur[y, x])
            k = rnd.uniform(0.92, 1.08)  # tiny colour jitter = painterly
            col = tuple(int(min(255, max(0, c * k))) for c in (b, g, rr))
            ang = math.degrees(math.atan2(gy[y, x], gx[y, x])) + 90  # along edges
            ang += rnd.uniform(-12, 12)
            length = max(2, int(r * rnd.uniform(1.2, 2.4)))
            thick = max(1, int(r * rnd.uniform(0.45, 0.7)))
            cv2.ellipse(canvas, (x, y), (length, thick), ang, 0, 360, col, -1, cv2.LINE_AA)
            if rnd.random() < rim_chance:
                dark = tuple(int(c * 0.45) for c in col)
                a0 = rnd.randint(0, 360)
                cv2.ellipse(canvas, (x, y), (length, thick), ang, a0, a0 + rnd.randint(40, 140),
                            dark, 1, cv2.LINE_AA)
            count += 1
            if count % strokes_per_frame == 0:
                yield canvas.copy()
    yield add_canvas_texture(canvas)


def add_canvas_texture(img, strength=10, seed=3):
    """Light canvas-weave emboss so it reads as paint, not a filter."""
    rng = np.random.default_rng(seed)
    noise = rng.normal(0, 1, img.shape[:2]).astype(np.float32)
    noise = cv2.GaussianBlur(noise, (0, 0), 1.2)
    emb = cv2.filter2D(noise, -1, np.array([[-1, -1, 0], [-1, 0, 1], [0, 1, 1]], np.float32))
    emb = emb / (np.abs(emb).max() + 1e-6) * strength
    out = img.astype(np.float32) + emb[..., None]
    return np.clip(out, 0, 255).astype(np.uint8)


def draw_iris(canvas, eye, target, radius, max_shift=None):
    """Paint a soft iris + pupil + highlight at `eye`, nudged toward `target` (x, y).
    Same maths as draw_subtle_iris_gaze() in the reel: unit vector * min(1, dist/180)."""
    if max_shift is None:
        max_shift = radius * 0.55
    ex, ey = eye
    dx, dy = target[0] - ex, target[1] - ey
    dist = math.hypot(dx, dy)
    if dist > 1e-5:
        ux, uy, pull = dx / dist, dy / dist, min(1.0, dist / 180.0)
    else:
        ux = uy = pull = 0.0
    px, py = ex + ux * max_shift * pull, ey + uy * max_shift * pull
    over = canvas.copy()
    S = 4  # draw at 4x sub-pixel precision for smooth tiny circles
    c = (int(round(px * S)), int(round(py * S)))
    cv2.circle(over, c, int(radius * S), (18, 26, 40), -1, cv2.LINE_AA, shift=2)
    out = cv2.addWeighted(over, 0.5, canvas, 0.5, 0)
    over = out.copy()
    cv2.circle(over, c, int(radius * 0.45 * S), (11, 11, 16), -1, cv2.LINE_AA, shift=2)
    out = cv2.addWeighted(over, 0.7, out, 0.3, 0)
    hl = (int(round((px - radius * 0.3) * S)), int(round((py - radius * 0.3) * S)))
    cv2.circle(out, hl, max(1, int(radius * 0.22 * S)), (245, 250, 255), -1, cv2.LINE_AA, shift=2)
    return out
