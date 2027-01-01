# Drawing on a layer that repeats sideways: everything that leaves one edge comes in at the other.
import math

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H, S = 1920, 1080, 2          # the picture, and how much finer it is drawn so that edges come out smooth


def rgb(c):
    return tuple(int(c[i:i + 2], 16) for i in (1, 3, 5))


def shade(c, k):
    return tuple(max(0, min(255, int(v * k))) for v in c)


def mix(a, b, t):
    return tuple(int(x + (y - x) * t) for x, y in zip(a, b))


M = 640              # drawn with a margin at both sides, so that every number stays above zero and rounds the same way


class Layer:
    def __init__(self):
        self.image = Image.new("RGBA", ((W + 2 * M) * S, H * S), (0, 0, 0, 0))
        self.pen = ImageDraw.Draw(self.image)

    def at(self, x, y):
        """A place on the canvas in whole fine dots."""
        return math.floor((x + M) * S + 1e-6), math.floor(y * S + 1e-6)

    def poly(self, points, colour):
        xs = [p[0] for p in points]
        for turn in (-W, 0, W):
            if max(xs) + turn >= -8 and min(xs) + turn <= W + 8:
                self.pen.polygon([self.at(x + turn, y) for x, y in points], fill=colour)

    def oval(self, x, y, rx, ry, colour):
        for turn in (-W, 0, W):
            if x + turn + rx >= -8 and x + turn - rx <= W + 8:
                self.pen.ellipse((*self.at(x + turn - rx, y - ry), *self.at(x + turn + rx, y + ry)), fill=colour)

    def box(self, x, y, w, h, colour, round_by=0):
        for turn in (-W, 0, W):
            if x + turn + w >= -8 and x + turn <= W + 8:
                self.pen.rounded_rectangle((*self.at(x + turn, y), *self.at(x + turn + w, y + h)), radius=round_by * S, fill=colour)

    def land(self, height, top, deep, light=True):
        """Ground under a skyline: its top colour fading into a deeper one, and a line of light along the ridge."""
        xs = np.arange(-16, W + 24, 8)
        line = [(float(x), float(height(x))) for x in xs]
        mask = Image.new("L", self.image.size, 0)
        ImageDraw.Draw(mask).polygon([self.at(x, y) for x, y in line + [(W + 16, H), (-16, H)]], fill=255)
        high = int(min(y for _, y in line))
        ramp = np.clip((np.arange(H * S) / S - high) / max(1, min(H - high, 260)), 0, 1)[:, None]
        colours = (np.array(top) * (1 - ramp) + np.array(deep) * ramp).astype(np.uint8)
        self.image.paste(Image.fromarray(np.repeat(colours[:, None, :], self.image.width, axis=1), "RGB"), (0, 0), mask)
        if light:
            self.pen.line([self.at(x, y + 3) for x, y in line], fill=mix(top, (255, 252, 225), 0.34) + (255,), width=6 * S, joint="curve")

    def glow(self, x, y, rx, ry, colour, alpha, blur):
        """A soft see-through patch: a shadow on the ground or light round a lamp."""
        pad = int(blur * 3)
        w, h = int((rx + pad) * 2 * S), int((ry + pad) * 2 * S)
        patch = Image.new("RGBA", (w, h), colour + (0,))
        ImageDraw.Draw(patch).ellipse((pad * S, pad * S, w - pad * S, h - pad * S), fill=colour + (alpha,))
        patch = patch.filter(ImageFilter.GaussianBlur(blur * S))
        for turn in (-W, 0, W):
            left, top = self.at(x + turn - rx - pad, y - ry - pad)
            if left + w > 0 and left < self.image.width:
                self.image.alpha_composite(patch, (max(0, left), max(0, top)), (max(0, -left), max(0, -top)))

    def line(self, points, colour, wide):
        for turn in (-W, 0, W):
            xs = [p[0] + turn for p in points]
            if max(xs) >= -8 - wide and min(xs) <= W + 8 + wide:
                self.pen.line([self.at(x + turn, y) for x, y in points], fill=colour, width=int(wide * S), joint="curve")

    def done(self):
        view = self.image.crop(((M - 8) * S, 0, (M + W + 8) * S, H * S))      # shrunk with its other side beside it
        return view.resize((W + 16, H), Image.LANCZOS).crop((8, 0, W + 8, H))


def ridge(dice, base, high, waves, sharp=False):
    """A skyline that meets itself: whole numbers of waves across the picture. Gives height(x)."""
    parts = [(int(dice.integers(*waves)), dice.uniform(0, 6.283), 0.6 ** i) for i in range(3)]

    def at(x):
        if sharp:                                          # straight slopes up to pointed peaks, no two alike
            v = sum(a * (1 - 4 * np.abs((x / W * n * (i + 1) + p) % 1 - 0.5)) for i, (n, p, a) in enumerate(parts)) / 1.96
        else:
            v = sum(a * np.sin(x / W * 2 * np.pi * n * (i + 1) + p) for i, (n, p, a) in enumerate(parts)) / 1.96
        return base - high * v

    return at


