# Three more worlds: snow, under the sea, and space. Each stands with its foot at (x, y); k is its size.
import math

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from draw import H, W, mix, shade

SNOW, SNOW_SHADE, COAL, ORANGE = (250, 252, 255), (206, 220, 242), (52, 52, 68), (244, 140, 52)


def snowpine(layer, x, y, k, leaf, dice):
    layer.box(x - 6 * k, y - 30 * k, 12 * k, 32 * k, (130, 90, 72))
    for i, (wide, base) in enumerate(((56, 18), (45, 58), (33, 98))):
        top, low = y - (base + 74) * k, y - base * k
        layer.poly([(x - wide * k, low), (x, top), (x + wide * k, low)], shade(leaf, 0.9 + 0.1 * i))
        cap = [(x - wide * 0.52 * k, top + 36 * k), (x, top), (x + wide * 0.52 * k, top + 36 * k)]
        dips = [(x + wide * k * f, top + (30 if j % 2 else 44) * k) for j, f in enumerate((0.3, 0.14, -0.02, -0.18, -0.34))]
        layer.poly(cap + dips, SNOW)
        for side in (-1, 1):                               # snow resting on the tips
            layer.oval(x + side * wide * 0.82 * k, low - 5 * k, 11 * k, 5 * k, SNOW)


def snowman(layer, x, y, k, leaf, dice):
    for up, r in ((32, 36), (80, 27), (118, 20)):
        layer.oval(x + 3 * k, y - (up - 3) * k, r * k, r * k, SNOW_SHADE)
        layer.oval(x - 1 * k, y - up * k, (r - 2) * k, (r - 2) * k, SNOW)
    red = ((226, 70, 62), (64, 130, 196), (240, 170, 50))[int(dice.integers(3))]
    layer.box(x - 22 * k, y - 104 * k, 44 * k, 10 * k, red, 4 * k)
    layer.box(x + 8 * k, y - 100 * k, 11 * k, 32 * k, shade(red, 0.9), 4 * k)
    layer.box(x - 24 * k, y - 138 * k, 48 * k, 7 * k, COAL, 3 * k)
    layer.box(x - 15 * k, y - 164 * k, 30 * k, 28 * k, COAL, 4 * k)
    layer.box(x - 15 * k, y - 146 * k, 30 * k, 7 * k, red)
    for dx in (-8, 6):
        layer.oval(x + dx * k, y - 124 * k, 3 * k, 3 * k, COAL)
    layer.poly([(x - 1 * k, y - 119 * k), (x + 24 * k, y - 115 * k), (x - 1 * k, y - 112 * k)], ORANGE)
    for up in (88, 72, 56):
        layer.oval(x - 2 * k, y - up * k, 3.5 * k, 3.5 * k, COAL)
    for side in (-1, 1):
        layer.line([(x + side * 22 * k, y - 84 * k), (x + side * 56 * k, y - 106 * k)], (120, 84, 66), 4 * k)


def igloo(layer, x, y, k, leaf, dice):
    for r, colour in ((122, SNOW_SHADE), (112, SNOW)):
        layer.poly([(x + math.cos(math.pi * i / 24) * r * k, y - math.sin(math.pi * i / 24) * r * 0.86 * k) for i in range(25)], colour)
    for row, high in enumerate((26, 52, 76)):
        half = math.sqrt(max(0, 1 - (high / 97) ** 2)) * 108
        layer.line([(x - half * k, y - high * k), (x + half * k, y - high * k)], SNOW_SHADE, 3 * k)
        for i in range(-2, 3):
            at = i * 40 + (row % 2) * 20
            if abs(at) < half - 8:
                layer.line([(x + at * k, y - high * k), (x + at * k, y - (high - 26) * k)], SNOW_SHADE, 3 * k)
    layer.box(x - 38 * k, y - 60 * k, 76 * k, 62 * k, SNOW, 34 * k)
    layer.box(x - 25 * k, y - 46 * k, 50 * k, 48 * k, (255, 206, 100), 22 * k)
    layer.line([(x + 60 * k, y - 84 * k), (x + 60 * k, y - 160 * k)], (120, 84, 66), 4 * k)
    layer.poly([(x + 60 * k, y - 160 * k), (x + 104 * k, y - 148 * k), (x + 60 * k, y - 134 * k)], (226, 70, 62))


