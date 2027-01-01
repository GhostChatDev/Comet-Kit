"""Surface detail for the sweater and the shoes, which the free files do not have: a colour picture
and a surface-detail picture each. The knit, the ribs and the leather's grain are formulas at their
real size, the folds and creases are drawn by hand (the lists below), and seams and stitches are
raised from the free colour picture. Run after tools/newbody_make.mjs, which takes that picture out:
  python3 tools/newbody_surface.py"""
import glob

import numpy as np
from PIL import Image

RAW, OUT, SIZE, FINE = "/tmp/mh/pictures/", "site/assets/people/body-", 1024, 2048
TAU = 2 * np.pi
u, v = np.meshgrid((np.arange(FINE) + 0.5) / FINE, (np.arange(FINE) + 0.5) / FINE)
rng = np.random.default_rng(4)

# Sweater, in its picture (0 to 1). Ribbed bands: left, top, right, bottom.
RIBS = [(0.0, 0.372, 0.335, 0.44), (0.395, 0.372, 0.73, 0.44), (0.775, 0.352, 0.945, 0.43), (0.765, 0.905, 0.95, 0.985)]
HOOD = (0.0, 0.445, 0.72, 0.72)
# Folds as they are drawn: from, to, how far the middle hangs (all in the picture), mm high, mm wide.
SLEEVE = [((0.02, 0.145), (0.20, 0.168), 0.010, 3.1, 15), ((0.05, 0.178), (0.23, 0.160), 0.012, 3.7, 16), ((0.01, 0.205), (0.17, 0.190), -0.008, 2.5, 14),
          ((0.06, 0.262), (0.20, 0.270), 0.006, 3.1, 12), ((0.03, 0.246), (0.15, 0.252), -0.005, 2.5, 11), ((0.02, 0.06), (0.12, 0.10), 0.010, 2.5, 16)]
TORSO = [((-0.125, 0.135), (-0.055, 0.195), 0.012, 3.1, 18), ((-0.130, 0.165), (-0.075, 0.225), 0.010, 2.5, 15), ((-0.115, 0.345), (-0.035, 0.352), 0.008, 3.7, 14),
         ((-0.060, 0.333), (0.030, 0.340), 0.007, 3.1, 14), ((-0.120, 0.318), (-0.060, 0.300), 0.008, 2.5, 15), ((-0.125, 0.270), (-0.050, 0.290), 0.010, 2.5, 18)]
# Shoes: creases where the foot bends, from the sole over the tongue's seam and down the other side.
CREASE = [((0.146, 0.690), (0.298, 0.672), 0.010, 1.5, 2.4), ((0.318, 0.708), (0.345, 0.846), -0.010, 1.5, 2.4), ((0.150, 0.640), (0.312, 0.632), 0.009, 1.8, 2.8),
          ((0.368, 0.690), (0.398, 0.842), -0.009, 1.8, 2.8), ((0.172, 0.585), (0.262, 0.600), 0.006, 1.1, 2.2), ((0.420, 0.745), (0.446, 0.838), -0.006, 1.1, 2.2)]


def soft(cells, seed):
    """Smooth noise, 0 to 1."""
    grid = np.random.default_rng(seed).random((cells + 1, cells + 1)).astype(np.float32)
    return np.asarray(Image.fromarray(grid).resize((FINE, FINE), Image.BICUBIC))


