# The scenes: very far shapes, a far, a middle and a near layer, and grass in front. Farther things are paler (the air is in between).
import numpy as np
from PIL import Image

import marks
import things2d as t
import worlds
from draw import H, W, Layer, mix, ridge, shade

SCENES = {
    #            far land          middle land      near land        leaves          what stands: far, middle, near                  the one big thing: which, on which layer
    "meadow":   ((140, 184, 150), (132, 190, 96),  (104, 170, 72),  (70, 146, 70),  (("tree", 14),), (("house", 2), ("tree", 9)), (("flowers", 18), ("bush", 7), ("rock", 3)), ("windmill", 1)),
    "forest":   ((116, 172, 164), (94, 166, 122),  (80, 142, 88),    (44, 112, 76),  (("pine", 60),), (("pine", 26), ("tree", 5)), (("pine", 5), ("bush", 10), ("flowers", 8)), ("bigtree", 1)),
    "mountains": ((124, 140, 176), (104, 154, 128), (96, 152, 92), (46, 112, 86),  (("pine", 16),), (("pine", 24), ("house", 2)), (("rock", 8), ("pine", 4), ("flowers", 12)), ("castle", 0)),
    "desert":   ((212, 142, 118), (234, 180, 110), (240, 196, 120), (80, 150, 92),  (), (("cactus", 6), ("rock", 6)), (("cactus", 3), ("rock", 7)), ("pyramid", 0)),
    "seaside":  ((96, 140, 160),  (52, 146, 184),  (240, 212, 148), (60, 154, 80),  (("pine", 10),), (("boat", 3),), (("palm", 4), ("rock", 5), ("bush", 6)), ("lighthouse", 1)),
    "town":     ((122, 134, 182), (142, 146, 168), (116, 172, 94),  (80, 150, 80),  (("tower", 26),), (("tower", 7), ("house", 6), ("tree", 6)), (("bush", 10), ("flowers", 14), ("tree", 3)), ("clocktower", 1)),
    "snow":     ((168, 196, 232), (214, 228, 248), (240, 245, 255), (52, 112, 116), (("snowpine", 40),), (("snowpine", 18), ("snowman", 2)), (("rock", 4), ("snowpine", 3), ("snowman", 1)), ("igloo", 1)),
    "underwater": ((60, 130, 170), (96, 150, 160), (232, 206, 148), (58, 164, 108), (("seaweed", 14), ("coral", 10)), (("coral", 7), ("seaweed", 7)), (("coral", 6), ("seaweed", 6), ("rock", 5)), ("wreck", 1)),
    "space":    ((116, 96, 166),  (146, 118, 186), (172, 146, 204), (150, 124, 186), (("crystal", 5), ("crater", 8)), (("dome", 2), ("crater", 5), ("crystal", 4)), (("crater", 6), ("rock", 7), ("crystal", 3)), ("rocket", 1)),
}
SPEEDS = (("far", 0.2, 0.55, 0.24), ("middle", 0.5, 0.95, 0.08), ("near", 1.0, 1.45, 0.0))       # name, scroll, size of things, air in between
SUN_AT = {"day": 0.1, "sunset": 0.8, "night": 0.84, "snow": 0.5, "dream": 0.14}