def coral(layer, x, y, k, leaf, dice):
    colour = ((240, 112, 118), (246, 156, 70), (190, 112, 214), (250, 198, 80))[int(dice.integers(4))]
    for side, tall, out in ((-1, 74, 38), (0, 104, 4), (1, 68, 40)):
        tip = (x + side * out * k, y - tall * k)
        layer.line([(x, y), (x + side * out * 0.5 * k, y - tall * 0.5 * k), tip], colour, 13 * k)
        layer.oval(tip[0], tip[1], 9 * k, 9 * k, mix(colour, (255, 255, 255), 0.3))
        twig = (x + (side * out * 0.5 - 24 + 20 * (side > 0) * 2) * k, y - (tall * 0.5 + 30) * k)
        layer.line([(x + side * out * 0.5 * k, y - tall * 0.5 * k), twig], colour, 8 * k)
        layer.oval(twig[0], twig[1], 6 * k, 6 * k, mix(colour, (255, 255, 255), 0.3))


def seaweed(layer, x, y, k, leaf, dice):
    for _ in range(3):
        dx, tall, sway = float(dice.uniform(-26, 26)), float(dice.uniform(80, 180)), float(dice.uniform(0, 6))
        stem = [(x + (dx + math.sin(sway + i * 0.9) * 13) * k, y - tall * i / 8 * k) for i in range(9)]
        layer.line(stem, shade(leaf, float(dice.uniform(0.85, 1.2))), 9 * k)
        for i in range(2, 9, 2):
            layer.oval(stem[i][0] + (9 if i % 4 else -9) * k, stem[i][1], 10 * k, 5 * k, shade(leaf, 1.15))


def fish(layer, x, y, k, colour, way=1):
    """A round friendly fish looking the way it swims."""
    layer.poly([(x - way * 30 * k, y), (x - way * 56 * k, y - 20 * k), (x - way * 56 * k, y + 20 * k)], shade(colour, 0.85))
    layer.oval(x, y, 38 * k, 23 * k, colour)
    layer.poly([(x - way * 8 * k, y - 20 * k), (x + way * 2 * k, y - 36 * k), (x + way * 14 * k, y - 20 * k)], shade(colour, 0.85))
    layer.oval(x - way * 6 * k, y, 6 * k, 20 * k, (255, 255, 255))
    layer.oval(x + way * 20 * k, y - 6 * k, 8 * k, 8 * k, (255, 255, 255))
    layer.oval(x + way * 22 * k, y - 6 * k, 4 * k, 4 * k, COAL)
    layer.line([(x + way * 24 * k, y + 8 * k), (x + way * 31 * k, y + 5 * k)], shade(colour, 0.6), 2.5 * k)


def shoal(layer, y, k, dice, count):
    """Little groups of fish, each group swimming one way."""
    for g in range(count):
        x, high = (g + float(dice.uniform(0.2, 0.8))) * W / count, y + float(dice.uniform(-90, 90))
        colour = ((250, 150, 60), (250, 210, 70), (110, 200, 230), (238, 110, 140))[int(dice.integers(4))]
        way = 1 if dice.random() < 0.5 else -1
        for dx, dy in ((0, 0), (-80, -34), (-96, 30)):
            fish(layer, x + way * dx * k, high + dy * k, k * (1.0 if dx == 0 else 0.7), colour, way)


