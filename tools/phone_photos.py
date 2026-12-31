"""Our own test things as a phone would photograph them, for photo/: on a wooden table in front of a wall, by lamp light.

The camera is a model of what makes a real photo hard: a bent lens, dark corners, a colour cast, noise that grows
in the dark, noise taken away again, sharpening with its bright and dark rims, more contrast, and a strong JPEG.
The noise is that of a photo of 1600 dots across, made as small as ours. It is not a real photo. Run: python3 tools/phone_photos.py [folder] [name ...]
A name can end in _white for a white table, such as mug_white.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

from make_test_photos import OUT, THINGS, picture

SIZE = 480
NAMES = ["mug", "lamp", "tree", "creature", "bird"]


def noise_at(x, y, seed):
    """Smooth random ground at any place."""
    a, b = np.floor(x).astype(int), np.floor(y).astype(int)
    u, v = x - a, y - b
    u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
    dice = lambda i, j: np.modf(np.abs(np.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453))[0] * 2 - 1
    return (dice(a, b) * (1 - u) + dice(a + 1, b) * u) * (1 - v) + (dice(a, b + 1) * (1 - u) + dice(a + 1, b + 1) * u) * v


def table_and_wall(eye, way, reach, dark):
    """A table of oak that ends 1.5 behind the thing, and a painted wall a little further back."""
    spot = eye + way * np.minimum(reach, 40)[..., None]
    x, z = spot[..., 0], spot[..., 2]
    ring = noise_at(x * 0.8, z * 5, 1) * 2 + noise_at(x * 3, z * 24, 2)
    grain = 0.10 * np.sin(ring * 3 + z * 14) + 0.06 * noise_at(x * 9, z * 90, 3)
    plank = 0.05 * np.sin(np.floor(z / 0.62) * 12.9)
    oak = np.array([0.50, 0.33, 0.19]) * (1 + grain + plank)[..., None]
    oak *= np.where(np.abs(np.modf(np.abs(z / 0.62))[0]) < 0.012, 0.6, 1)[..., None]
    oak *= (0.5 + 0.5 * dark)[..., None]
    far = eye + way * ((-2.1 - eye[2]) / np.minimum(way[..., 2], -1e-3))[..., None]
    paint = np.array([0.66, 0.65, 0.61]) * (1 + 0.10 * (far[..., 1:2] - 0.8) - 0.07 * (far[..., 0:1] + 0.3)) + 0.006 * noise_at(far[..., 0] * 40, far[..., 1] * 40, 4)[..., None]
    return np.where(((reach < 40) & (z > -1.5))[..., None], oak, paint)


def white_table(eye, way, reach, dark):
    """A white table in front of a grey wall: the two are nearly the same, only their line tells."""
    spot = eye + way * np.minimum(reach, 40)[..., None]
    x, z = spot[..., 0], spot[..., 2]
    far = eye + way * ((-2.1 - eye[2]) / np.minimum(way[..., 2], -1e-3))[..., None]
    table = np.array([0.75, 0.75, 0.73]) * ((1 + 0.03 * noise_at(x * 3, z * 20, 2)) * (0.5 + 0.5 * dark))[..., None]
    paint = np.array([0.45, 0.52, 0.58]) * (1 + 0.12 * (far[..., 1:2] - 0.8) - 0.1 * far[..., 0:1])
    return np.where(((reach < 40) & (z > -1.5))[..., None], table, paint)


ROOMS = {"phone": table_and_wall, "white": white_table}


def blur(img, by):
    k = np.exp(-0.5 * (np.arange(-3 * int(np.ceil(by)), 3 * int(np.ceil(by)) + 1) / by) ** 2)
    k /= k.sum()
    pad = len(k) // 2
    for axis in (0, 1):
        wide = np.pad(img, [(pad, pad) if a == axis else (0, 0) for a in range(3)], mode="edge")
        img = sum(w * np.take(wide, np.arange(img.shape[axis]) + i, axis=axis) for i, w in enumerate(k))
    return img


def phone(light, seed=5):
    n, rng = light.shape[0], np.random.default_rng(seed)
    s = (np.arange(n) + 0.5) / n * 2 - 1
    u, v = np.meshgrid(s, s)
    r2 = u * u + v * v
    bend = 1 + 0.03 * r2  # a wide lens: straight lines bow outward
    a, b = [np.clip((c * bend / 1.06 + 1) / 2 * n - 0.5, 0, n - 1.001) for c in (u, v)]
    i, j, f, g = a.astype(int), b.astype(int), (a % 1)[..., None], (b % 1)[..., None]
    img = (light[j, i] * (1 - f) + light[j, i + 1] * f) * (1 - g) + (light[j + 1, i] * (1 - f) + light[j + 1, i + 1] * f) * g
    img = blur(img, 0.7) * np.array([1.12, 1.0, 0.80]) * (1 - 0.22 * r2 / 2)[..., None]
    img = img + rng.normal(0, 1, img.shape) * np.sqrt(np.maximum(img, 0) * 0.00012 + 0.00001)
    img = 0.35 * img + 0.65 * blur(img, 1.0)
    img = np.clip(img + 0.7 * (img - blur(img, 1.6)), 0, 1)
    out = np.where(img <= 0.0031308, img * 12.92, 1.055 * img ** (1 / 2.4) - 0.055)
    out = out + 0.10 * np.sin((out - 0.5) * 2 * np.pi) / 2  # more contrast, as a phone gives
    grey = out @ np.array([0.21, 0.72, 0.07])
    return np.clip(grey[..., None] + 1.15 * (out - grey[..., None]), 0, 1)


if __name__ == "__main__":
    folder = Path(sys.argv[1]) if len(sys.argv) > 1 else OUT
    folder.mkdir(parents=True, exist_ok=True)
    for given in sys.argv[2:] or NAMES:
        name, _, room = given.partition("_")
        if name not in THINGS or (room or "phone") not in ROOMS:
            sys.exit(f"No picture called {given}; there are {', '.join(NAMES)}, and each with _white.")
        rgb, _, _ = picture(name, SIZE, ROOMS[room or "phone"], phone)
        Image.fromarray(rgb).save(folder / f"{name}_{room or 'phone'}.jpg", quality=78)
        print(given, rgb.shape)