def blur(a, px):
    """Evened out over px points of the fine picture."""
    low, high = a.min(), a.max()
    small = Image.fromarray(((a - low) / (high - low + 1e-12)).astype(np.float32)).resize((SIZE, SIZE), Image.BOX)
    k = np.exp(-0.5 * (np.arange(-3 * px // 2, 3 * px // 2 + 1) / (px / 2)) ** 2)
    b = np.pad(np.asarray(small), len(k) // 2, "edge")
    for axis in (0, 1):
        b = np.apply_along_axis(lambda row: np.convolve(row, k / k.sum(), "valid"), axis, b)
    return np.asarray(Image.fromarray(b.astype(np.float32)).resize((FINE, FINE), Image.BICUBIC)) * (high - low) + low


def folds(drawn, metres, at=(0, 0), mirror=False):
    """Drawn folds as a height in metres: steep on the upper side, soft on the lower, running out at the ends."""
    out = np.zeros((FINE, FINE))
    for (x0, y0), (x1, y1), sag, high, wide in drawn:
        for sign in (1, -1) if mirror else (1,):
            a, b = np.array([at[0] + sign * x0, at[1] + y0]), np.array([at[0] + sign * x1, at[1] + y1])
            d = b - a
            long = np.hypot(*d)
            s = ((u - a[0]) * d[0] + (v - a[1]) * d[1]) / long**2
            off = ((u - a[0]) * -d[1] + (v - a[1]) * d[0]) / long * (1 if d[0] > 0 else -1) - sag * 4 * s * (1 - s)
            w = wide / 1000 / metres * (0.75 + 0.5 * np.clip(s, 0, 1))
            out += high / 1000 * np.exp(-np.where(off < 0, (off / w / 0.7) ** 2, (off / w / 1.3) ** 2)) * np.clip(np.sin(np.pi * np.clip(s, 0, 1)), 0, 1) ** 0.7
    return out


def clean(grey):
    """Without lone light specks on the dark: a seam goes on in some direction, a speck does not."""
    around = blur(grey, 20)
    light = (grey > around + 0.07) & (around < 0.55)
    ways = [(0, 1), (1, 0), (1, 1), (1, -1), (1, 2), (2, 1), (1, -2), (2, -1)]
    run = np.max([np.mean([np.roll(light, (k * a, k * b), (0, 1)) for k in range(-16, 17, 2)], 0) for a, b in ways], 0)
    speck = np.clip(blur((light & (run < 0.6)).astype(float), 5) * 4, 0, 1)
    return grey * (1 - speck) + np.minimum(grey, around) * speck


def raised(name, px):
    """Seams and stitches of the free picture: what is lighter or darker than its surroundings, -1 to 1."""
    grey = clean(np.asarray(Image.open(glob.glob(f"{RAW}{name}.*")[0]).convert("L").resize((FINE, FINE), Image.BICUBIC)) / 255.0)
    found = (blur(grey, 2) - blur(grey, px)) * 4
    return grey, np.clip(np.sign(found) * np.maximum(np.abs(found) - 0.13, 0), -1, 1)  # specks are left out


def box(a, edge=0.004):
    """1 inside a box, soft at its edge."""
    f = lambda d: np.clip(d / edge, 0, 1)
    return f(u - a[0]) * f(v - a[1]) * f(a[2] - u) * f(a[3] - v)


def save(name, height, metres, shade, tint):
    """`height` in metres; `metres` one whole picture is wide; the slope is held below 1.3."""
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * 0.5 * FINE / metres
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * 0.5 * FINE / metres
    steep = np.maximum(1, np.hypot(dx, dy) / 1.3)
    n = np.stack([-dx / steep, dy / steep, np.ones_like(dx)], -1)  # green counts as in the other body pictures
    n = n.reshape(SIZE, 2, SIZE, 2, 3).mean((1, 3))
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    Image.fromarray(((n * 0.5 + 0.5) * 255).round().astype("uint8")).save(f"{OUT}{name}-normal.jpg", quality=84)
    c = np.clip(shade, 0, 1)[..., None] * tint
    Image.fromarray(c.reshape(SIZE, 2, SIZE, 2, 3).mean((1, 3)).round().astype("uint8")).save(f"{OUT}{name}.jpg", quality=82)


def sweater():
    metres, wide, tall = 1.7, 0.0115, 0.0085  # a hand-knitted stitch
    hood = box(HOOD, 1e-6) > 0
    x, y = np.where(hood, 1.13, 1.75) * u / wide, np.where(hood, 1.77, 1.62) * v / tall
    x, y = x + 0.25 * (soft(40, 1) - 0.5), y + 0.35 * (soft(40, 2) - 0.5)  # no hand knits like a machine
    leg = np.abs(np.sin(TAU * x)) ** 0.8
    knit = leg * (0.45 + 0.55 * (0.5 + 0.5 * np.cos(TAU * (y - 1.1 * np.abs(x % 1 - 0.5)))))
    band = np.max([box(b) for b in RIBS], 0)
    rib = (0.5 + 0.5 * np.cos(TAU * u * metres / 0.013)) ** 0.7
    grey, seam = raised("hoodie", 14)
    drawn = folds(TORSO, metres, (0.56, 0), True) + folds(TORSO, metres, (0.17, 0), True) + folds(SLEEVE, metres, (0.725, 0.03)) + folds(SLEEVE, metres, (0.745, 0.585))
    drawn = blur(drawn, 6) * (1 - band)
    edge = band * (1 - band) * 4  # the ribs pull the cloth in
    high = drawn + 0.0011 * knit * (1 - band) + band * (0.0022 * rib + 0.0004 * knit) - 0.0015 * edge - 0.0012 * np.clip(-seam, 0, 1) + 0.002 * soft(9, 3)
    deep = np.clip((blur(drawn, 60) - drawn) / 0.003, -1, 1)
    shade = 0.70 * (0.80 + 0.26 * knit * (1 - band) + band * (0.05 + 0.24 * rib)) * (1 - 0.10 * np.clip(deep, -0.35, 1)) * (0.94 + 0.12 * soft(14, 5)) * (1 + 0.5 * np.clip(seam, -0.5, 0)) * (1 - 0.15 * edge)
    save("hoodie", high, metres, shade, np.array([255, 252, 246]))


def shoes():
    metres = 0.44
    grey, seam = raised("boots", 18)
    leather = np.clip((0.5 - blur(grey, 24)) / 0.1, 0, 1)  # the dark upper; the light rest is sole and stitching
    cells = 300  # grain: little cushions about 1.5 mm wide, each round its own point
    px, py = rng.random((2, cells, cells))
    gx, gy = (u * cells).astype(int), (v * cells).astype(int)
    near = np.full((2, FINE, FINE), 9.0)
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            cx, cy = (gx + i) % cells, (gy + j) % cells
            d = np.hypot(u * cells - gx - i - px[cy, cx], v * cells - gy - j - py[cy, cx])
            near = np.sort(np.concatenate([near, d[None]]), 0)[:2]
    grain = np.clip((near[1] - near[0]) * 2.2, 0, 1)
    worn = soft(24, 8)
    drawn = folds(CREASE, metres) * leather
    wrinkle = np.abs(soft(70, 9) - 0.5) * 2
    high = -drawn * 0.6 + leather * (0.00016 * grain * (0.5 + worn) + 0.0003 * wrinkle) + 0.0008 * seam + (1 - leather) * 0.0002 * soft(200, 11)
    deep = np.clip(drawn / 0.0012, 0, 1)
    shade = grey * (1 + leather * (0.22 * (grain - 0.7) + 0.30 * (worn - 0.5) - 0.30 * deep))
    save("boots", high, metres, shade, np.array([255, 255, 255]))


if __name__ == "__main__":
    sweater()
    shoes()