def wreck(layer, x, y, k, leaf, dice):
    """An old sailing ship resting on the sand, and its treasure."""
    wood = (150, 104, 78)
    layer.line([(x - 10 * k, y - 70 * k), (x + 26 * k, y - 250 * k)], shade(wood, 0.8), 11 * k)
    layer.poly([(x + 24 * k, y - 236 * k), (x + 110 * k, y - 196 * k), (x + 72 * k, y - 180 * k), (x + 96 * k, y - 140 * k), (x + 8 * k, y - 152 * k)], (226, 228, 214))
    layer.poly([(x - 170 * k, y - 100 * k), (x - 120 * k, y - 84 * k), (x + 120 * k, y - 66 * k), (x + 180 * k, y - 112 * k), (x + 138 * k, y + 6 * k), (x - 128 * k, y + 6 * k)], wood)
    for high in (22, 46):
        layer.line([(x - 140 * k, y - high * k), (x + 150 * k, y - (high - 6) * k)], shade(wood, 0.76), 4 * k)
    for dx in (-80, -24, 32):
        layer.oval(x + dx * k, y - 40 * k, 14 * k, 14 * k, (230, 190, 90))
        layer.oval(x + dx * k, y - 40 * k, 9 * k, 9 * k, (40, 70, 96))
    layer.box(x + 150 * k, y - 34 * k, 62 * k, 40 * k, (170, 112, 60), 6 * k)
    layer.box(x + 150 * k, y - 50 * k, 62 * k, 20 * k, (190, 128, 66), 10 * k)
    layer.box(x + 176 * k, y - 36 * k, 10 * k, 16 * k, (255, 214, 90), 3 * k)
    for dx, dy in ((160, 44), (176, 56), (194, 46)):
        layer.oval(x + dx * k, y - dy * k, 8 * k, 6 * k, (255, 214, 90))


def crystal(layer, x, y, k, leaf, dice):
    colour = ((120, 220, 230), (220, 140, 240), (140, 240, 170))[int(dice.integers(3))]
    layer.glow(x, y - 40 * k, 44 * k, 44 * k, colour, 80, 12)
    for dx, tall, lean in ((-22, 58, -12), (20, 48, 14), (0, 92, 2)):
        tip = (x + (dx + lean) * k, y - tall * k)
        layer.poly([(x + (dx - 13) * k, y), (tip[0] - 11 * k, tip[1] + 22 * k), tip, (x + dx * k, y)], mix(colour, (255, 255, 255), 0.25))
        layer.poly([(x + dx * k, y), tip, (tip[0] + 11 * k, tip[1] + 22 * k), (x + (dx + 13) * k, y)], shade(colour, 0.78))


def crater(layer, x, y, k, leaf, dice):
    layer.oval(x, y, 62 * k, 17 * k, shade(leaf, 1.22))
    layer.oval(x, y + 3 * k, 50 * k, 12 * k, shade(leaf, 0.66))


def rocket(layer, x, y, k, leaf, dice):
    red, white = (232, 82, 63), (242, 244, 250)
    for side in (-1, 1):
        layer.line([(x + side * 30 * k, y - 60 * k), (x + side * 74 * k, y)], (150, 156, 178), 9 * k)
        layer.poly([(x + side * 38 * k, y - 120 * k), (x + side * 82 * k, y - 38 * k), (x + side * 38 * k, y - 52 * k)], red)
    layer.box(x - 44 * k, y - 236 * k, 88 * k, 200 * k, white, 30 * k)
    layer.box(x + 14 * k, y - 226 * k, 30 * k, 180 * k, (212, 218, 234), 14 * k)
    layer.poly([(x - 44 * k, y - 214 * k), (x - 26 * k, y - 262 * k), (x, y - 298 * k), (x + 26 * k, y - 262 * k), (x + 44 * k, y - 214 * k)], red)
    for up, r in ((178, 25), (112, 17)):
        layer.oval(x, y - up * k, r * k, r * k, (112, 124, 156))
        layer.oval(x, y - up * k, (r - 6) * k, (r - 6) * k, (150, 226, 250))
    layer.box(x - 28 * k, y - 40 * k, 56 * k, 16 * k, (110, 116, 140), 5 * k)


def dome(layer, x, y, k, leaf, dice):
    layer.poly([(x + math.cos(math.pi * i / 20) * 66 * k, y - math.sin(math.pi * i / 20) * 62 * k) for i in range(21)], (180, 214, 236))
    layer.line([(x + math.cos(math.pi * i / 20) * 50 * k, y - math.sin(math.pi * i / 20) * 48 * k) for i in range(11, 18)], (255, 255, 255), 5 * k)
    layer.box(x - 76 * k, y - 10 * k, 152 * k, 16 * k, (150, 156, 178), 6 * k)
    for dx in (-30, 6):
        layer.box(x + dx * k, y - 32 * k, 22 * k, 20 * k, (255, 220, 110), 5 * k)
    layer.line([(x, y - 60 * k), (x, y - 100 * k)], (150, 156, 178), 4 * k)
    layer.oval(x, y - 104 * k, 7 * k, 7 * k, (232, 82, 63))


