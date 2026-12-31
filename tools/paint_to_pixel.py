"""Painted pictures of a figure -> pixel art that does not flicker: docs/our-look.md, formula 2.

    python3 tools/paint_to_pixel.py OUT_FOLDER 96 24 walk/f*.png

Every picture is a pose of the same size on a clear background. One scale and one set of colours serve
them all. 48 dots tall and 12 colours look old school, 96 and 24 show more. The steps are the owner's.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

# sRGB <-> OKLab: distances there are close to how different two colours look.
TO_CONES = np.array([[.4122214708, .5363325363, .0514459929], [.2119034982, .6806995451, .1073969566], [.0883024619, .2817188376, .6299787005]])
TO_LAB = np.array([[.2104542553, .7936177850, -.0040720468], [1.9779984951, -2.4285922050, .4505937099], [.0259040371, .7827717662, -.8086757660]])
WEIGH = np.array([1.0, 1.9, 1.9])  # colour counts more than light
RARE = .22                         # how much more a small thing counts, or eyes disappear
INK = np.array([.24, 0, 0]), np.array([0, .55, .55])  # the outline: dark, in the figure's own colour


def lab(c):
    c = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
    return np.cbrt(c @ TO_CONES.T) @ TO_LAB.T


def back(values):
    c = np.clip(((values @ np.linalg.inv(TO_LAB).T) ** 3) @ np.linalg.inv(TO_CONES).T, 0, 1)
    return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)


def palette(dots, count, seed=3):
    """`count` colours that stand for all dots: far ones first, then each in the middle of its own."""
    r = np.random.default_rng(seed)
    found = [dots[r.integers(len(dots))]]
    for _ in range(count - 1):
        d = np.min([((dots - p) ** 2).sum(1) for p in found], 0)
        if d.sum() <= 0:
            break  # fewer colours than asked for
        found.append(dots[r.choice(len(dots), p=d / d.sum())])
    found = np.array(found)
    for _ in range(25):
        near = ((dots[:, None] - found[None]) ** 2).sum(2).argmin(1)
        for i in range(len(found)):
            if (near == i).any():
                found[i] = dots[near == i].mean(0)
    return found


def neighbours(grid, empty):
    """The dots above, below, left and right of every dot."""
    g = np.pad(grid, 1, constant_values=empty)
    return np.stack([g[:-2, 1:-1], g[2:, 1:-1], g[1:-1, :-2], g[1:-1, 2:]])


def to_pixels(pictures, tall, count):
    """pictures: RGBA arrays 0..1 of one size -> RGBA arrays, `tall` dots high in the first one."""
    rows = np.where(pictures[0][..., 3].max(1) > .5)[0]
    if not len(rows):
        raise ValueError("the first picture is empty")
    step = (rows[-1] - rows[0] + 1) / tall
    if step < 1:
        raise ValueError(f"the figure is {len(rows)} dots tall: paint it bigger than {tall}")
    colours = palette(np.concatenate([lab(p[..., :3][p[..., 3] > .9])[::37] for p in pictures]) * WEIGH, count)
    return [one(p, step, colours) for p in pictures]


def without_lonely(grid, count):
    """Gives a dot that has no brother beside it to those around it, until there is none."""
    for turn in range(12):
        left = 0
        for i in range(count):
            for y, x in np.argwhere((grid == i) & ~(neighbours(grid, -2) == i).any(0)):
                near = grid[max(y - 1, 0):y + 2, max(x - 1, 0):x + 2].ravel()
                near = near[(near >= 0) & (near != i)]
                beside = np.array([v for v in neighbours(grid, -1)[:, y, x] if v >= 0])
                # First as the owner does; what is left after that takes a colour from right beside it.
                if turn == 0 and len(near) > 4:
                    grid[y, x], left = np.bincount(near).argmax(), left + 1
                elif turn and len(beside) > 1 and i not in beside:
                    grid[y, x], left = np.bincount(beside).argmax(), left + 1
        if turn and not left:
            return


def one(p, step, colours):
    high, wide, count = int(p.shape[0] / step), int(p.shape[1] / step), len(colours)
    seen, own = lab(p[..., :3]) * WEIGH, np.zeros(p.shape[:2], int)
    for y in range(0, p.shape[0], 100):
        own[y:y + 100] = ((seen[y:y + 100, :, None] - colours) ** 2).sum(3).argmin(2)
    rare = 1 / np.maximum(np.bincount(own[p[..., 3] > .9], minlength=count), 1) ** RARE
    grid = np.full((high, wide), -1)
    for y in range(high):  # the colour that covers most of a spot takes it: nothing is mixed
        for x in range(wide):
            spot = np.s_[int(y * step):int((y + 1) * step), int(x * step):int((x + 1) * step)]
            there = p[..., 3][spot] > .5
            if there.mean() > .45:
                grid[y, x] = (np.bincount(own[spot][there], minlength=count) * rare).argmax()
    without_lonely(grid, count)
    out, on = np.zeros((high, wide, 4)), grid >= 0
    out[on] = np.c_[back(colours / WEIGH)[grid[on]], np.ones(on.sum())]
    beside = neighbours(grid, -1)
    edge = ~on & (beside >= 0).any(0)
    first = np.take_along_axis(beside, (beside >= 0).argmax(0)[None], 0)[0]
    out[edge] = np.c_[back((colours / WEIGH)[first[edge]] * INK[1] + INK[0]), np.ones(edge.sum())]
    return out


def main(folder, tall, count, *files):
    pictures = [np.asarray(Image.open(f).convert("RGBA")).astype(float) / 255 for f in files]
    if len({p.shape for p in pictures}) != 1:
        raise ValueError("give one or more pictures, all of one size")
    Path(folder).mkdir(parents=True, exist_ok=True)
    for i, dots in enumerate(to_pixels(pictures, int(tall), int(count))):
        Image.fromarray((dots * 255).round().astype(np.uint8)).save(Path(folder) / f"p{i:02d}.png")
    print(f"{len(pictures)} pictures, {dots.shape[1]} x {dots.shape[0]} dots each, in {folder}. Make them bigger only in whole steps.")


if __name__ == "__main__":
    if len(sys.argv) < 5:
        sys.exit(__doc__)
    try:
        main(*sys.argv[1:])
    except (ValueError, OSError) as err:
        sys.exit(str(err))
