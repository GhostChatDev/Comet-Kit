# The flat drawings a scene is made of. Each stands with its foot at (x, y); k is its size. Light comes from the left.
import math

from draw import mix, shade

WOOD, WHITE, GLOW = (138, 90, 58), (255, 250, 240), (255, 214, 106)


def tree(layer, x, y, k, leaf, dice):
    layer.poly([(x - 13 * k, y + 2), (x - 7 * k, y - 22 * k), (x - 6 * k, y - 78 * k), (x + 6 * k, y - 78 * k), (x + 8 * k, y - 22 * k), (x + 15 * k, y + 2)], WOOD)
    layer.line([(x, y - 50 * k), (x - 24 * k, y - 82 * k)], WOOD, 6 * k)
    layer.line([(x, y - 60 * k), (x + 22 * k, y - 90 * k)], WOOD, 5 * k)
    crown = ((0, -112, 52), (-40, -88, 36), (41, -90, 38), (-22, -132, 34), (20, -140, 33), (0, -84, 34))
    for dx, dy, r in crown:                                # the shaded underside first
        layer.oval(x + (dx + 4) * k, y + (dy + 7) * k, r * k, r * 0.92 * k, shade(leaf, 0.76))
    for dx, dy, r in crown:
        layer.oval(x + dx * k, y + dy * k, r * k, r * 0.9 * k, shade(leaf, 0.98))
    for _ in range(22):                                    # little bunches of leaves, lighter towards the light
        a, far = float(dice.uniform(0, 6.283)), float(dice.uniform(0, 1)) ** 0.5
        dx, dy = math.cos(a) * far * 56, -108 + math.sin(a) * far * 40
        light = 1.18 if dx + (dy + 108) < -14 else 1.07 if dx < 12 else 0.9
        layer.oval(x + dx * k, y + dy * k, 11 * k, 8 * k, shade(leaf, light))
    if dice.random() < 0.3:                                # now and then it bears fruit
        for dx, dy in ((-30, -96), (8, -124), (34, -88), (-4, -78)):
            layer.oval(x + dx * k, y + dy * k, 7 * k, 7 * k, (226, 70, 62))
            layer.oval(x + (dx - 2) * k, y + (dy - 2) * k, 2 * k, 2 * k, WHITE)


def pine(layer, x, y, k, leaf, dice):
    layer.box(x - 6 * k, y - 30 * k, 12 * k, 32 * k, WOOD)
    for i, (wide, base) in enumerate(((56, 18), (45, 58), (33, 98))):
        top, low = y - (base + 74) * k, y - base * k
        edge = [(x - wide * k + j * wide * k / 4, low + (7 if j % 2 else -3) * k) for j in range(9)]          # a hem of branches
        layer.poly([(x, top)] + edge[::-1], shade(leaf, 0.86 + 0.11 * i))
        layer.poly([(x, top)] + edge[4:][::-1], shade(leaf, 0.72 + 0.11 * i))
        layer.line([(x - 4 * k, top + 12 * k), (x - wide * 0.62 * k, low - 12 * k)], shade(leaf, 1.12 + 0.08 * i), 4 * k)


def palm(layer, x, y, k, leaf, dice):
    lean = float(dice.uniform(18, 46)) * (1 if dice.random() < 0.5 else -1)
    spine = [(x + lean * (i / 7) ** 2 * k, y - 24 * i * k) for i in range(8)]
    for i, ((ax, ay), (bx, by)) in enumerate(zip(spine, spine[1:])):          # rings of bark, thinner upwards
        low, high = (15 - i * 1.1) * k, (13 - i * 1.1) * k
        layer.poly([(ax - low, ay), (ax + low, ay), (bx + high, by), (bx - high, by)], shade(WOOD, 1.06 if i % 2 else 0.94))
    tx, ty = spine[-1]
    for n, (dx, dy) in enumerate(((-96, 34), (98, 38), (-86, -26), (88, -22), (-36, -62), (40, -58))):
        colour = shade(leaf, 1.14 if dy < -40 else 1.0 if dy < 0 else 0.84)
        rib = [(tx + dx * t * k, ty + (dy * t * t - 44 * math.sin(t * math.pi * 0.9) * (1 - abs(dy) / 140)) * k) for t in (0, 0.25, 0.5, 0.75, 1.0)]
        width = [6, 22, 25, 18, 1]
        upper = [(px, py - w * k * 0.55) for (px, py), w in zip(rib, width)]
        lower = []
        for i, ((px, py), w) in enumerate(zip(rib, width)):
            lower.append((px, py + w * k * 0.85))
            if i < 4:                                      # the cuts between the leaflets
                lower.append(((px + rib[i + 1][0]) / 2, (py + rib[i + 1][1]) / 2 + 3 * k))
        layer.poly(upper + lower[::-1], colour)
        layer.line(rib, shade(leaf, 0.66), 2.5 * k)
    for dx, dy in ((-11, 9), (9, 11), (0, 3)):
        layer.oval(tx + dx * k, ty + dy * k, 10 * k, 11 * k, (120, 78, 50))


