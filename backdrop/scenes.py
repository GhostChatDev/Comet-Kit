# The scenes: for each, a far, a middle and a near layer. Farther things are paler (the air is in between).
import numpy as np
from PIL import Image

import things2d as t
from draw import H, W, Layer, land, mix, ridge, shade

SCENES = {
    #            far land          middle land      near land        leaves          what stands: far, middle, near
    "meadow":   ((150, 190, 160), (132, 190, 100), (106, 170, 78),  (76, 150, 74),  (("tree", 10),), (("house", 3), ("tree", 8)), (("flowers", 26), ("bush", 9), ("rock", 4))),
    "forest":   ((104, 156, 148), (78, 140, 104),  (62, 118, 74),   (48, 118, 80),  (("pine", 46),), (("pine", 24), ("tree", 6)), (("pine", 5), ("bush", 10), ("flowers", 10))),
    "mountains": ((130, 148, 190), (112, 160, 132), (100, 156, 96), (52, 120, 90),  (), (("pine", 22), ("house", 2)), (("rock", 9), ("pine", 5), ("flowers", 14))),
    "desert":   ((214, 150, 120), (232, 182, 116), (240, 196, 124), (86, 156, 96),  (), (("cactus", 7), ("rock", 5)), (("cactus", 4), ("rock", 8))),
    "seaside":  ((70, 150, 190),  (86, 178, 204),  (240, 214, 152), (70, 160, 86),  (), (("boat", 4),), (("palm", 6), ("rock", 5), ("bush", 5))),
    "town":     ((128, 140, 190), (150, 150, 170), (122, 176, 100), (86, 156, 84),  (("tower", 22),), (("tower", 8), ("house", 5), ("tree", 5)), (("bush", 12), ("flowers", 18), ("tree", 3))),
}


def stand(layer, dice, what, count, height, k, leaf):
    """So many of one drawing along a ridge, evenly with some chance, never in a clump."""
    for i in range(count):
        x = (i + dice.uniform(0.1, 0.9)) * W / count
        getattr(t, what)(layer, float(x), float(height(x)) + 6, k * float(dice.uniform(0.8, 1.2)), leaf, dice)


def hazed(layer, air, by):
    """The air between: a far layer takes some of the sky's colour."""
    a = np.array(layer.image)
    a[..., :3] = (a[..., :3] * (1 - by) + np.array(air) * by).astype(np.uint8)
    layer.image.paste(Image.fromarray(a, "RGBA"))


def build(scene, ground, air, seed):
    """[(name, how fast it scrolls, picture)] from far to near. ground: a colour that covers the land (snow) or None."""
    far, middle, near, leaf, *what = SCENES[scene]
    dice = np.random.default_rng(seed)
    if ground:
        middle, near = shade(ground, 0.95), ground
        far = mix(far, ground, 0.6)
    water = scene == "seaside"
    heights = (
        ridge(dice, H * 0.60, H * (0.16 if scene == "mountains" else 0.06), (2, 5), sharp=scene == "mountains"),
        ridge(dice, H * 0.72, H * (0.012 if water else 0.07), (2, 5)),
        ridge(dice, H * 0.87, H * 0.035, (1, 4)),
    )
    out = []
    for i, (name, speed, colour, k, fade) in enumerate((("far", 0.2, far, 0.55, 0.34), ("middle", 0.5, middle, 0.95, 0.12), ("near", 1.0, near, 1.45, 0.0))):
        layer = Layer()
        heights_here = (lambda x: H * 0.62 + 0 * x) if water and i == 0 else heights[i]
        land(layer, heights_here, colour + (255,))
        if scene == "mountains" and i == 0:                  # snow on the peaks
            for x in np.arange(0, W, 6):
                top = float(heights_here(x))
                if top < H * 0.53:
                    layer.poly([(x, top), (x + 7, float(heights_here(x + 7))), (x + 7, H * 0.53), (x, H * 0.53)], (240, 244, 252, 255))
        if water and i == 1:                                  # lines of light on the sea
            for _ in range(70):
                x, y = dice.uniform(0, W), dice.uniform(H * 0.74, H * 0.86)
                layer.box(float(x), float(y), float(dice.uniform(24, 90)), 4, mix(colour, (255, 255, 255), 0.5) + (255,), 2)
        for kind, count in what[i]:
            stand(layer, dice, kind, count, heights_here, k, leaf)
        if i < 2:                                             # a second swell of land in front of the feet
            land(layer, ridge(dice, float(heights_here(0)) + H * 0.07, H * 0.02, (2, 6)), shade(colour, 0.93) + (255,))
        if fade:
            hazed(layer, air, fade)
        out.append((name, speed, layer.done()))
    return out
