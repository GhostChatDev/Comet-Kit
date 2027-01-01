# The art styles of a 2D background: how a finished flat layer is treated.
import numpy as np
from PIL import Image, ImageFilter

LOOKS = ("flat", "paper", "paint", "crayon", "pixel")


def noise(seed, cell, w, h):
    """Soft random values from -1 to 1 that repeat sideways."""
    r = np.random.default_rng(seed).uniform(-1, 1, (h // cell + 2, w // cell))
    wide = np.concatenate([r, r[:, :2]], axis=1)
    big = Image.fromarray(wide.astype(np.float32), "F").resize((w + 2 * cell, h + 2 * cell), Image.BICUBIC)
    return np.asarray(big)[:h, :w]


def wobble(a, by, seed):
    """The edges as a hand would draw them."""
    h, w = a.shape[:2]
    y, x = np.mgrid[0:h, 0:w]
    nx = (x + noise(seed, 24, w, h) * by).astype(int) % w
    ny = np.clip(y + noise(seed + 1, 24, w, h) * by, 0, h - 1).astype(int)
    return a[ny, nx]


def apply(layer, look, seed):
    a = np.array(layer).astype(np.float32)
    h, w = a.shape[:2]
    if look == "paper":                                   # cut card: a pale edge, grain, and a shadow on what is behind
        alpha = Image.fromarray(a[..., 3].astype(np.uint8))
        rim = np.asarray(alpha, np.float32) - np.asarray(alpha.filter(ImageFilter.MinFilter(7)), np.float32)
        a[..., :3] += (np.array([250, 246, 236]) - a[..., :3]) * (rim / 255)[..., None]
        a[..., :3] *= (1 + 0.045 * noise(seed, 2, w, h))[..., None]
        card = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), "RGBA")
        cast = np.asarray(alpha.filter(ImageFilter.GaussianBlur(9)), np.float32)
        cast = np.roll(cast, (-12, 10), (0, 1))
        shadow = np.zeros_like(a)
        shadow[..., :3], shadow[..., 3] = (30, 24, 48), cast * 0.34
        out = Image.fromarray(shadow.astype(np.uint8), "RGBA")
        out.alpha_composite(card)
        return out
    if look == "paint":                                   # blotches of a wet brush, softer edges
        a = wobble(a, 5, seed)
        a[..., :3] *= (1 + 0.10 * noise(seed + 2, 60, w, h) + 0.07 * noise(seed + 3, 14, w, h))[..., None]
    if look == "crayon":                                  # strokes with the paper showing, and a dark line
        a = wobble(a, 7, seed)
        y, x = np.mgrid[0:h, 0:w]
        strokes = np.sin((x * 0.74 + y * 0.74 * 1.0) * 0.55 + noise(seed + 4, 12, w, h) * 5)
        a[..., :3] *= (1 + 0.09 * strokes + 0.08 * noise(seed + 5, 3, w, h))[..., None]
        a[..., :3] += (noise(seed + 6, 4, w, h) > 0.55)[..., None] * 34
        alpha = Image.fromarray(a[..., 3].astype(np.uint8))
        rim = np.asarray(alpha, np.float32) - np.asarray(alpha.filter(ImageFilter.MinFilter(9)), np.float32)
        a[..., :3] *= (1 - 0.62 * rim / 255)[..., None]
    if look == "pixel":
        small = Image.fromarray(a.astype(np.uint8), "RGBA").resize((w // 5, h // 5), Image.BOX)
        s = np.array(small)
        s[..., 3] = (s[..., 3] > 127) * 255
        s[..., :3] = (s[..., :3] // 20) * 20 + 8
        return Image.fromarray(s, "RGBA").resize((w, h), Image.NEAREST)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), "RGBA")
