"""Our own test pictures for photo/: six things made by formulas, seen by a camera with real perspective.

This renderer shares no code with photo/, so photo/ cannot score well by agreeing with itself. Beside each
picture it writes what the picture cannot show: NAME_side.png (the outline seen from the right) and
NAME_depth.png (near is bright). Run: python3 tools/make_test_photos.py [name ...]
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / "tests" / "photos"
SIZE = 400
FINE = 2  # looks per dot, each way: a camera's dot is the mean of what falls on it, so edges are never hard steps


def ball(p, at, r):
    return np.linalg.norm((p - at) / np.asarray(r, float), axis=-1).__sub__(1) * np.min(r)


def limb(p, a, b, ra, rb):
    a, b = np.asarray(a, float), np.asarray(b, float)
    t = np.clip(((p - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
    return np.linalg.norm(p - a - t[..., None] * (b - a), axis=-1) - (ra + (rb - ra) * t)


def cone(p, y0, y1, r0, r1, edge=0.01):
    """An upright cut cone with a soft edge."""
    rho = np.hypot(p[..., 0], p[..., 2])
    t = np.clip((p[..., 1] - y0) / (y1 - y0), 0, 1)
    side = (rho - (r0 + (r1 - r0) * t)) * np.cos(np.arctan2(r1 - r0, y1 - y0)) + edge
    cap = np.abs(p[..., 1] - (y0 + y1) / 2) - (y1 - y0) / 2 + edge
    return np.minimum(np.maximum(side, cap), 0) + np.hypot(np.maximum(side, 0), np.maximum(cap, 0)) - edge


def ring(p, at, big, small, squash=1.0):
    q = p - np.asarray(at, float)
    return np.hypot(np.hypot(q[..., 0], q[..., 1] * squash) - big, q[..., 2]) - small


def melt(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k / 4


def mug(p):
    body = np.maximum(cone(p, 0, 1.0, 0.42, 0.46, 0.03), -cone(p, 0.1, 1.2, 0.36, 0.41, 0.03))
    handle = np.maximum(ring(p, (0.45, 0.52, 0), 0.27, 0.055, 0.95), -cone(p, 0.02, 1.3, 0.4, 0.44))
    return [(body, "#3f7fb5"), (handle, "#3f7fb5")]


def lamp(p):
    return [(cone(p, 0.0, 0.09, 0.34, 0.3, 0.03), "#7a5230"), (cone(p, 0.05, 0.8, 0.045, 0.045), "#c9a24a"),
            (cone(p, 0.68, 1.25, 0.46, 0.26, 0.02), "#d8674a")]


def tree(p):
    crown = None
    for at, r in [((0, 1.0, 0), 0.4), ((-0.32, 0.86, 0.08), 0.28), ((0.34, 0.9, -0.05), 0.3), ((0.1, 1.3, 0), 0.27),
                  ((-0.16, 1.22, 0.1), 0.24), ((0.12, 0.88, 0.24), 0.26), ((0, 1.0, -0.28), 0.28)]:
        d = ball(p, at, (r, r, r))
        crown = d if crown is None else melt(crown, d, 0.08)
    trunk = melt(cone(p, 0, 0.8, 0.13, 0.08), ball(p, (0, 0, 0), (0.24, 0.07, 0.24)), 0.1)
    return [(crown, "#5c9a3e"), (trunk, "#7d5433")]


def wave(p):
    """A curling wave: a rising back, a curl to the right, white foam on the lip."""
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    back = 0.12 + 0.88 * np.exp(-((x + 0.25) / 0.36) ** 2)
    body = np.maximum((y - back) * 0.45, np.maximum(-y, np.abs(x) - 0.85))
    hollow = np.hypot((x - 0.28) / 1.05, y - 0.52) - 0.3
    curl = limb(p * [1, 1, 0], (-0.15, 0.9, 0), (0.22, 0.86, 0), 0.11, 0.08)
    body = np.maximum(np.minimum(np.maximum(body, -hollow), curl), np.abs(z) - 0.24)
    foam = None
    for at, r in [((-0.1, 1.0, 0.1), 0.12), ((0.08, 0.98, 0.1), 0.12), ((0.24, 0.9, 0.1), 0.11), ((0.34, 0.8, 0.1), 0.08),
                  ((-0.1, 1.0, -0.12), 0.12), ((0.1, 0.98, -0.12), 0.12), ((0.26, 0.88, -0.12), 0.11)]:
        d = ball(p, at, (r, r, 0.16))
        foam = d if foam is None else melt(foam, d, 0.05)
    return [(body - 0.015, "#2f8fb0"), (foam, "#f1f4f2")]


def creature(p):
    q = p * [1, 1, 1]
    q = np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1)
    body = melt(ball(q, (0, 0.5, 0), (0.33, 0.38, 0.29)), ball(q, (0, 1.05, 0.04), (0.36, 0.32, 0.31)), 0.12)
    body = melt(body, limb(q, (0.17, 0.3, 0.02), (0.2, 0.06, 0.06), 0.13, 0.12), 0.08)
    body = melt(body, limb(q, (0.27, 0.68, 0.02), (0.52, 0.5, 0.1), 0.09, 0.075), 0.06)
    body = melt(body, limb(q, (0.2, 1.28, 0), (0.33, 1.55, -0.02), 0.11, 0.05), 0.06)
    belly = np.maximum(ball(q, (0, 0.48, 0.12), (0.22, 0.26, 0.2)), -p[..., 2])
    eye = ball(q, (0.14, 1.1, 0.31), (0.055, 0.07, 0.04))
    nose = ball(q, (0, 0.98, 0.36), (0.05, 0.035, 0.04))
    return [(body, "#e08a3c"), (belly, "#f3dcae"), (eye, "#26262b"), (nose, "#7a3b2a")]


def bird(p):
    q = np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1)
    body = melt(ball(p, (0, 0.45, 0), (0.36, 0.42, 0.34)), ball(p, (0, 0.9, 0.03), (0.27, 0.26, 0.26)), 0.15)
    belly = np.maximum(ball(p, (0, 0.42, 0.2), (0.24, 0.3, 0.2)), -p[..., 2])
    return [(body, "#4a7fc0"), (ball(q, (0.38, 0.48, 0), (0.1, 0.26, 0.18)), "#2f4f8a"), (belly, "#f2f0ea"),
            (ball(q, (0.11, 0.96, 0.24), (0.045, 0.05, 0.03)), "#1c1c20"), (limb(p, (0, 0.86, 0.26), (0, 0.84, 0.36), 0.05, 0.01), "#e8a53c"),
            (limb(q, (0.13, 0.08, 0.03), (0.14, 0.03, 0.12), 0.05, 0.05), "#e8a53c")]


# thing: (formula, height, how far the camera looks down in degrees, turned, ground?)
THINGS = {"mug": (mug, 1.0, 20, 0, True), "lamp": (lamp, 1.25, 8, 0, True), "tree": (tree, 1.57, 6, 0, True),
          "wave": (wave, 1.12, 4, 0, False), "creature": (creature, 1.6, 3, 0, True), "bird": (bird, 1.15, 3, 0, True)}


def hexrgb(text):
    c = np.array([int(text[i:i + 2], 16) for i in (1, 3, 5)]) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def march(field, start, way, far=9.0, steps=110):
    t = np.zeros(way.shape[:-1])
    for _ in range(steps):
        t = np.minimum(t + field(start + way * t[..., None]) * 0.8, far)
    return t, t < far - 0.01


def picture(name, size=SIZE, room=None, camera=None):
    """`room(eye, way, reach, dark)` paints what is behind the thing; `camera(light)` turns light into the dots of a file."""
    n1 = size * FINE
    thing, high, pitch, _, ground = THINGS[name]
    field = lambda p: np.min([d for d, _ in thing(p)], axis=0)
    a = np.radians(pitch)
    toward = np.array([0, np.sin(a), np.cos(a)])
    up, right = np.array([0, np.cos(a), -np.sin(a)]), np.array([1.0, 0, 0])
    eye = np.array([0, high / 2, 0]) + toward * 5.5
    s = (np.arange(n1) + 0.5) / n1 * 2 - 1
    u, v = np.meshgrid(s, -s)
    way = -toward + (u[..., None] * right + v[..., None] * up) * 0.165 * max(high, 1.15)
    way /= np.linalg.norm(way, axis=-1, keepdims=True)
    t, hit = march(field, eye, way)
    p = eye + way * t[..., None]
    parts = thing(p)
    which = np.argmin([d for d, _ in parts], axis=0)
    paint = np.array([hexrgb(c) for _, c in parts])[which]
    e = 0.002
    n = np.stack([field(p + e * k) - field(p - e * k) for k in np.eye(3)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9
    key = np.array([-0.45, 0.72, 0.62]) / np.linalg.norm([-0.45, 0.72, 0.62])
    shade = lambda q: np.min([np.clip(5 * field(q + key * d) / d, 0, 1) for d in np.linspace(0.05, 1.3, 14)], axis=0)
    sun = np.clip(n @ key, 0, 1) * shade(p + n * 0.01)
    half = key - way
    half /= np.linalg.norm(half, axis=-1, keepdims=True)
    colour = paint * (0.34 + 0.12 * n[..., 1:2] + 0.8 * sun[..., None]) + 0.12 * (np.clip((n * half).sum(-1), 0, 1) ** 40)[..., None]
    wall = [0.42, 0.24, 0.13] if name == "wave" else [0.8, 0.788, 0.76]  # white foam needs a wall that is not white
    back = np.ones((n1, n1, 3)) * (1 + 0.05 * v[..., None]) * wall
    if ground:  # a pale table that meets the wall without a line, with the soft shadow of the thing on it
        reach = np.where(way[..., 1] < -1e-3, -eye[1] / np.minimum(way[..., 1], -1e-3), 1e9)
        floor = eye + way * np.minimum(reach, 20)[..., None]
        dark = np.where(reach < 20, shade(floor + [0, 0.004, 0]), 1)
        back = back * (0.62 + 0.38 * dark)[..., None] if room is None else room(eye, way, reach, dark)
    rgb = np.where(hit[..., None], colour, back)
    rgb = np.clip(rgb, 0, 1).reshape(size, FINE, size, FINE, 3).mean((1, 3))
    if camera is None:
        rgb = np.where(rgb <= 0.0031308, rgb * 12.92, 1.055 * np.clip(rgb, 0, 1) ** (1 / 2.4) - 0.055)
        rgb = rgb + np.random.default_rng(7).normal(0, 0.008, rgb.shape)
    else:
        rgb = camera(rgb)
    near = np.where(hit, 1 - (t - t[hit].min()) / (np.ptp(t[hit]) + 1e-9) * 0.9, 0)
    near = near[::FINE, ::FINE]
    # The side, straight on, in the picture's own height: the middle is z = 0.
    y, z = np.meshgrid((1 - (np.arange(200) + 0.5) / 200) * high * 1.1 - high * 0.05, ((np.arange(200) + 0.5) / 200 - 0.5) * high * 1.1, indexing="ij")
    side = np.zeros(y.shape, bool)
    for x in np.linspace(-1, 1, 81):
        side |= field(np.stack([np.full(y.shape, x), y, z], -1)) < 0
    return (np.clip(rgb, 0, 1) * 255).astype(np.uint8), (near * 255).astype(np.uint8), side.astype(np.uint8) * 255


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for name in sys.argv[1:] or THINGS:
        rgb, near, side = picture(name)
        if name != "creature":
            Image.fromarray(rgb).save(OUT / f"{name}.jpg", quality=92)
        else:
            Image.fromarray(rgb).save(OUT / f"{name}.png", optimize=True)
        Image.fromarray(near).save(OUT / f"{name}_depth.png", optimize=True)
        Image.fromarray(side).save(OUT / f"{name}_side.png", optimize=True)
        print(name, rgb.shape)
