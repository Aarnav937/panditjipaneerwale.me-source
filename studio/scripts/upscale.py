"""2x upscale photos so vertical crops stay sharp at 1080x1920.

Usage: .venv/bin/python scripts/upscale.py in.webp out.webp [in2 out2 ...]
Model: Real-ESRGAN x2plus (BSD-3-Clause), RRDBNet re-implemented below. CPU, tiled.
Weights: ~/.cache/esrgan/RealESRGAN_x2plus.pth from
https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.1/RealESRGAN_x2plus.pth
"""
import sys
from pathlib import Path

import numpy as np
import torch
from PIL import Image
import torch.nn as nn
import torch.nn.functional as F

torch.set_num_threads(4)


class RDB(nn.Module):
    def __init__(self, f=64, g=32):
        super().__init__()
        self.conv1 = nn.Conv2d(f, g, 3, 1, 1)
        self.conv2 = nn.Conv2d(f + g, g, 3, 1, 1)
        self.conv3 = nn.Conv2d(f + 2 * g, g, 3, 1, 1)
        self.conv4 = nn.Conv2d(f + 3 * g, g, 3, 1, 1)
        self.conv5 = nn.Conv2d(f + 4 * g, f, 3, 1, 1)
        self.lrelu = nn.LeakyReLU(0.2, True)

    def forward(self, x):
        x1 = self.lrelu(self.conv1(x))
        x2 = self.lrelu(self.conv2(torch.cat((x, x1), 1)))
        x3 = self.lrelu(self.conv3(torch.cat((x, x1, x2), 1)))
        x4 = self.lrelu(self.conv4(torch.cat((x, x1, x2, x3), 1)))
        return self.conv5(torch.cat((x, x1, x2, x3, x4), 1)) * 0.2 + x


class RRDB(nn.Module):
    def __init__(self, f=64):
        super().__init__()
        self.rdb1, self.rdb2, self.rdb3 = RDB(f), RDB(f), RDB(f)

    def forward(self, x):
        return self.rdb3(self.rdb2(self.rdb1(x))) * 0.2 + x


class RRDBNet(nn.Module):  # scale 2 variant: pixel-unshuffle input, 12 channels
    def __init__(self, f=64, nb=23):
        super().__init__()
        self.conv_first = nn.Conv2d(12, f, 3, 1, 1)
        self.body = nn.Sequential(*[RRDB(f) for _ in range(nb)])
        self.conv_body = nn.Conv2d(f, f, 3, 1, 1)
        self.conv_up1 = nn.Conv2d(f, f, 3, 1, 1)
        self.conv_up2 = nn.Conv2d(f, f, 3, 1, 1)
        self.conv_hr = nn.Conv2d(f, f, 3, 1, 1)
        self.conv_last = nn.Conv2d(f, 3, 3, 1, 1)
        self.lrelu = nn.LeakyReLU(0.2, True)

    def forward(self, x):
        feat = self.conv_first(F.pixel_unshuffle(x, 2))
        feat = feat + self.conv_body(self.body(feat))
        feat = self.lrelu(self.conv_up1(F.interpolate(feat, scale_factor=2, mode="nearest")))
        feat = self.lrelu(self.conv_up2(F.interpolate(feat, scale_factor=2, mode="nearest")))
        return self.conv_last(self.lrelu(self.conv_hr(feat)))


model = RRDBNet()
sd = torch.load(Path.home() / ".cache/esrgan/RealESRGAN_x2plus.pth", map_location="cpu", weights_only=True)
model.load_state_dict(sd.get("params_ema", sd))
model.eval()
T, PAD = 256, 16

args = sys.argv[1:]
for src, dst in zip(args[::2], args[1::2]):
    img = np.asarray(Image.open(src).convert("RGB"), np.float32) / 255.0
    h0, w0, _ = img.shape
    img = np.pad(img, ((0, h0 % 2), (0, w0 % 2), (0, 0)), mode="edge")  # the x2 net needs even sizes
    h, w, _ = img.shape
    out = np.zeros((h * 2, w * 2, 3), np.float32)
    x = torch.from_numpy(img).permute(2, 0, 1)[None]
    with torch.inference_mode():
        for y0 in range(0, h, T):
            for x0 in range(0, w, T):
                ya, yb = max(0, y0 - PAD), min(h, y0 + T + PAD)
                xa, xb = max(0, x0 - PAD), min(w, x0 + T + PAD)
                o = model(x[:, :, ya:yb, xa:xb])[0].permute(1, 2, 0).numpy()
                oy, ox = (y0 - ya) * 2, (x0 - xa) * 2
                th, tw = min(T, h - y0) * 2, min(T, w - x0) * 2
                out[y0 * 2:y0 * 2 + th, x0 * 2:x0 * 2 + tw] = o[oy:oy + th, ox:ox + tw]
    out = out[: h0 * 2, : w0 * 2]
    Image.fromarray((np.clip(out, 0, 1) * 255).round().astype(np.uint8)).save(dst, quality=92)
    print(dst, out.shape[1], out.shape[0])
