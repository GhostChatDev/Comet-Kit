"""The light strip: a second small picture that says which way each voxel is open.

It lies beside the colour strip as <name>_strip_light.png and has the same slices, plus one
last slice with the footprint for the ground shadow. A viewer turns the open sides with the
object and lights them from the upper left of the screen, so the light stays put.

Each pixel, always with full alpha so that no viewer loses its colours:
  red, green  the way the side is open, x and y, 128 is none. Half length means open on
              two opposite sides (a plank): the viewer takes the one that faces it.
  blue        255 open to the sky, 128 a plain side, below 128 in the shade of an overhang,
              0 a voxel that glows at night
"""

from __future__ import annotations

import numpy as np

SMOOTH = 2  # how many voxels along a wall are averaged, so round things shade evenly
WIDE_TOP = 1.3  # a top is fully lit when this much of the nine voxels around it is top too
MAX_GLOW_HEIGHT = 24  # a light higher up than this does not reach the ground
OVERHANG = 4  # how far below an eave its shade reaches


def _shift(a: np.ndarray, dy: int, dx: int) -> np.ndarray:
    """`a` moved in y and x, empty where nothing came from."""
    out = np.zeros_like(a)
    l, w = a.shape[1:3]
    if abs(dy) >= l or abs(dx) >= w:
        return out
    out[:, max(dy, 0) : l + min(dy, 0), max(dx, 0) : w + min(dx, 0)] = \
        a[:, max(-dy, 0) : l + min(-dy, 0), max(-dx, 0) : w + min(-dx, 0)]
    return out


def open_sides(occ: np.ndarray) -> np.ndarray:
    """(h, l, w, 2): which way each voxel is open, length 1, 0.5 for two opposite sides, or 0."""
    east, west = occ & ~_shift(occ, 0, -1), occ & ~_shift(occ, 0, 1)
    south, north = occ & ~_shift(occ, -1, 0), occ & ~_shift(occ, 1, 0)
    side = np.stack([east.astype(float) - west, south.astype(float) - north], axis=-1)
    total = np.zeros_like(side)
    for dy in range(-SMOOTH, SMOOTH + 1):
        for dx in range(-SMOOTH, SMOOTH + 1):
            near = 1.0 / (1 + dy * dy + dx * dx)
            moved = _shift(side, dy, dx)
            # Only sides that look the same way count: the far side of a thin wall does not.
            total += near * moved * ((moved * side).sum(axis=-1) > 0)[..., None]
    length = np.linalg.norm(total, axis=-1, keepdims=True)
    out = np.divide(total, length, out=np.zeros_like(total), where=length > 0)
    both_x, both_y = east & west & ~(north | south), north & south & ~(east | west)
    out[both_x], out[both_y] = (0.5, 0.0), (0.0, 0.5)
    return out


def _sky(occ: np.ndarray) -> np.ndarray:
    """1 for a top open to the sky, 0 for a side, down to -1 right under an overhang.

    A narrow step of a slope counts for less than a flat top, so a steep wall does not
    glitter and a roof is lit by how steep it is.
    """
    above = np.zeros_like(occ)
    above[:-1] = occ[1:]
    tops = (occ & ~above).astype(float)
    flat = sum(_shift(tops, dy, dx) for dy in (-1, 0, 1) for dx in (-1, 0, 1)) / 9
    value = tops * np.minimum(flat * WIDE_TOP, 1)
    for reach in range(OVERHANG, 0, -1):
        higher = np.zeros_like(occ)
        higher[:-reach] = occ[reach:]
        eave = np.zeros_like(occ)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            eave |= _shift(higher, dy, dx) & ~_shift(occ, dy, dx)
        value[occ & eave & above] = -(OVERHANG + 1 - reach) / OVERHANG
    return value


def glow_spots(rgb: np.ndarray, glowing: np.ndarray) -> list[dict]:
    """Where light falls on the ground at night: at most one spot per side of the object.

    x and y are measured in voxels from the middle, r is how far the light reaches.
    """
    sides = open_sides(rgb != 0)
    spots = []
    for axis, sign in ((0, 1), (0, -1), (1, 1), (1, -1)):
        z, y, x = np.nonzero(glowing & (sides[..., axis] * sign > 0.4))
        if len(z) == 0 or z.min() > MAX_GLOW_HEIGHT:
            continue
        spread = np.ptp(x if axis else y) / 2
        place = [x.mean() + 0.5 - rgb.shape[2] / 2, y.mean() + 0.5 - rgb.shape[1] / 2]
        place[axis] += 5 * sign
        shown = rgb[z, y, x]
        colour = [int(((shown >> shift) & 255).mean()) for shift in (16, 8, 0)]
        spots.append({"x": round(float(place[0]), 1) + 0.0, "y": round(float(place[1]), 1) + 0.0,  # never -0.0
                      "r": round(9 + float(spread), 1), "colour": colour})
    return spots


def light_strip(frames: list[np.ndarray], standing: list[np.ndarray] | None = None,
                glowing: list[np.ndarray] | None = None) -> np.ndarray:
    """The light picture (frames * length, (height + 1) * width, 4) of solid voxels per frame.

    `standing` holds the voxels that throw the ground shadow, when that is not all of them,
    `glowing` those that keep their colour at night.
    """
    rows = []
    dark = [np.zeros_like(occ) for occ in frames]
    for occ, still, glow in zip(frames, standing or frames, glowing or dark):
        occ = np.asarray(occ, dtype=bool)
        h, l, w = occ.shape
        row = np.zeros((l, (h + 1) * w, 4), dtype=np.uint8)
        row[..., 3] = 255
        sides, sky = open_sides(occ), _sky(occ)
        pixels = np.concatenate([128 + 127 * sides, (128 + 127 * sky)[..., None]], axis=-1)
        pixels[~occ] = 0
        pixels[glow & occ, 2] = 0
        row[:, : h * w, :3] = np.rint(np.where(glow[..., None] | ~occ[..., None], pixels, np.maximum(pixels, 1))).astype(np.uint8).transpose(1, 0, 2, 3).reshape(l, h * w, 3)
        row[:, h * w :, :3] = np.where(np.asarray(still).any(axis=0), 255, 0)[..., None]
        rows.append(row)
    return np.concatenate(rows)
