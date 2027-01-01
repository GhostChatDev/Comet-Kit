"""The scarf's cloth for each outfit: a loose weave and a stitched border by formula, and the folds of
tools/blender/scarf_folds.json baked in, as a colour picture (light grey: the page tints it) and a
surface-detail picture. Round the neck it goes across,
from the neck to the hem it goes down.  python3 tools/newbody_scarf.py"""
import base64
import json

import numpy as np
from PIL import Image

W, H, OUT = 1024, 256, "site/assets/people/body-scarf"
u, v = np.meshgrid((np.arange(W) + 0.5) / W, (np.arange(H) + 0.5) / H)
TAU = 2 * np.pi
rng = np.random.default_rng(7)


def soft(across, down):
    """Smooth noise that closes round the neck."""
    grid = rng.random((down + 1, across))
    x, y = u * across, v * down
    i, j = x.astype(int), np.minimum(y.astype(int), down - 1)
    fx, fy = (t * t * (3 - 2 * t) for t in (x - i, y - j))
    a, b = grid[j, i % across], grid[j, (i + 1) % across]
    c, d = grid[j + 1, i % across], grid[j + 1, (i + 1) % across]
    return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy


across, down = 170, 42
over = (np.floor(u * across) + np.floor(v * down)) % 2
weave = np.where(over > 0, np.abs(np.sin(u * across * np.pi)), np.abs(np.sin(v * down * np.pi)))
stitched = np.exp(-(((v - 0.855) / 0.009) ** 2)) * (np.sin(u * 120 * TAU) > -0.1)


def folds(one):
    """The cloth's folds (metres) at every point of the picture, and how deep it lies between them."""
    f = np.frombuffer(base64.b64decode(one["data"]), np.uint8).reshape(one["down"], one["across"]) / 255 * one["most"]
    wide = np.concatenate([f[:, -8:], f, f[:, :8]], 1).astype(np.float32)
    step = W // one["across"] + 1
    big = np.asarray(Image.fromarray(wide).resize((wide.shape[1] * step, round(H * 11 / 15)), Image.BICUBIC))[:, 8 * step:-8 * step]
    big = np.asarray(Image.fromarray(big).resize((W, big.shape[0]), Image.BICUBIC))
    top = round(H * 3 / 15)  # the rows above run down inside, along the neck
    f = np.pad(big, ((top, H - top - big.shape[0]), (0, 0)), "edge")
    far = f
    for n in (4, 8, 16):
        far = (np.roll(far, n, 1) + np.roll(far, -n, 1) + 2 * far) / 4
        e = np.pad(far, ((n, n), (0, 0)), "edge")
        far = (e[:-2 * n] + 2 * far + e[2 * n:]) / 4
    return f, np.clip((far - f) / 0.0022, -1, 1)


for name, one in json.load(open("tools/blender/scarf_folds.json")).items():
    fold, deep = folds(one)
    fine = 0.00022 * weave + 0.0005 * soft(30, 8) + 0.0006 * stitched
    # Slopes: the loop is about 0.62 m round and 0.17 m from the neck to the hem. The model itself
    # already has the large folds, so the picture adds three quarters of them.
    fold = fold * 0.75
    dx = (np.roll(fold, -1, 1) - np.roll(fold, 1, 1)) * 0.5 * W / 0.62 + (np.roll(fine, -1, 1) - np.roll(fine, 1, 1)) * 0.5 * W / 0.62
    dy = (np.gradient(fold, axis=0) + np.gradient(fine, axis=0)) * H / 0.17
    n = np.stack([-dx, dy, np.ones_like(dx)], -1)  # green counts as in the other body pictures
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    shade = 0.74 + 0.1 * weave + 0.1 * soft(34, 9) - 0.17 * np.maximum(deep, 0) + 0.1 * np.maximum(-deep, 0)
    shade = np.where(v > 0.885, shade * 0.88, shade) + 0.2 * stitched
    Image.fromarray((np.clip(shade, 0, 1)[..., None] * [255, 250, 242]).astype("uint8")).save(f"{OUT}-{name}.jpg", quality=84)
    Image.fromarray(((n * 0.5 + 0.5) * 255).round().astype("uint8")).save(f"{OUT}-{name}-normal.jpg", quality=86)
