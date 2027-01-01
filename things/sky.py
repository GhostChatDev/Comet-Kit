# The atmosphere of a place: its moods, the sky behind (far hills, clouds, sun or moon, stars) and what floats in front (snow, fireflies, sparkles).
import random

import numpy as np
try:
    from PIL import Image, ImageDraw, ImageFilter
except ImportError:                      # the plain Blender app has no pillow: the moods are read, pictures are not drawn
    Image = None

MOODS = {
    "day":    {"sky": ("#7fc0f5", "#fdebd0"), "sun": (1.0, 0.97, 0.92), "power": 3.0, "high": 48, "air": (0.8, 0.86, 0.95), "fill": 0.6, "tint": (1.0, 1.0, 1.0)},
    "sunset": {"sky": ("#7468bc", "#ffb56b"), "sun": (1.0, 0.6, 0.32), "power": 3.4, "high": 70, "air": (0.9, 0.6, 0.72), "fill": 0.45, "tint": (1.06, 0.82, 0.74)},
    "night":  {"sky": ("#0d1535", "#3b4c83"), "sun": (0.55, 0.68, 1.0), "power": 1.1, "high": 45, "air": (0.35, 0.45, 0.85), "fill": 0.4, "tint": (0.42, 0.50, 0.80)},
    "snow":   {"sky": ("#9fbbe0", "#eef3fb"), "sun": (0.94, 0.96, 1.0), "power": 2.4, "high": 55, "air": (0.85, 0.9, 1.0), "fill": 0.75, "tint": (0.96, 1.0, 1.05), "ground": "#e9eff8"},
    "dream":  {"sky": ("#b3a1f2", "#ffd3ea"), "sun": (1.0, 0.86, 0.95), "power": 2.6, "high": 50, "air": (0.95, 0.75, 1.0), "fill": 0.75, "tint": (1.05, 0.93, 1.07)},
}


def rgb(c):
    return tuple(int(c[i:i + 2], 16) for i in (1, 3, 5))


def mix(a, b, t):
    return tuple(int(x + (y - x) * t) for x, y in zip(a, b))


def soft(size, paint, blur, around=(255, 255, 255)):
    """Something drawn on a clear sheet of its own, softened. `around`: the colour of the clear part, so that no dark rim shows."""
    sheet = Image.new("RGBA", size, tuple(around) + (0,))
    paint(ImageDraw.Draw(sheet))
    return sheet.filter(ImageFilter.GaussianBlur(blur)) if blur else sheet


