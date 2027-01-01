# The ground of a place by math: gentle hills that lie flat where things stand, a pond, a path.
import math
import random


def lumps(seed):
    """Smooth random heights between -1 and 1, the same for the same seed."""
    dice = random.Random(seed)
    table = [dice.uniform(-1, 1) for _ in range(256)]

    def at(x, y):
        i, j = math.floor(x), math.floor(y)
        u, v = x - i, y - j
        u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
        a, b, c, d = (table[((i + di) * 57 + (j + dj) * 131) % 256] for di, dj in ((0, 0), (1, 0), (0, 1), (1, 1)))
        return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v

    return at


def near_path(x, y, points):
    best = 1e9
    for (ax, ay), (bx, by) in zip(points, points[1:]):
        dx, dy = bx - ax, by - ay
        t = max(0.0, min(1.0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy or 1)))
        best = min(best, math.hypot(x - ax - t * dx, y - ay - t * dy))
    return best


def ground(place):
    """height(x, y) and kind(x, y): "grass", "path", "shore" or "water bed"."""
    g, water, path = place["ground"], place["water"], place["path"]
    noise = lumps(int(g["seed"]))

    def height(x, y):
        rise = min(1.0, max(0.0, (math.hypot(x, y) - g["flat"]) / 2))
        h = g["hills"] * rise * (noise(x / 2.2, y / 2.2) * 0.75 + noise(x / 0.9 + 9, y / 0.9) * 0.25 + 0.35)
        if water:
            d = math.hypot(x - water["at"][0], y - water["at"][1]) / water["radius"]
            if d < 1.35:
                k = min(1.0, max(0.0, (1.35 - d) / 0.45))
                h = h * (1 - k) - 0.22 * k
        return h

    def kind(x, y):
        if water:
            d = math.hypot(x - water["at"][0], y - water["at"][1]) / water["radius"]
            if d < 1.0:
                return "water bed"
            if d < 1.22:
                return "shore"
        if path and near_path(x, y, path["points"]) < path.get("wide", 0.6) / 2:
            return "path"
        return "grass"

    return height, kind
