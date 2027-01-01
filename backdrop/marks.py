# The one big thing of a scene, and the small life around: grass, pebbles, birds, waves.
import math

from draw import H, W, mix, shade
from things2d import GLOW, WHITE, WOOD

STONE = (172, 176, 190)


def windmill(layer, x, y, k, leaf, dice):
    layer.poly([(x - 46 * k, y), (x - 28 * k, y - 170 * k), (x + 28 * k, y - 170 * k), (x + 46 * k, y)], (246, 230, 200))
    layer.poly([(x, y), (x + 46 * k, y), (x + 28 * k, y - 170 * k), (x, y - 170 * k)], (226, 206, 176))
    layer.poly([(x - 38 * k, y - 166 * k), (x, y - 214 * k), (x + 38 * k, y - 166 * k)], (198, 76, 56))
    layer.box(x - 13 * k, y - 44 * k, 26 * k, 44 * k, WOOD, 12 * k)
    layer.box(x - 10 * k, y - 112 * k, 20 * k, 22 * k, GLOW, 4 * k)
    for i in range(4):
        a = 0.5 + i * math.pi / 2
        u, v = math.cos(a), math.sin(a)
        hub = (x, y - 170 * k)
        layer.line([hub, (x + u * 128 * k, hub[1] + v * 128 * k)], WOOD, 7 * k)
        layer.poly([(x + u * 34 * k, hub[1] + v * 34 * k), (x + u * 124 * k, hub[1] + v * 124 * k), (x + u * 124 * k - v * 30 * k, hub[1] + v * 124 * k + u * 30 * k),
                    (x + u * 34 * k - v * 30 * k, hub[1] + v * 34 * k + u * 30 * k)], WHITE)
    layer.oval(x, y - 170 * k, 11 * k, 11 * k, (198, 76, 56))


def castle(layer, x, y, k, leaf, dice):
    wall, roof = (214, 206, 220), (150, 96, 160)
    layer.box(x - 80 * k, y - 100 * k, 160 * k, 104 * k, wall)
    for i in range(8):
        layer.box(x - 80 * k + i * 21 * k, y - 114 * k, 13 * k, 16 * k, wall)
    for dx, high in ((-96, 160), (96, 150), (0, 206)):
        layer.box(x + (dx - 24) * k, y - high * k, 48 * k, high * k + 4, shade(wall, 0.9 if dx else 1.04))
        layer.poly([(x + (dx - 32) * k, y - high * k), (x + dx * k, y - (high + 70) * k), (x + (dx + 32) * k, y - high * k)], roof)
        layer.line([(x + dx * k, y - (high + 70) * k), (x + dx * k, y - (high + 96) * k)], WOOD, 3 * k)
        layer.poly([(x + dx * k, y - (high + 96) * k), (x + (dx + 28) * k, y - (high + 88) * k), (x + dx * k, y - (high + 80) * k)], (232, 82, 63))
        layer.box(x + (dx - 7) * k, y - (high - 24) * k, 14 * k, 26 * k, GLOW, 7 * k)
    for row in range(4):                                   # stones in the wall, and banners
        for i in range(5):
            layer.box(x + (-74 + i * 32 + (row % 2) * 12) * k, y - (88 - row * 23) * k, 17 * k, 7 * k, shade(wall, 0.84), 2 * k)
    for dx in (-52, 52):
        layer.poly([(x + (dx - 13) * k, y - 90 * k), (x + (dx + 13) * k, y - 90 * k), (x + (dx + 13) * k, y - 36 * k), (x + dx * k, y - 48 * k), (x + (dx - 13) * k, y - 36 * k)], (232, 82, 63))
        layer.oval(x + dx * k, y - 70 * k, 6 * k, 6 * k, GLOW)
    layer.box(x - 28 * k, y - 62 * k, 56 * k, 66 * k, shade(wall, 0.74), 28 * k)
    layer.box(x - 22 * k, y - 56 * k, 44 * k, 60 * k, WOOD, 22 * k)
    for dx in (-10, 0, 10):
        layer.line([(x + dx * k, y - 48 * k), (x + dx * k, y)], shade(WOOD, 0.74), 2.5 * k)