def behind(scene, mood, seed):
    """The far back of the two worlds that have no sky of their own."""
    r = np.random.default_rng(seed + 70)
    if scene == "underwater":
        top, low = {"day": ((92, 206, 226), (16, 86, 136)), "sunset": ((196, 150, 206), (44, 50, 110)), "night": ((30, 72, 124), (6, 20, 52)),
                    "snow": ((170, 222, 240), (52, 112, 162)), "dream": ((180, 200, 250), (100, 76, 170))}[mood]
    else:
        top, low = {"day": ((14, 18, 52), (70, 56, 128)), "sunset": ((36, 20, 70), (170, 80, 120)), "night": ((6, 8, 26), (34, 34, 84)),
                    "snow": ((20, 40, 80), (100, 140, 180)), "dream": ((60, 30, 100), (220, 130, 190))}[mood]
    t = np.linspace(0, 1, H)[:, None, None]
    back = Image.fromarray(np.repeat((np.array(top) * (1 - t) + np.array(low) * t).astype(np.uint8), W, axis=1), "RGB").convert("RGBA")
    over = Image.new("RGBA", (W, H), (255, 255, 255, 0))
    pen = ImageDraw.Draw(over)
    if scene == "underwater":
        for _ in range(9):                                 # light coming down through the water
            x, wide = float(r.uniform(0, W)), float(r.uniform(30, 90))
            for turn in (-W, 0, W):
                pen.polygon([(x + turn, -40), (x + turn + wide, -40), (x + turn + wide * 2.6 + 220, H * 0.9), (x + turn + 220, H * 0.9)], fill=(255, 255, 240, 26))
        back.alpha_composite(over.filter(ImageFilter.GaussianBlur(14)))
        return back
    for _ in range(420):
        x, y, size = float(r.uniform(0, W)), float(r.uniform(0, H * 0.8)), float(r.choice((1, 1, 1.5, 2, 3)))
        pen.ellipse((x - size, y - size, x + size, y + size), fill=(255, 252, 235, int(r.integers(120, 255))))
    px, py = float(r.uniform(300, 700)), 240.0             # a ringed planet and a small blue world
    pen.arc((px - 210, py - 52, px + 210, py + 52), 180, 360, fill=(255, 220, 160, 220), width=13)
    pen.ellipse((px - 112, py - 112, px + 112, py + 112), fill=(236, 146, 96, 255))
    for dy, high, colour in ((-52, 20, (248, 188, 130)), (2, 26, (214, 112, 90)), (52, 16, (248, 188, 130))):
        half = math.sqrt(112 ** 2 - dy ** 2) - 6
        pen.rounded_rectangle((px - half, py + dy - high / 2, px + half, py + dy + high / 2), 8, fill=colour + (255,))
    pen.arc((px - 210, py - 52, px + 210, py + 52), 0, 180, fill=(255, 220, 160, 255), width=13)
    qx, qy = px + float(r.uniform(700, 900)), 170.0
    pen.ellipse((qx - 56, qy - 56, qx + 56, qy + 56), fill=(86, 160, 230, 255))
    for dx, dy, a, b in ((-16, -14, 26, 15), (18, 20, 20, 13), (-22, 26, 11, 8)):
        pen.ellipse((qx + dx - a, qy + dy - b, qx + dx + a, qy + dy + b), fill=(110, 200, 120, 255))
    back.alpha_composite(over)
    return back


def bubbles(seed):
    r = np.random.default_rng(seed + 80)
    sheet = Image.new("RGBA", (W, H), (235, 252, 255, 0))
    pen = ImageDraw.Draw(sheet)
    for _ in range(36):
        x, y = float(r.uniform(0, W)), float(r.uniform(60, H - 120))
        for i in range(int(r.integers(1, 4))):
            size, bx, by = float(r.uniform(5, 14)), x + float(r.uniform(-16, 16)), y - i * 38
            for turn in (-W, 0, W):
                pen.ellipse((bx + turn - size, by - size, bx + turn + size, by + size), outline=(235, 252, 255, 170), width=2, fill=(235, 252, 255, 36))
                pen.ellipse((bx + turn - size * 0.5, by - size * 0.6, bx + turn - size * 0.1, by - size * 0.2), fill=(255, 255, 255, 220))
    return sheet
