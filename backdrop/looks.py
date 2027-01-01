# The art styles of a 2D background: how a finished flat layer is treated.
import numpy as np
from PIL import Image, ImageFilter

LOOKS = ("flat", "paper", "paint", "crayon", "pixel")


def noise(seed, cell, w, h):
    """Soft random values from -1 to 1 that repeat sideways."""
    r = np.random.default_rng(seed).uniform(-1, 1, (h // cell + 2, w // cell))
    wide = np.concatenate([r[:, -2:], r, r[:, :2]], axis=1)          # a little of the other side at each edge
    big = Image.fromarray(wide.astype(np.float32), "F").resize((w + 4 * cell, h + 2 * cell), Image.BICUBIC)
    return np.asarray(big)[:h, 2 * cell:2 * cell + w]


def wobble(a, by, seed):
    """The edges as a hand would draw them."""
    h, w = a.shape[:2]
    y, x = np.mgrid[0:h, 0:w]
    nx = (x + noise(seed, 24, w, h) * by).astype(int) % w
    ny = np.clip(y + noise(seed + 1, 24, w, h) * by, 0, h - 1).astype(int)
    return a[ny, nx]


def around(alpha, what):
    """A filter that looks past the edge to the other side."""
    w, h = alpha.size
    wide = Image.new("L", (w + 64, h))
    for x in (32 - w, 32, 32 + w):
        wide.paste(alpha, (x, 0))
    return wide.filter(what).crop((32, 0, 32 + w, h))


def apply(layer, look, seed):
    a = np.array(layer).astype(np.float32)
    h, w = a.shape[:2]
    if look == "paper":                                   # cut card: a pale edge, grain, and a shadow on what is behind
        alpha = Image.fromarray(a[..., 3].astype(np.uint8))
        rim = np.asarray(alpha, np.float32) - np.asarray(around(alpha, ImageFilter.MinFilter(7)), np.float32)
        a[..., :3] += (np.array([250, 246, 236]) - a[..., :3]) * (rim / 255)[..., None]
        a[..., :3] *= (1 + 0.045 * noise(seed, 2, w, h))[..., None]
        card = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), "RGBA")
        cast = np.asarray(around(alpha, ImageFilter.GaussianBlur(9)), np.float32)
        cast = np.roll(cast, (-12, 10), (0, 1))
        shadow = np.zeros_like(a)
        shadow[..., :3], shadow[..., 3] = (30, 24, 48), cast * 0.34
        out = Image.fromarray(shadow.astype(np.uint8), "RGBA")
        out.alpha_composite(card)
        return out
    if look == "paint":                                   # blotches of a wet brush, softer edges
        a = wobble(a, 5, seed)
        a[..., :3] *= (1 + 0.10 * noise(seed + 2, 60, w, h) + 0.07 * noise(seed + 3, 15, w, h))[..., None]
    if look == "crayon":                                  # strokes with the paper showing, and a dark line
        a = wobble(a, 7, seed)
        y, x = np.mgrid[0:h, 0:w]
        turn = 6.283185307 * 124 / w                      # a whole number of strokes across, so that they meet
        strokes = np.sin(x * turn + y * 0.407 + noise(seed + 4, 12, w, h) * 5)
        a[..., :3] *= (1 + 0.09 * strokes + 0.08 * noise(seed + 5, 3, w, h))[..., None]
        a[..., :3] += (noise(seed + 6, 4, w, h) > 0.55)[..., None] * 34
        alpha = Image.fromarray(a[..., 3].astype(np.uint8))
        rim = np.asarray(alpha, np.float32) - np.asarray(around(alpha, ImageFilter.MinFilter(9)), np.float32)
        a[..., :3] *= (1 - 0.62 * rim / 255)[..., None]
    if look == "pixel":
        small = Image.fromarray(a.astype(np.uint8), "RGBA").resize((w // 5, h // 5), Image.BOX)
        s = np.array(small)
        s[..., 3] = (s[..., 3] > 127) * 255
        y, x = np.mgrid[0:h // 5, 0:w // 5]                # a checked pattern between two steps, so that a sky has no stripes
        order = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]])[y % 4, x % 4] / 16
        s[..., :3] = np.minimum(255, ((s[..., :3] / 7 + order[..., None]).astype(int)) * 7)      # steps small enough that no grain shows
        return Image.fromarray(s, "RGBA").resize((w, h), Image.NEAREST)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), "RGBA")