def lighthouse(layer, x, y, k, leaf, dice):
    for dx, ry in ((-60, 26), (0, 40), (62, 22)):
        layer.oval(x + dx * k, y, 60 * k, ry * k, (126, 130, 150))
    for i, (low, high) in enumerate(((46, 40), (40, 34), (34, 29), (29, 24))):
        a, b = y - (26 + i * 52) * k, y - (78 + i * 52) * k
        layer.poly([(x - low * k, a), (x - high * k, b), (x + high * k, b), (x + low * k, a)], (232, 82, 63) if i % 2 == 0 else WHITE)
    layer.box(x - 34 * k, y - 244 * k, 68 * k, 12 * k, (74, 80, 104), 4 * k)
    layer.box(x - 18 * k, y - 280 * k, 36 * k, 38 * k, GLOW, 6 * k)
    layer.poly([(x - 28 * k, y - 278 * k), (x, y - 314 * k), (x + 28 * k, y - 278 * k)], (232, 82, 63))


def pyramid(layer, x, y, k, leaf, dice):
    for dx, size in ((-150, 0.62), (0, 1.0), (170, 0.5)):
        half, high, cx = 170 * k * size, 210 * k * size, x + dx * k
        layer.poly([(cx - half, y + 6), (cx, y - high), (cx + half, y + 6)], (236, 184, 116))
        layer.poly([(cx, y - high), (cx + half, y + 6), (cx + half * 0.18, y + 6)], (196, 136, 100))


def clocktower(layer, x, y, k, leaf, dice):
    wall = (214, 150, 120)
    layer.box(x - 38 * k, y - 300 * k, 76 * k, 304 * k, wall, 4 * k)
    layer.box(x, y - 300 * k, 38 * k, 304 * k, shade(wall, 0.86))
    layer.poly([(x - 50 * k, y - 298 * k), (x, y - 386 * k), (x + 50 * k, y - 298 * k)], (62, 118, 140))
    layer.oval(x, y - 258 * k, 28 * k, 28 * k, WHITE)
    layer.line([(x, y - 276 * k), (x, y - 258 * k), (x + 13 * k, y - 250 * k)], (60, 50, 70), 4 * k)
    for row in range(4):
        layer.box(x - 9 * k, y - (196 - row * 44) * k, 18 * k, 26 * k, GLOW, 9 * k)


def bigtree(layer, x, y, k, leaf, dice):
    layer.poly([(x - 40 * k, y), (x - 20 * k, y - 60 * k), (x - 17 * k, y - 150 * k), (x + 17 * k, y - 150 * k), (x + 22 * k, y - 60 * k), (x + 44 * k, y)], WOOD)
    for dx, dy, r, t in ((0, -225, 100, 0.94), (-88, -170, 66, 0.84), (90, -176, 70, 0.9), (-50, -262, 62, 1.06), (44, -272, 56, 1.14), (8, -206, 62, 1.02)):
        layer.oval(x + dx * k, y + dy * k, r * k, r * 0.86 * k, shade(leaf, t))
    layer.box(x - 13 * k, y - 38 * k, 26 * k, 38 * k, shade(WOOD, 0.55), 13 * k)
    layer.box(x - 9 * k, y - 104 * k, 18 * k, 20 * k, GLOW, 9 * k)
    for dx, dy in ((-96, -128), (-48, -150), (58, -146), (100, -118)):              # lanterns hung in the crown
        layer.line([(x + dx * k, y + (dy - 22) * k), (x + dx * k, y + dy * k)], WOOD, 3 * k)
        layer.box(x + (dx - 8) * k, y + dy * k, 16 * k, 20 * k, GLOW, 6 * k)


def tuft(layer, x, y, k, colour, dice):
    for i in range(5):
        lean = (i - 2) * 7 + float(dice.uniform(-4, 4))
        high = (30 - abs(i - 2) * 5) * float(dice.uniform(0.8, 1.25))
        layer.poly([(x + (i - 2) * 4 * k - 3 * k, y), (x + lean * k, y - high * k), (x + (i - 2) * 4 * k + 3 * k, y)], shade(colour, 0.9 + 0.06 * i))


def birds(layer, x, y, dice, colour):
    for _ in range(5):
        bx, by, k = x + float(dice.uniform(-120, 120)), y + float(dice.uniform(-40, 40)), float(dice.uniform(0.6, 1.1))
        layer.line([(bx - 16 * k, by - 6 * k), (bx - 7 * k, by - 10 * k), (bx, by), (bx + 7 * k, by - 10 * k), (bx + 16 * k, by - 6 * k)], colour, 3 * k)


