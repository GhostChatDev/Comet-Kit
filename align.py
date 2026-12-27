"""Keep the body still between animation frames, and find how big a sheet was drawn.

Each frame's sheet is cut to its own outline, so an arm that sticks out in one
frame makes that frame wider. Centring every frame would then push the body
sideways. `frame_offsets` slides each frame until it covers frame 0 best.
"""

from __future__ import annotations

from math import gcd

import numpy as np

# Fewer art pixels than this and the drawing is a plain block: nothing to read a grid from.
MIN_ART_PIXELS = 8


def _changes(view: np.ndarray, axis: int) -> list[int]:
    """Positions along an axis where the picture changes, and its length."""
    other = 1 - axis
    steps = np.flatnonzero((np.diff(view, axis=axis) != 0).any(axis=other)) + 1
    return [int(s) for s in steps] + [view.shape[axis]]


def art_pixel_size(views: dict[str, np.ndarray]) -> int:
    """How many sheet pixels make one drawn pixel: 8 for art enlarged 8x, else 1.

    Every edge in every view must lie on the same grid, so a view that is off by
    less than a whole drawn pixel makes this 1 and stays judged in sheet pixels.
    """
    size = 0
    for view in views.values():
        for step in _changes(view, 0) + _changes(view, 1):
            size = gcd(size, step)
            if size == 1:
                return 1
    if not size or max(v.shape[0] for v in views.values()) // size < MIN_ART_PIXELS:
        return 1
    return size


def _best_shift(base: np.ndarray, other: np.ndarray) -> tuple[int, int]:
    """(y, x) to move `other` (h, l, w) by so that it covers the most of `base`."""
    h = min(base.shape[0], other.shape[0])
    l = base.shape[1] + other.shape[1]
    w = base.shape[2] + other.shape[2]
    fa = np.fft.rfft2(base[:h].astype(float), (l, w))
    fb = np.fft.rfft2(other[:h].astype(float), (l, w))
    cover = np.rint(np.fft.irfft2((fa * fb.conj()).sum(axis=0), (l, w)))
    ys, xs = np.nonzero(cover == cover.max())
    ys = np.where(ys >= base.shape[1], ys - l, ys)
    xs = np.where(xs >= base.shape[2], xs - w, xs)
    # Several places fit equally well: take the one nearest to centred.
    mid_y = (base.shape[1] - other.shape[1]) / 2
    mid_x = (base.shape[2] - other.shape[2]) / 2
    best = np.lexsort((xs, ys, np.abs(ys - mid_y) + np.abs(xs - mid_x)))[0]
    return int(ys[best]), int(xs[best])


def frame_offsets(occs: list[np.ndarray]) -> tuple[list[tuple[int, int]], int, int]:
    """Where each frame goes on one shared ground: [(y, x), ...], length, width."""
    shifts = [(0, 0)] + [_best_shift(occs[0], occ) for occ in occs[1:]]
    y0 = min(y for y, _ in shifts)
    x0 = min(x for _, x in shifts)
    length = max(y + occ.shape[1] for (y, _), occ in zip(shifts, occs)) - y0
    width = max(x + occ.shape[2] for (_, x), occ in zip(shifts, occs)) - x0
    return [(y - y0, x - x0) for y, x in shifts], length, width
