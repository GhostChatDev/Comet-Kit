"""The smear of a blow: the way the blade took since the last picture, as one clean crescent, wide at the blade, thin at its tail."""
import numpy as np
from PIL import Image, ImageDraw

from tools.sprites.dots import groups

LIGHT, PALE, RIM = (244, 248, 250), (200, 211, 225), (126, 142, 172)
SPARK, EMBER = (255, 240, 170), (246, 150, 50)
FINE = 4


def crescent(tips, bases, shape, thin=0.0):
    """Dots between the way of the tip and the way of the inner end, which comes closer to the tip towards the tail."""
    h, w = shape
    k = np.linspace(0, 1, len(tips))[:, None] ** 0.8 * (1 - thin)
    inner = tips + (bases - tips) * k
    picture = Image.new("L", (w * FINE, h * FINE))
    ImageDraw.Draw(picture).polygon([tuple(p) for p in np.concatenate([tips, inner[::-1]]) * FINE], fill=255)
    return np.asarray(picture).reshape(h, FINE, w, FINE).mean((1, 3)) > 110


def glow(colour):
    """The three tones of a comet: white hot, its colour, and the deep end of its tail."""
    if colour is None:
        return LIGHT, PALE, RIM
    c = np.array(colour, float)
    return tuple((255 - (255 - c) * .16).astype(int)), tuple(c.astype(int)), tuple((c * .62 + np.array([30, 14, 66]) * .38).astype(int))


def star(out, at, size, tones, near=None):
    """A little star with four long and four short points, hot in the middle."""
    hot, own, deep = tones
    for y in range(-size, size + 1):
        for x in range(-size, size + 1):
            a, b = sorted((abs(x), abs(y)))
            reach = b / size + a * 5.5 / size if a * 2 < b else (a + b) * 1.25 / size + (b - a) * 1.5 / size
            py, px = int(round(at[1])) + y, int(round(at[0])) + x
            if reach <= 1 and 0 <= py < out.shape[0] and 0 <= px < out.shape[1] and (near is None or near[py, px]):
                out[py, px] = (*(hot if reach < .55 else own if reach < .86 else deep), 255)


def rush(dots, depth, a, tones, lands):
    """A fist or a point goes straight: three lines fly after it, the middle one longest."""
    out, tips = dots.copy(), a[:, 0]
    way = tips[-1, :2] - tips[0, :2]
    long = np.hypot(*way)
    if long < 12:  # it comes at us or goes away: there is no way to be seen
        return out
    d = way / long
    for side, back, wide in ((0, 1.15, 3.2), (-8, .9, 2), (8, .74, 2)):
        for r in np.arange(0, long * back * (.9 if lands else 1), .4):
            thick, tone = wide * (1 - r / (long * back)) * min(1, r / 5 + .15), tones[0 if r < long * .22 else 1 if r < long * .6 else 2]
            for w in np.arange(-thick, thick + .1, .5):
                x, y = (tips[-1, :2] - d * (r + 3) + np.array([-d[1], d[0]]) * (side + w)).round().astype(int)
                if 0 <= y < out.shape[0] and 0 <= x < out.shape[1] and dots[y, x, 3] == 0:
                    out[y, x] = (*tone, 255)
    return out


def put(dots, depth, sweep, lands=False, sparks=False, colour=None, straight=False, spot=None):
    """Lays the comet of a blow behind whatever stands nearer. `sweep`: [[tip x, y, depth 0..1], [inner end x, y, depth]], oldest first.
    `lands`: the picture of the hit: the tail is thin and a star bursts at the tip. `sparks`: iron on iron. `straight`: a fist or a point.
    `spot`: [x, y, depth] of the thing that is struck, when it is not the tip."""
    if not sweep:
        return dots
    a = np.array(sweep, float)
    tones, hit = glow(colour), np.array(spot, float) if spot else a[-1, 0]
    if straight:
        out = rush(dots, depth, a, tones, lands)
    else:
        out = arc(dots, depth, a, tones, lands)
    if sparks:
        out = burst(out, hit[:2])
    if lands and colour is not None:
        near = (out[..., 3] == 0) | (depth > hit[2] - .012)
        star(out, hit[:2], 15, tones, near)
        for n, (x, y) in enumerate(((19, -9), (-5, -20), (15, 13), (-17, -11), (4, 21))):  # crumbs of the star
            star(out, hit[:2] + (x, y), 3 - n % 2, tones, near)
    return out


