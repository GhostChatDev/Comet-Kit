# What drifts in front of a scene: petals, leaves, snow, fireflies, bubbles, sand, stardust.
# Each sheet repeats sideways AND up and down, so a game can move it for ever.
import math

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from draw import H, W

#             drift in pixels a second, how many
KINDS = {
    "petals":    ((45, 55), 70),
    "leaves":    ((60, 70), 55),
    "seeds":     ((38, -14), 60),
    "snow":      ((18, 85), 260),
    "fireflies": ((10, -8), 60),
    "bubbles":   ((0, -75), 55),
    "sand":      ((230, 12), 300),
    "sparkles":  ((9, -11), 70),
    "stardust":  ((-16, 7), 90),
}
FLOATS = ("fireflies", "sparkles", "stardust")        # these hang about; the others travel
BY_SCENE = {"meadow": "petals", "forest": "leaves", "mountains": "seeds", "desert": "sand", "seaside": "sparkles",
            "town": "leaves", "snow": "snow", "underwater": "bubbles", "space": "stardust"}


def kind_of(scene, mood):
    if scene in ("underwater", "space", "snow"):
        return BY_SCENE[scene]
    return {"night": "fireflies", "snow": "snow", "dream": "sparkles"}.get(mood, BY_SCENE[scene])


def one(pen, kind, x, y, size, turn, pick):
    """One particle at (x, y)."""
    def oval(cx, cy, rx, ry, fill, **more):
        pen.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=fill, **more)

    def shape(points, fill):
        c, s = math.cos(turn), math.sin(turn)
        pen.polygon([(x + (px * c - py * s) * size, y + (px * s + py * c) * size) for px, py in points], fill=fill)

    if kind == "petals":
        shape([(-11, 0), (-5, -6), (5, -7), (11, -2), (7, 0), (11, 3), (4, 7), (-5, 5)], ((255, 158, 188, 240), (255, 255, 255, 240), (255, 190, 210, 240))[pick % 3])
    elif kind == "leaves":
        shape([(-14, 0), (-7, -7), (3, -8), (14, 0), (3, 8), (-7, 7)], ((232, 140, 52, 240), (206, 84, 56, 240), (232, 190, 66, 240), (126, 170, 70, 240))[pick % 4])
        pen.line([(x - 14 * size * math.cos(turn), y - 14 * size * math.sin(turn)), (x + 10 * size * math.cos(turn), y + 10 * size * math.sin(turn))], fill=(110, 70, 46, 200), width=2)
    elif kind == "seeds":
        for i in range(7):
            a = turn + i * 6.283 / 7
            pen.line([(x, y), (x + math.cos(a) * 10 * size, y + math.sin(a) * 10 * size)], fill=(255, 255, 255, 220), width=2)
        oval(x, y, 2.5 * size, 2.5 * size, (180, 150, 110, 255))
    elif kind == "snow":
        oval(x, y, 4.5 * size, 4.5 * size, (255, 255, 255, 235))
    elif kind == "fireflies":
        oval(x, y, 4 * size, 4 * size, (255, 240, 130, 255))
    elif kind == "bubbles":
        oval(x, y, 10 * size, 10 * size, (235, 252, 255, 36), outline=(235, 252, 255, 180), width=2)
        oval(x - 3.5 * size, y - 4 * size, 2.5 * size, 2.5 * size, (255, 255, 255, 230))
    elif kind == "sand":
        pen.line([(x, y), (x + 16 * size, y + 1)], fill=(255, 232, 176, int(90 + 60 * (pick % 3))), width=max(1, int(3 * size)))
    else:                                               # sparkles and stardust: little four-pointed stars
        colour = ((255, 255, 255, 240), (255, 230, 150, 240), (190, 225, 255, 240))[pick % 3]
        shape([(0, -11), (2.5, -2.5), (11, 0), (2.5, 2.5), (0, 11), (-2.5, 2.5), (-11, 0), (-2.5, -2.5)], colour)


def stamp(sheet, kind, x, y, size, turn, pick):
    """One particle, and its other half wherever it crosses an edge. Drawn once on a patch, so all copies agree."""
    patch = Image.new("RGBA", (80, 80), (255, 255, 255, 0))
    one(ImageDraw.Draw(patch), kind, 40, 40, size, turn, pick)
    for dx in (-W, 0, W):
        for dy in (-H, 0, H):
            left, top = int(x) + dx - 40, int(y) + dy - 40
            if -80 < left < W and -80 < top < H:
                sheet.alpha_composite(patch, (max(0, left), max(0, top)), (max(0, -left), max(0, -top)))


def draw(kind, seed):
    """A sheet of one kind of particle."""
    r = np.random.default_rng(seed + 90)
    sheet = Image.new("RGBA", (W, H), (255, 255, 255, 0))
    for i in range(KINDS[kind][1]):
        stamp(sheet, kind, float(int(r.uniform(0, W))), float(int(r.uniform(0, H))), float(r.uniform(0.6, 1.35)), float(r.uniform(0, 6.283)), i)
    if kind in ("fireflies", "sparkles", "stardust"):    # a soft shine round each
        wide = Image.new("RGBA", (W + 120, H + 120))
        for dx in (-W, 0, W):
            for dy in (-H, 0, H):
                wide.paste(sheet, (60 + dx, 60 + dy))
        shine = wide.filter(ImageFilter.GaussianBlur(7)).crop((60, 60, W + 60, H + 60))
        shine.putalpha(shine.getchannel("A").point(lambda v: min(255, v * 3)))
        shine.alpha_composite(sheet)
        return shine
    return sheet