def cactus(layer, x, y, k, leaf, dice):
    layer.box(x - 14 * k, y - 120 * k, 28 * k, 122 * k, leaf, 14 * k)
    for side, high in ((-1, 70), (1, 88)):
        layer.box(min(x, x + side * 46 * k), y - high * k, 46 * k, 16 * k, shade(leaf, 0.92), 8 * k)
        layer.box(x + side * 46 * k - 9 * k, y - (high + 34) * k, 18 * k, 50 * k, shade(leaf, 0.92), 9 * k)
    for dx in (-6, 5):                                     # ribs, and now and then a flower on top
        layer.line([(x + dx * k, y - 108 * k), (x + dx * k, y - 8 * k)], shade(leaf, 1.14 if dx < 0 else 0.82), 2.5 * k)
    if dice.random() < 0.5:
        layer.oval(x, y - 122 * k, 10 * k, 8 * k, (240, 110, 140))
        layer.oval(x, y - 124 * k, 4 * k, 3 * k, GLOW)


def bush(layer, x, y, k, leaf, dice):
    for dx, r in ((-28, 22), (27, 20), (0, 32)):
        layer.oval(x + (dx + 3) * k, y - r * 0.5 * k, r * k, r * 0.82 * k, shade(leaf, 0.76))
        layer.oval(x + dx * k, y - r * 0.64 * k, r * k, r * 0.78 * k, shade(leaf, 1.02))
    for _ in range(12):
        dx, up = float(dice.uniform(-40, 32)), float(dice.uniform(12, 44)) * 0.9
        layer.oval(x + dx * k, y - up * k, 6 * k, 4.5 * k, shade(leaf, 1.2 if dx < 0 else 0.92))


def flowers(layer, x, y, k, leaf, dice):
    colour = ((255, 122, 134), (255, 170, 80), (196, 150, 245), WHITE)[int(dice.integers(4))]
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
    layer.box(x + 26 * k, y - 164 * k, 20 * k, 50 * k, (150, 120, 120))
    layer.box(x + 22 * k, y - 170 * k, 28 * k, 9 * k, (110, 88, 96), 3 * k)
    for i, r in enumerate((9, 13, 18, 22)):                # smoke from the chimney
        layer.glow(x + (40 + i * 13 + i * i * 2) * k, y - (188 + i * 27) * k, r * k, r * 0.8 * k, (250, 248, 246), 150 - i * 24, 3)
    layer.box(x - 62 * k, y - 96 * k, 124 * k, 96 * k, wall, 5 * k)
    layer.box(x + 30 * k, y - 96 * k, 32 * k, 96 * k, shade(wall, 0.9), 5 * k)
    layer.box(x - 66 * k, y - 10 * k, 132 * k, 12 * k, (150, 148, 160), 4 * k)
    layer.poly([(x - 82 * k, y - 88 * k), (x, y - 162 * k), (x + 82 * k, y - 88 * k)], roof)
    for row, high in enumerate((100, 116, 132)):           # rows of tiles
        half = (162 - high) / 74 * 82 - 8
        for i in range(int(half * 2 // 17)):
            layer.oval(x + (-half + 11 + i * 17 + (row % 2) * 5) * k, y - high * k, 8.5 * k, 6 * k, shade(roof, 1.14 if (i + row) % 3 == 0 else 0.9))
    layer.line([(x - 84 * k, y - 87 * k), (x, y - 163 * k), (x + 84 * k, y - 87 * k)], shade(roof, 0.66), 7 * k)
    layer.box(x - 18 * k, y - 56 * k, 36 * k, 56 * k, shade(WOOD, 0.72), 14 * k)
    layer.box(x - 14 * k, y - 52 * k, 28 * k, 52 * k, WOOD, 11 * k)
    layer.oval(x + 8 * k, y - 26 * k, 3 * k, 3 * k, GLOW)
    for dx in (-52, 26):
        layer.box(x + (dx - 4) * k, y - 72 * k, 32 * k, 34 * k, WHITE, 4 * k)
        layer.box(x + dx * k, y - 68 * k, 24 * k, 26 * k, GLOW, 2 * k)
        layer.box(x + (dx + 10.5) * k, y - 68 * k, 3 * k, 26 * k, WHITE)
        layer.box(x + dx * k, y - 56.5 * k, 24 * k, 3 * k, WHITE)
        layer.box(x + (dx - 5) * k, y - 40 * k, 34 * k, 7 * k, shade(WOOD, 0.9), 3 * k)
        for i in range(4):
            layer.oval(x + (dx - 1 + i * 9) * k, y - 42 * k, 5 * k, 5 * k, (232, 82, 100) if i % 2 else (255, 170, 80))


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
