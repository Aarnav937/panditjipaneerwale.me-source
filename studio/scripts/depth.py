"""Depth maps for 2.5D photo shots.

Usage: .venv/bin/python scripts/depth.py public/photos/shop.webp [more images...]
Writes <name>.depth.png (16-bit, white = near) next to each image.

Model: depth-anything/Depth-Anything-V2-Small-hf (Apache-2.0; the Base/Large
models are non-commercial, do not swap them in). Runs on CPU in a few seconds.
"""
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from transformers import pipeline

pipe = pipeline("depth-estimation", model="depth-anything/Depth-Anything-V2-Small-hf", device="cpu")

for arg in sys.argv[1:]:
    src = Path(arg)
    img = Image.open(src).convert("RGB")
    # The model works at ~518 px; feed a larger copy for finer edges.
    w, h = img.size
    k = 1036 / max(w, h)
    small = img.resize((round(w * k), round(h * k)), Image.LANCZOS) if k < 1 else img
    out = pipe(small)
    d = np.asarray(out["predicted_depth"].squeeze().numpy(), dtype=np.float32)
    d = cv2.resize(d, (w, h), interpolation=cv2.INTER_CUBIC)
    lo, hi = np.percentile(d, 1), np.percentile(d, 99)
    d = np.clip((d - lo) / (hi - lo + 1e-6), 0, 1)
    # Soften hard depth jumps so the displaced mesh stretches instead of tearing.
    d = cv2.bilateralFilter(d, 9, 0.08, 7)
    d = cv2.GaussianBlur(d, (0, 0), 1.5)
    dst = src.with_name(src.stem + ".depth.png")
    cv2.imwrite(str(dst), (d * 65535).astype(np.uint16))
    print(dst, d.shape)
