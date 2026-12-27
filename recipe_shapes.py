"""Turn the parts of a recipe into voxels. No carving: what is written is what comes out.

Arrays are (height, length, width) like everywhere in the kit; recipes say [x, y, z]
with x the width, y the length (the front is at the high y end) and z the height.
A voxel belongs to a shape when its centre is inside it.
"""

from __future__ import annotations

from itertools import product

import numpy as np

from recipe_rules import colour_value

AXES = {"x": 0, "y": 1, "z": 2}
EDGE = 1e-6


def _spin(points: np.ndarray, axis: str, pivot, degrees: float) -> np.ndarray:
    """Turn (n, 3) points about an axis through pivot."""
    if degrees % 360 == 0:
        return points
    a, b = [i for i in range(3) if i != AXES[axis]]
    turn = np.deg2rad(degrees)
    out = points.copy()
    da, db = points[:, a] - pivot[a], points[:, b] - pivot[b]
    out[:, a] = pivot[a] + da * np.cos(turn) - db * np.sin(turn)
    out[:, b] = pivot[b] + da * np.sin(turn) + db * np.cos(turn)
    return out


def inside(part: dict, local: np.ndarray) -> np.ndarray:
    """Which points (n, 3), measured from the part's low corner, are in its shape."""
    shape, size = part["shape"], np.array(part["size"], dtype=float)
    hit = ((local > -EDGE) & (local < size + EDGE)).all(axis=1)
    from_middle = np.abs(local - size / 2) / (size / 2)  # 0 in the middle, 1 at the faces
    if shape == "sphere":
        return hit & ((from_middle**2).sum(axis=1) <= 1 + EDGE)
    if shape == "lattice":  # bars with holes of 2 between them, across its two long ways
        cell = np.floor(local + EDGE)
        bars = (cell % 3 == 0) | (cell == size - 1)
        return hit & (np.delete(bars, int(size.argmin()), axis=1).any(axis=1))
    gable = shape == "gable"
    along = 2 if gable else AXES[part.get("along", "z")]
    a, b = [i for i in range(3) if i != along]
    # How wide the shape still is at this step along it: 1 at the foot, "top" at the far end.
    top = part.get("top", 0 if shape == "cone" or gable else 1)
    steps = max(size[along] - (1 if top > 0 else 0), 1)
    wide = 1 - (1 - top) * np.minimum(np.floor(local[:, along] + EDGE) / steps, 1)
    if gable:  # only the way across the ridge gets narrower
        return hit & (from_middle[:, 1 - AXES[part.get("along", "y")]] <= wide + EDGE)
    wide = np.maximum(wide, min(1.0, 1.42 / size[[a, b]].min()))  # a point is never thinner than a voxel
    if shape == "box":
        inside_box = hit & (np.maximum(from_middle[:, a], from_middle[:, b]) <= wide + EDGE)
        radius = part.get("round", 0)
        if radius and radius > 0:
            r = min(float(radius), float(size.min()) / 2)
            q = np.abs(local - size / 2) - (size / 2 - r)
            sdf = np.hypot.reduce(np.maximum(q, 0), axis=1) + np.minimum(q.max(axis=1), 0) - r
            inside_box &= sdf <= EDGE
        return inside_box
    return hit & (from_middle[:, a] ** 2 + from_middle[:, b] ** 2 <= wide**2 + EDGE)


def _speckle(cell: np.ndarray, seed: int) -> np.ndarray:
    """-1, 0 or 1 for each cell (n, 3). The same cell and seed always give the same answer."""
    c = (cell + 1024).astype(np.uint64)
    mix = c[:, 0] * np.uint64(73856093) ^ c[:, 1] * np.uint64(19349663) ^ c[:, 2] * np.uint64(83492791)
    mix = (mix ^ np.uint64(seed) * np.uint64(2654435761)) & np.uint64(0xFFFFFFFF)
    mix = ((mix ^ (mix >> np.uint64(15))) * np.uint64(2246822519)) & np.uint64(0xFFFFFFFF)
    mix ^= mix >> np.uint64(13)
    return np.array([-1, 0, 0, 1])[(mix % np.uint64(4)).astype(np.int64)]