def stand(layer, dice, what, count, height, k, leaf, shadow):
    """Things in little groups with room between, not a row: smaller ones behind are drawn first."""
    open_land = what in ("cactus", "boat") or k < 0.7        # these keep well apart, and far things make a treeline, not a heap
    groups = [(i + float(dice.uniform(0.2, 0.8))) * W / max(2, count if open_land else count // 3) for i in range(max(2, count if open_land else count // 3))]
    spots = []
    for i in range(count):
        x = (groups[i % len(groups)] + float(dice.normal(0, 20 if open_land else 60 * k + 20))) % W
        spots.append((float(dice.uniform(0.72, 1.28)), x, float(dice.uniform(0, 12 * k))))
    for size, x, down in sorted(spots):
        y = float(height(x)) + 8 * k + down
        if shadow:
            layer.glow(x, y, 40 * k * size, 7 * k * size, (20, 30, 50), 70, 4)
        (getattr(t, what, None) or getattr(worlds, what))(layer, x, y, k * size, leaf, dice)


def hazed(layer, air, by):
    a = np.array(layer.image)
    a[..., :3] = (a[..., :3] * (1 - by) + np.array(air) * by).astype(np.uint8)
    layer.image.paste(Image.fromarray(a, "RGBA"))


def very_far(scene, dice, air, mood):
    """Mountains or islands at the back of everything, nearly the colour of the sky."""
    layer = Layer()
    base = mix(SCENES[scene][0], air, 0.55)
    if scene == "seaside":
        for x, wide, high in ((float(dice.uniform(0, W)), 190, 60), (float(dice.uniform(0, W)), 120, 40)):
            layer.oval(x, H * 0.625, wide, high, base + (255,))
        marks.birds(layer, float(dice.uniform(300, 1600)), H * 0.33, dice, (70, 80, 110, 255))
    else:
        high = {"mountains": 0.2, "desert": 0.07, "town": 0.05, "space": 0.13, "underwater": 0.16}.get(scene, 0.1)
        layer.land(ridge(dice, H * 0.6, H * high, (2, 4), sharp=scene == "mountains"), base, mix(base, air, 0.4), light=False)
        if scene == "underwater":
            worlds.shoal(layer, H * 0.36, 0.5, dice, 5)
        elif scene != "space":
            marks.birds(layer, float(dice.uniform(300, 1600)), H * 0.27, dice, (70, 80, 110, 255))
    if scene in ("meadow", "mountains") and mood in ("day", "sunset", "dream"):
        marks.balloon(layer, float(dice.uniform(420, 1500)), H * 0.3, 0.9, dice)
    return layer.done()


def foreground(scene, colour, leaf, dice):
    """Grass and leaves right in front of the eye: darker, and it passes fastest."""
    layer = Layer()
    dark = shade(colour, 0.62) if scene != "snow" else mix(colour, (126, 158, 214), 0.34)      # shaded snow is blue, not grey
    layer.land(ridge(dice, H * 0.985, H * 0.012, (3, 7)), dark, shade(dark, 0.8 if scene != "snow" else 0.92), light=False)
    if scene == "space":
        for _ in range(12):
            t.rock(layer, float(dice.uniform(0, W)), H * 1.0, float(dice.uniform(0.8, 1.9)), dark, dice)
        return layer.done()
    if scene == "underwater":
        for _ in range(9):
            worlds.seaweed(layer, float(dice.uniform(0, W)), H * 1.0, float(dice.uniform(1.0, 1.7)), shade(leaf, 0.62), dice)
    for _ in range(0 if scene == "snow" else 42):
        marks.tuft(layer, float(dice.uniform(0, W)), H * 0.99, float(dice.uniform(1.6, 3.2)), shade(leaf if scene not in ("desert", "seaside") else colour, 0.68), dice)
    return layer.done()


def build(scene, ground, air, seed, mood="day"):
    """[(name, how fast it scrolls, picture)] from far to near. ground: a colour that covers the land (snow) or None."""
    far, middle, near, leaf, *what, (mark, mark_on) = SCENES[scene]
    dice = np.random.default_rng(seed)
    if ground:
        middle, near, far = shade(ground, 0.93), ground, mix(far, ground, 0.6)
    water = scene == "seaside"
    heights = (
        ridge(dice, H * 0.63, H * (0.1 if scene == "mountains" else 0.045), (2, 5)),
        ridge(dice, H * 0.75, H * (0.0 if water else 0.055), (2, 5)),
        ridge(dice, H * 0.885, H * 0.035, (1, 4)),
    )
    deep = (lambda c: mix(c, (150, 178, 232), 0.34)) if scene == "snow" else (lambda c: shade(c, 0.75))
    where = float(dice.uniform(0.22, 0.7)) * W                 # the big thing, and room left round it
    trail, way = mix((222, 186, 132), air, 0.08) if not ground else shade(ground, 0.86), None
    out = [("veryfar", 0.08, very_far(scene, dice, air, mood))]
    for i, (name, speed, k, fade) in enumerate(SPEEDS):
        colour, layer = (far, middle, near)[i], Layer()
        height = (lambda x: H * 0.62 + 0 * x) if water and i == 0 else heights[i]
        if water and i == 0:
            layer.land(height, mix(middle, air, 0.6), middle)
            marks.waves(layer, middle, dice, H * 0.625, H * 0.76, SUN_AT[mood] * W)
        else:
            layer.land(height, colour, deep(colour), light=not (water and i == 1))
        if scene == "mountains" and i == 0:                  # snow on the peaks
            for x in np.arange(0, W, 6):
                top = float(height(x))
                if top < H * 0.6:
                    layer.poly([(x, top), (x + 7, float(height(x + 7))), (x + 7, H * 0.6 + 14 * np.sin(x / 13)), (x, H * 0.6 + 14 * np.sin(x / 13))], (240, 244, 252, 255))
        if i == 1 and scene in ("meadow", "forest", "mountains"):
            for _ in range(2):
                x = (where + float(dice.uniform(330, W - 500))) % W
                marks.fence(layer, x, 0, k, height, dice)
        if i == 1 and scene == "town":
            for n in range(5):
                x = (where + 150 + n * W / 5) % W
                layer.glow(x, float(height(x)) - 120, 34, 34, (255, 220, 140), 70 if mood == "night" else 20, 10)
                marks.lamppost(layer, x, float(height(x)) + 20, k, dice)
        if water and i == 1:
            marks.waves(layer, middle, dice, H * 0.76, H * 0.9, SUN_AT[mood] * W)
        if i == 2 and way:                                    # the way goes on through the nearest ground
            marks.path(layer, where, *way, trail, start=float(height(where)) + 5)
        if i == mark_on:
            foot = float(height(where)) + 14
            layer.glow(where, foot, 120 * k, 14 * k, (20, 30, 50), 80, 6)
            (getattr(marks, mark, None) or getattr(worlds, mark))(layer, where, foot if not water else H * 0.80, k * (1.5 if i == 0 else 1.1), leaf, dice)
        for kind, count in what[i] if not (water and i == 0) else ():
            clear = i == mark_on or (i == mark_on + 1 and kind in ("palm", "tree", "snowpine", "coral", "seaweed"))  # nothing tall in front of the big thing
            room = (lambda x: np.where(np.abs((x - where + W / 2) % W - W / 2) < {"igloo": 230, "wreck": 270}.get(mark, 150) * k, H + 600, height(x))) if clear else height
            if (scene == "desert" and i > 0) or (scene == "mountains" and i > 0):     # the water stays in sight
                inner = room
                room = lambda x, inner=inner: np.where(np.abs((x - where) % W - W / 2) < 230, H + 600, inner(x))
            if i == 2 and way:                                    # and nothing grows on it
                beside = room
                room = lambda x, beside=beside: np.where(np.abs((x - where) % W - W / 2) > W / 2 - 150, H + 600, beside(x))
            stand(layer, dice, kind, count, (lambda x: H * 0.79 + 0 * x) if water and i == 1 else room, k, leaf, shadow=i > 0 and kind != "boat")
        if not (water and i < 2):
            if i < 2:                                         # a second swell of land in front of the feet
                swell = ridge(dice, float(heights[i](where)) + H * 0.075, H * 0.022, (2, 6))
                layer.land(swell, shade(colour, 0.95), deep(colour))
            if i == 1 and scene in ("meadow", "town"):             # a way up to the big thing, over the swell
                way = (float(height(where)) + 18, H + 40)
                marks.path(layer, where, *way, trail)
            if i == 1 and scene == "mountains":
                x = (where + W * 0.5) % W
                marks.lake(layer, x, float(height(x)) + 52, mix((70, 150, 190), air, 0.2), dice)
            if i == 1 and scene == "desert":                        # an oasis
                x = (where + W * 0.5) % W
                y = float(height(x)) + 92
                layer.glow(x, y, 190, 30, (236, 214, 150), 255, 3)
                layer.oval(x, y, 150, 22, (86, 178, 196, 255))
                layer.oval(x - 30, y - 5, 60, 5, (190, 232, 236, 255))
                for dx, size in ((-160, 1.0), (140, 1.15), (190, 0.75)):
                    t.palm(layer, x + dx, y + 8, k * size, (70, 160, 86), dice)
            for _ in range(0 if scene in ("space", "snow") else (0, 120, 150)[i] if not ground else 12):
                x = float(dice.uniform(0, W))
                if i == 1 and scene == "mountains" and abs((x - where) % W - W / 2) < 300:      # not in the lake
                    continue
                marks.tuft(layer, x, float(height(x)) + float(dice.uniform(8, 90 if i == 2 else 45)), k * 0.6, mix(colour, leaf, 0.45) if scene != "desert" else shade(colour, 0.86), dice)
        if scene == "underwater" and i == 1:
            worlds.shoal(layer, H * 0.47, 0.95, dice, 4)
        if water and i == 2:
            for _ in range(160):
                x = float(dice.uniform(0, W))
                layer.oval(x, float(height(x)) + float(dice.uniform(10, 150)), 4, 3, shade(near, float(dice.choice((0.82, 1.1)))) + (255,))
        if fade and not (water and i == 0):
            hazed(layer, air, fade)
        out.append((name, speed, layer.done()))
    out.append(("grass", 1.5, foreground(scene, near, leaf, dice)))
    return out