def waves(layer, colour, dice, top, bottom, sun_x):
    """The sea comes nearer in wider and wider strokes, with a road of light under the sun."""
    for _ in range(210):
        d = float(dice.random()) ** 1.4
        y, long = top + 6 + d * (bottom - top), 14 + d * 110
        x = float(dice.uniform(0, W))
        layer.box(x, y, long, 2 + d * 5, mix(colour, (255, 255, 255), 0.22 + 0.2 * float(dice.random())) + (255,), 3)
    for _ in range(90):
        d = float(dice.random())
        y, long = top + 4 + d * (bottom - top), float(dice.uniform(10, 40)) * (0.5 + d)
        x = sun_x + float(dice.normal(0, 14 + 60 * d)) - long / 2
        layer.box(x, y, long, 2 + d * 4, (255, 244, 205, 255), 2)


def balloon(layer, x, y, k, dice):
    """A hot-air balloon far off, its basket under it. (x, y): the middle of the envelope."""
    one, two = (232, 82, 63), (255, 214, 140)
    layer.oval(x, y, 52 * k, 60 * k, one)
    layer.poly([(x - 40 * k, y + 38 * k), (x + 40 * k, y + 38 * k), (x + 11 * k, y + 76 * k), (x - 11 * k, y + 76 * k)], one)
    layer.oval(x, y, 30 * k, 60 * k, two)
    layer.oval(x, y, 10 * k, 60 * k, one)
    for dx in (-9, 9):
        layer.line([(x + dx * k, y + 76 * k), (x + dx * 0.7 * k, y + 94 * k)], (90, 70, 80), 2 * k)
    layer.box(x - 11 * k, y + 92 * k, 22 * k, 17 * k, WOOD, 4 * k)


def fence(layer, x, y, k, height, dice):
    """A length of fence that follows the ground."""
    posts = [(x + i * 34 * k, float(height(x + i * 34 * k)) + 16 * k) for i in range(8)]
    for high in (16, 31):
        layer.line([(px, py - high * k) for px, py in posts], shade(WOOD, 1.12), 6 * k)
    for px, py in posts:
        layer.box(px - 5 * k, py - 44 * k, 10 * k, 46 * k, WOOD, 5 * k)


def lamppost(layer, x, y, k, dice):
    layer.box(x - 4 * k, y - 130 * k, 8 * k, 132 * k, (70, 76, 100), 3 * k)
    layer.box(x - 13 * k, y - 154 * k, 26 * k, 28 * k, GLOW, 7 * k)
    layer.box(x - 17 * k, y - 162 * k, 34 * k, 10 * k, (70, 76, 100), 4 * k)


def path(layer, x, top, bottom, colour, start=0):
    """A way that winds towards the eye, wider as it comes. Only what lies below `start` is drawn."""
    left, right = [], []
    for i in range(13):
        t = i / 12
        mid, half = x + math.sin(t * 4.2) * 70 * (1 - t * 0.5), 7 + t * t * 70
        y = top + (bottom - top) * t
        if y >= start - (bottom - top) / 12:
            left.append((mid - half, max(y, start)))
            right.append((mid + half, max(y, start)))
    layer.poly(left + right[::-1], colour)


def lake(layer, x, y, colour, dice):
    """Still water with the light of the sky lying on it."""
    layer.glow(x, y, 300, 44, mix(colour, (236, 220, 170), 0.55), 255, 3)
    layer.oval(x, y, 270, 34, colour)
    layer.oval(x, y - 10, 210, 17, mix(colour, (255, 255, 255), 0.28))
    for _ in range(26):
        dx, dy = float(dice.uniform(-210, 190)), float(dice.uniform(-12, 24))
        layer.box(x + dx * (1 - abs(dy) / 60), y + dy, float(dice.uniform(14, 52)), 3, mix(colour, (255, 255, 255), 0.6), 1.5)
    for dx, k in ((-80, 0.5), (96, 0.38)):                  # toy boats of folded paper
        layer.poly([(x + dx - 40 * k, y + 2), (x + dx + 40 * k, y + 2), (x + dx + 24 * k, y + 16 * k), (x + dx - 24 * k, y + 16 * k)], (250, 248, 240))
        layer.poly([(x + dx - 20 * k, y + 2), (x + dx, y - 34 * k), (x + dx + 20 * k, y + 2)], (232, 82, 63) if dx < 0 else (255, 200, 90))