def shade_noise(rgb: int, speckle: np.ndarray, amount: float) -> np.ndarray:
    """The colour, a little lighter or darker where speckle is 1 or -1. Exact where it is 0."""
    channels = np.array([(rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255], dtype=float)
    lit = np.clip(np.rint(channels * (1 + amount * speckle[:, None])), 0, 255).astype(np.int32)
    return (lit[:, 0] << 16) | (lit[:, 1] << 8) | lit[:, 2]


def _copies(part: dict):
    """(mirror x, mirror y, copy number) for every copy the part asks for."""
    mirror = part.get("mirror", "")
    count = part.get("repeat", {}).get("count", 1)
    return product((False, True) if "x" in mirror else (False,),
                   (False, True) if "y" in mirror else (False,), range(count))


def place(part: dict, size, degrees: float = 0.0) -> tuple[np.ndarray, np.ndarray, bool]:
    """(solid, speckle, sticks_out) of one part in a grid of size [w, l, h]."""
    w, l, h = size
    solid = np.zeros((h, l, w), dtype=bool)
    speckle = np.zeros((h, l, w), dtype=np.int64)
    out = False
    repeat, turn = part.get("repeat", {}), part.get("turn", {})
    at, grid = np.array(part["at"], dtype=float), np.array([w, l, h], dtype=float)
    corners = at + np.array(list(product((0, 1), repeat=3))) * np.array(part["size"])
    for flip_x, flip_y, n in _copies(part):
        move = np.array(repeat.get("step", (0, 0, 0)), dtype=float) * n
        around = repeat.get("turn", 0) * n

        def flip(points):
            points = points.copy()
            if flip_x:
                points[:, 0] = w - points[:, 0]
            if flip_y:
                points[:, 1] = l - points[:, 1]
            return points

        # Where the copy can be: its turned corners. One voxel around the grid shows what sticks out.
        far = corners + move
        if around:
            far = _spin(far, repeat["axis"], repeat["pivot"], around)
        if degrees:
            far = _spin(far, turn["axis"], turn["pivot"], degrees)
        far = flip(far)
        low = np.maximum(np.floor(far.min(axis=0) + EDGE), -1).astype(int)
        high = np.minimum(np.ceil(far.max(axis=0) - EDGE), grid + 1).astype(int)
        if (high <= low).any():
            out = True
            continue
        cells = np.stack(np.meshgrid(*[np.arange(a, b) for a, b in zip(low, high)], indexing="ij"), -1).reshape(-1, 3)
        points = flip(cells + 0.5)
        if degrees:
            points = _spin(points, turn["axis"], turn["pivot"], -degrees)
        if around:
            points = _spin(points, repeat["axis"], repeat["pivot"], -around)
        local = points - move - at
        hit = inside(part, local)
        cells, local = cells[hit], local[hit]
        fits = ((cells >= 0) & (cells < grid)).all(axis=1)
        out |= not fits.all()
        x, y, z = cells[fits].T
        solid[z, y, x] = True
        if part.get("noise"):
            speckle[z, y, x] = _speckle(np.floor(local[fits] + EDGE) + move, part.get("seed", 0))
    return solid, speckle, out


def build_frame(recipe: dict, state: str | None, angles: dict[int, float]) -> tuple[np.ndarray, np.ndarray, set[int]]:
    """One frame: colours (0 is empty), which part owns each voxel (-1 is none), parts that stick out."""
    w, l, h = recipe["size"]
    rgb = np.zeros((h, l, w), dtype=np.int32)
    owner = np.full((h, l, w), -1, dtype=np.int16)
    sticks_out: set[int] = set()
    for i, part in enumerate(recipe["parts"]):
        if state is not None and state not in part.get("in", [state]):
            continue
        solid, speckle, out = place(part, recipe["size"], angles.get(i, part.get("turn", {}).get("from", 0)))
        if part.get("cut"):
            rgb[solid], owner[solid] = 0, -1
            continue
        if out:
            sticks_out.add(i)
        colour = colour_value(part["colour"], recipe.get("palette", {}))
        # The kit reads 0 as empty, so black is stored one step off.
        rgb[solid] = np.maximum(shade_noise(colour, speckle[solid], part.get("noise", 0)), 1)
        owner[solid] = i
    return rgb, owner, sticks_out
