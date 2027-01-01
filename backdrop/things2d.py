# The flat drawings a scene is made of. Each stands with its foot at (x, y); k is its size.
from draw import mix, shade

WOOD, WHITE, GLOW = (138, 90, 58), (255, 250, 240), (255, 214, 106)


def tree(layer, x, y, k, leaf, dice):
    layer.box(x - 9 * k, y - 60 * k, 18 * k, 62 * k, WOOD, 6 * k)
    for dx, dy, r, t in ((0, -110, 55, 1.0), (-38, -82, 38, 0.9), (38, -84, 40, 0.94), (12, -138, 32, 1.12)):
        layer.oval(x + dx * k, y + dy * k, r * k, r * 0.92 * k, shade(leaf, t))


def pine(layer, x, y, k, leaf, dice):
    layer.box(x - 6 * k, y - 30 * k, 12 * k, 32 * k, WOOD)
    for i, (wide, base) in enumerate(((54, 22), (43, 62), (31, 102))):
        top = y - (base + 70) * k
        layer.poly([(x - wide * k, y - base * k), (x, top), (x + wide * k, y - base * k)], shade(leaf, 0.88 + 0.1 * i))
        layer.poly([(x, top), (x + wide * k, y - base * k), (x, y - base * k)], shade(leaf, 0.76 + 0.1 * i))


def palm(layer, x, y, k, leaf, dice):
    lean = float(dice.uniform(-26, 26))
    layer.poly([(x - 9 * k, y), (x + 9 * k, y), (x + (lean + 5) * k, y - 150 * k), (x + (lean - 5) * k, y - 150 * k)], WOOD)
    tx, ty = x + lean * k, y - 150 * k
    for dx, dy in ((-80, 18), (80, 22), (-56, -34), (58, -30), (4, -54)):
        layer.poly([(tx, ty), (tx + dx * 0.55 * k, ty + (dy - 24) * k), (tx + dx * k, ty + dy * k), (tx + dx * 0.5 * k, ty + (dy + 6) * k)], shade(leaf, 1.05 if dy < 0 else 0.9))
    for dx in (-10, 9):
        layer.oval(tx + dx * k, ty + 10 * k, 10 * k, 11 * k, shade(WOOD, 0.8))


def cactus(layer, x, y, k, leaf, dice):
    layer.box(x - 14 * k, y - 120 * k, 28 * k, 122 * k, leaf, 14 * k)
    for side, high in ((-1, 70), (1, 88)):
        layer.box(min(x, x + side * 46 * k), y - high * k, 46 * k, 16 * k, shade(leaf, 0.92), 8 * k)
        layer.box(x + side * 46 * k - 9 * k, y - (high + 34) * k, 18 * k, 50 * k, shade(leaf, 0.92), 9 * k)


def bush(layer, x, y, k, leaf, dice):
    for dx, r in ((-26, 22), (24, 20), (0, 32)):
        layer.oval(x + dx * k, y - r * 0.6 * k, r * k, r * 0.8 * k, shade(leaf, 1.08 if r == 32 else 0.92))


def flowers(layer, x, y, k, leaf, dice):
    colour = ((255, 122, 134), (255, 214, 106), (196, 150, 245), WHITE)[int(dice.integers(4))]
    for dx, high in ((-18, 22), (0, 34), (17, 18)):
        layer.box(x + dx * k - 1.5 * k, y - high * k, 3 * k, high * k, shade(leaf, 0.8))
        layer.oval(x + dx * k, y - high * k, 8 * k, 8 * k, colour)
        layer.oval(x + dx * k, y - high * k, 3 * k, 3 * k, (250, 180, 60))


def rock(layer, x, y, k, leaf, dice):
    stone = (143, 149, 163)
    layer.oval(x, y - 12 * k, 34 * k, 20 * k, stone)
    layer.oval(x - 10 * k, y - 18 * k, 17 * k, 10 * k, shade(stone, 1.14))


def house(layer, x, y, k, leaf, dice):
    wall = ((252, 232, 190), (240, 240, 226), (244, 198, 170), (201, 224, 238))[int(dice.integers(4))]
    roof = ((198, 76, 56), (62, 118, 176), (120, 92, 160))[int(dice.integers(3))]
    layer.box(x - 62 * k, y - 96 * k, 124 * k, 96 * k, wall, 5 * k)
    layer.box(x + 28 * k, y - 160 * k, 18 * k, 40 * k, shade(roof, 0.75))
    layer.poly([(x - 80 * k, y - 90 * k), (x, y - 158 * k), (x + 80 * k, y - 90 * k)], roof)
    layer.box(x - 16 * k, y - 52 * k, 32 * k, 52 * k, WOOD, 12 * k)
    for dx in (-48, 26):
        layer.box(x + dx * k, y - 66 * k, 22 * k, 24 * k, GLOW, 3 * k)


def tower(layer, x, y, k, leaf, dice):
    wall = ((122, 140, 180), (176, 132, 160), (110, 158, 166), (196, 160, 132))[int(dice.integers(4))]
    wide, high = float(dice.uniform(70, 130)) * k, float(dice.uniform(140, 330)) * k
    layer.box(x - wide / 2, y - high, wide, high + 4, wall, 6 * k)
    layer.box(x - wide * 0.3, y - high - 16 * k, wide * 0.6, 18 * k, shade(wall, 0.85), 4 * k)
    row = y - high + 18 * k
    while row < y - 30 * k:
        for i in range(3):
            lit = dice.random() < 0.6
            layer.box(x - wide * 0.34 + i * wide * 0.26, row, wide * 0.16, 18 * k, GLOW if lit else shade(wall, 0.72), 2 * k)
        row += 34 * k


def boat(layer, x, y, k, leaf, dice):
    layer.box(x - 2 * k, y - 110 * k, 4 * k, 96 * k, WOOD)
    layer.poly([(x + 4 * k, y - 108 * k), (x + 58 * k, y - 30 * k), (x + 4 * k, y - 30 * k)], WHITE)
    layer.poly([(x - 4 * k, y - 92 * k), (x - 42 * k, y - 30 * k), (x - 4 * k, y - 30 * k)], (255, 122, 110))
    layer.poly([(x - 60 * k, y - 22 * k), (x + 66 * k, y - 22 * k), (x + 40 * k, y), (x - 40 * k, y)], WOOD)


def cloud(layer, x, y, k, colour, dice):
    for dx, dy, r in ((-60, 8, 34), (-20, -10, 50), (30, -2, 42), (72, 12, 28), (0, 14, 44)):
        layer.oval(x + dx * k, y + dy * k, r * k, r * 0.72 * k, colour)