def arc(dots, depth, a, tones, lands):
    """The way of a blade."""
    hot, warm, cool = tones
    time = np.linspace(-1, 1, len(a))
    flat = a.reshape(len(a), -1)  # an arm turns in corners from key to key, a brush does not: one even bow, and it ends at the blade
    even = np.polynomial.polynomial.polyval(time, np.polynomial.polynomial.polyfit(time, flat, 3)).T
    a = (even + (flat[-1] - even[-1]) * ((time[:, None] + 1) / 2) ** 2).reshape(a.shape)
    a[:, 1] = a[:, 0] + (a[:, 1] - a[:, 0]) * (.16 if lands else .5)  # the point is quick, the hilt is not
    tips, bases, shape = a[:, 0, :2], a[:, 1, :2], dots.shape[:2]
    whole = crescent(tips, bases, shape)
    own = max(groups(whole), key=len, default=[])  # turned towards us the way crosses itself: only its largest piece is a clean stroke
    whole = np.zeros(shape, bool)
    whole[tuple(zip(*own)) if own else ([], [])] = True
    way = np.hypot(*np.diff(tips, axis=0).T).sum()
    if not own or min(np.ptp(own, axis=0)) < 9 or whole.sum() < 2.2 * way:  # seen along its own way there is nothing to draw
        return dots
    # A brush, not a second blade: strokes side by side, the one of the point longest, each thin at its start; at the blade they run together.
    fine = np.linspace(0, len(a) - 1, 8 * len(a))
    tip, base, deep = (np.stack([np.interp(fine, range(len(a)), v[:, k]) for k in range(v.shape[1])], 1) for v in (tips, bases, a.mean(1)[:, 2:]))
    ys, xs = np.where(whole)
    across = line = base - tip
    long = np.maximum(np.hypot(*line.T), 1)
    px, py = xs[:, None] + .5 - tip[:, 0], ys[:, None] + .5 - tip[:, 1]
    down = (px * line[:, 0] + py * line[:, 1]) / long
    near = (abs(px * line[:, 1] - py * line[:, 0]) / long + 9 * np.maximum(-down - 1, 0)).argmin(1)
    off, along = np.maximum(down[range(len(xs)), near], 0), near / (len(fine) - 1)
    wide = max(float(long.max()), 1)
    strokes = ((0, .22, 0), (.3, .5, .34), (.58, .76, .58), (.84, 1, .76)) if wide > 13 else ((0, .6, 0),)
    drawn = np.zeros(len(xs), bool)
    for start, end, begins in strokes:
        full = np.clip((along - begins) / .75, 0, 1) ** 1.2
        drawn |= (along >= begins) & (off >= start * wide) & (off <= start * wide + max((end - start) * wide, 1.6) * full)
    whole = np.zeros(shape, bool)
    whole[ys, xs] = drawn
    far = np.full(shape, 9.0)
    far[ys, xs] = deep[near, 0]
    heat = np.zeros(shape)
    heat[ys, xs] = along + .25 * (off < .22 * wide)
    free = whole & ((dots[..., 3] == 0) | (depth > far + .01))
    # Only the outer side gets the line that the whole figure has.
    around = np.pad(whole, 1)
    line = ~whole & (around[:-2, 1:-1] | around[2:, 1:-1] | around[1:-1, :-2] | around[1:-1, 2:]) & (dots[..., 3] == 0)
    out = dots.copy()
    for where, colour in ((line & (heat_of(heat) > .3), cool), (free, cool), (free & (heat > .42), warm), (free & (heat > .8), hot)):
        out[where] = (*colour, 255)
    if not lands and wide > 9 and warm != PALE:
        for n, (k, away) in enumerate(((.06, -5), (.2, 8), (.34, -7), (.5, 13))):  # the tail breaks into little stars
            m = int(k * (len(tip) - 1))
            star(out, tip[m] - across[m] / max(np.hypot(*across[m]), 1) * away, 2 + n % 2, tones, (out[..., 3] == 0))
    return out


def heat_of(heat):
    """How hot it is beside the stroke."""
    h = np.pad(heat, 1)
    return np.max([h[:-2, 1:-1], h[2:, 1:-1], h[1:-1, :-2], h[1:-1, 2:]], 0)


def burst(dots, at):
    """A few sparks that fly up and away from where the hammer lands."""
    out = dots.copy()
    for angle, start, end in ((-160, 13, 20), (-128, 12, 24), (-92, 13, 21), (-58, 12, 26), (-24, 13, 22), (8, 12, 17)):
        c, s = np.cos(np.radians(angle)), np.sin(np.radians(angle))
        for r in np.arange(start, end, .5):
            x, y = int(round(at[0] + r * c)), int(round(at[1] + r * s + .012 * (r - start) ** 2))
            if 0 <= y < out.shape[0] and 0 <= x < out.shape[1]:
                out[y, x] = (*(SPARK if r < (start + end) / 2 else EMBER), 255)
    return out
