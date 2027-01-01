# Drawing on a layer that repeats sideways: everything that leaves one edge comes in at the other.
import numpy as np
from PIL import Image, ImageDraw

W, H, S = 1920, 1080, 2          # the picture, and how much finer it is drawn so that edges come out smooth


def rgb(c):
    return tuple(int(c[i:i + 2], 16) for i in (1, 3, 5))


def shade(c, k):
    return tuple(max(0, min(255, int(v * k))) for v in c)


def mix(a, b, t):
    return tuple(int(x + (y - x) * t) for x, y in zip(a, b))


class Layer:
    def __init__(self):
        self.image = Image.new("RGBA", (W * S, H * S), (0, 0, 0, 0))
        self.pen = ImageDraw.Draw(self.image)

    def poly(self, points, colour):
        xs = [p[0] for p in points]
        for turn in (-W, 0, W):
            if max(xs) + turn >= 0 and min(xs) + turn <= W:
                self.pen.polygon([((x + turn) * S, y * S) for x, y in points], fill=colour)

    def oval(self, x, y, rx, ry, colour):
        for turn in (-W, 0, W):
            if x + turn + rx >= 0 and x + turn - rx <= W:
                self.pen.ellipse(((x + turn - rx) * S, (y - ry) * S, (x + turn + rx) * S, (y + ry) * S), fill=colour)

    def box(self, x, y, w, h, colour, round_by=0):
        for turn in (-W, 0, W):
            if x + turn + w >= 0 and x + turn <= W:
                self.pen.rounded_rectangle(((x + turn) * S, y * S, (x + turn + w) * S, (y + h) * S), radius=round_by * S, fill=colour)

    def done(self):
        return self.image.resize((W, H), Image.LANCZOS)


def ridge(dice, base, high, waves, sharp=False):
    """A skyline that meets itself: whole numbers of waves across the picture. Gives height(x)."""
    parts = [(int(dice.integers(*waves)), dice.uniform(0, 6.283), 0.6 ** i) for i in range(3)]

    def at(x):
        v = sum(a * np.sin(x / W * 6.283 * n * (i + 1) + p) for i, (n, p, a) in enumerate(parts)) / 1.96
        if sharp:
            v = 1 - 2 * abs(v)
        return base - high * v

    return at


def land(layer, height, colour):
    xs = np.arange(0, W + 8, 8)
    layer.poly([(float(x), float(height(x))) for x in xs] + [(W, H), (0, H)], colour)