def behind(size, mood, above, below, ground, seed=3, hills=True):
    """The sky of a mood with what stands far away."""
    w, h = size
    dice = random.Random(seed)
    above, below = rgb(above), rgb(below)
    top = (w, int(h * 0.62))                               # the colours meet the low sky here, with no line
    sky = Image.new("RGBA", size, below + (255,))
    sky.paste(Image.composite(Image.new("RGB", top, below), Image.new("RGB", top, above), Image.linear_gradient("L").resize(top)), (0, 0))

    def lights(d):
        if mood == "night":
            for _ in range(240):
                x, y, r = dice.uniform(0, w), dice.uniform(0, h * 0.4), dice.choice((0.8, 1, 1, 1.6, 2.4))
                d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 250, 225, dice.randint(120, 255)))

    sky.alpha_composite(soft(size, lights, 0))
    orb = {"night": ((255, 246, 214), 0.84, 0.12, 38), "sunset": ((255, 214, 140), 0.8, 0.23, 52), "day": ((255, 245, 200), 0.1, 0.1, 40), "dream": ((255, 240, 250), 0.14, 0.13, 46)}.get(mood)
    if orb:
        colour, x, y, r = orb
        for grow, alpha, blur in ((2.6, 70, 40), (1.0, 255, 1)):
            sky.alpha_composite(soft(size, lambda d: d.ellipse((w * x - r * grow, h * y - r * grow, w * x + r * grow, h * y + r * grow), fill=colour + (alpha,)), blur, colour))

    def clouds(part):
        white = mix((255, 255, 255), below, 0.12 if mood != "night" else 0.88)
        colour = (white if part else mix(white, above, 0.3)) + (235 if mood != "night" else 130,)

        def paint(d):
            place = random.Random(seed + 40)
            for _ in range(6):
                x, y, k = place.uniform(0, w), place.uniform(h * 0.05, h * 0.27), place.uniform(0.55, 1.5)
                if orb and abs(x - w * orb[1]) < 260:            # the sun and the moon stay clear
                    x = (x + 520) % w
                for turn in (-w, 0, w):                          # a cloud over one edge comes in at the other
                    for dx, dy, r in ((-70, 10, 28), (-34, -4, 42), (8, -18, 50), (50, -2, 38), (84, 12, 24), (0, 12, 40)):
                        cx, cy, rr = x + turn + dx * k, y + dy * k - (6 * k if part else 0), r * k * (0.92 if part else 1.0)
                        d.ellipse((cx - rr, cy - rr * 0.66, cx + rr, cy + rr * 0.66), fill=colour)
                    d.rounded_rectangle((x + turn - 92 * k, y + 8 * k, x + turn + 104 * k, y + (30 if not part else 24) * k), 12 * k, fill=colour)

        return soft(size, paint, 1.5, colour[:3])

    sky.alpha_composite(clouds(False))                             # the shaded underside, then the lit top
    sky.alpha_composite(clouds(True))
    for far, top, wave in ((0.72, 0.30, 190), (0.45, 0.37, 130)) if hills else ():          # two rows of hills, the farther one paler
        phase = dice.uniform(0, 9)
        x = np.arange(0, w + 16, 16)
        y = h * top + np.sin(x / wave + phase) * h * 0.035 + np.sin(x / (wave * 0.37) + phase * 2) * h * 0.015
        shade = mix(rgb(ground), below, far)
        sky.alpha_composite(soft(size, lambda d: d.polygon([(int(a), int(b)) for a, b in zip(x, y)] + [(w, h), (0, h)], fill=shade + (255,)), 2, shade))
    return sky


def before(picture, mood, seed=8):
    """What floats between the eye and the place."""
    w, h = picture.size
    dice = random.Random(seed)
    kinds = {"snow": ((255, 255, 255), 260, (1.5, 4.5)), "night": ((255, 232, 120), 38, (1.5, 3)), "dream": ((255, 255, 255), 70, (1.5, 5)), "sunset": ((255, 226, 170), 30, (1, 2.5))}
    if mood not in kinds:
        return picture
    colour, many, (small, big) = kinds[mood]
    spots = [(dice.uniform(0, w), dice.uniform(h * (0.45 if mood == "night" else 0), h), dice.uniform(small, big)) for _ in range(many)]
    if mood != "snow":
        picture.alpha_composite(soft(picture.size, lambda d: [d.ellipse((x - r * 3, y - r * 3, x + r * 3, y + r * 3), fill=colour + (80,)) for x, y, r in spots], 6))
    picture.alpha_composite(soft(picture.size, lambda d: [d.ellipse((x - r, y - r, x + r, y + r), fill=colour + (230,)) for x, y, r in spots], 0.6))
    return picture


def tinted(front, mood):
    """For the looks that carry their own light: the mood goes over their colours; lit windows stay lit."""
    a = np.asarray(front).astype(np.float32)
    out = np.clip(a[..., :3] * np.array(MOODS[mood]["tint"], np.float32), 0, 255)
    if mood in ("night", "sunset"):
        window = (a[..., 0] > 232) & (a[..., 1] > 180) & (a[..., 2] < 150)
        out[window] = a[..., :3][window]
    return Image.fromarray(np.dstack([out, a[..., 3]]).astype(np.uint8), "RGBA")


def dots(picture):
    """The whole scene as pixel art."""
    small = picture.convert("RGB").resize((320, 180), Image.BOX)
    return small.quantize(56, method=Image.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB").resize((1280, 720), Image.NEAREST)
