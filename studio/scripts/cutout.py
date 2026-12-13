"""Cut products out of their photos (transparent PNG) for 2.5D layers.

Usage: .venv/bin/python scripts/cutout.py in.webp out.png [in2 out2 ...]
Model: BiRefNet general "lite" (swin-tiny) ONNX, MIT licence, from rembg's model
mirror. Do NOT swap in BRIA RMBG: it needs a paid licence for commercial use.
"""
import os
import sys
import urllib.request
from pathlib import Path

import cv2
import numpy as np
import onnxruntime as ort
from PIL import Image

URL = "https://github.com/danielgatis/rembg/releases/download/v0.0.0/BiRefNet-general-bb_swin_v1_tiny-epoch_232.onnx"
MODEL = Path.home() / ".cache" / "birefnet" / "birefnet-general-lite.onnx"
if not MODEL.exists():
    MODEL.parent.mkdir(parents=True, exist_ok=True)
    print("downloading", URL)
    urllib.request.urlretrieve(URL, MODEL)

sess = ort.InferenceSession(str(MODEL), providers=["CPUExecutionProvider"])
inp = sess.get_inputs()[0]
SIZE = 1024
MEAN = np.array([0.485, 0.456, 0.406], np.float32)
STD = np.array([0.229, 0.224, 0.225], np.float32)

args = sys.argv[1:]
for src, dst in zip(args[::2], args[1::2]):
    img = Image.open(src).convert("RGB")
    w, h = img.size
    x = np.asarray(img.resize((SIZE, SIZE), Image.BICUBIC), np.float32) / 255.0
    x = ((x - MEAN) / STD).transpose(2, 0, 1)[None]
    y = sess.run(None, {inp.name: x})[0]
    m = 1 / (1 + np.exp(-y[0, 0]))
    m = cv2.resize(m, (w, h), interpolation=cv2.INTER_CUBIC)
    m = np.clip((m - 0.08) / 0.84, 0, 1)
    rgba = np.dstack([np.asarray(img), (m * 255).astype(np.uint8)])
    # crop to the object with a small margin
    ys, xs = np.where(m > 0.05)
    pad = int(0.03 * max(w, h))
    y0, y1 = max(0, ys.min() - pad), min(h, ys.max() + pad)
    x0, x1 = max(0, xs.min() - pad), min(w, xs.max() + pad)
    os.makedirs(os.path.dirname(dst) or ".", exist_ok=True)
    Image.fromarray(rgba[y0:y1, x0:x1]).save(dst, optimize=True)
    print(dst, (x1 - x0, y1 - y0))
