# Five hand-made looks for children: clay, paper craft, candy, crayon storybook and soft felt.
# Each one says how a part is shaped, coloured and surfaced; styles.py and shapes.py ask here.
import colorsys
import math

import bmesh
import bpy
import numpy as np
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

LOOKS = ("clay", "paper", "candy", "crayon", "felt")
LIT = ("clay", "candy", "felt")                  # the engine's light; paper and crayon have theirs painted on
DRAWN_FLAT = ("paper", "crayon")
ROUGH = {"clay": 0.7, "candy": 0.06, "felt": 1.0}


def bevel(look, least):
    """How round the edges are, for a part whose thinnest side is `least`."""
    return {"clay": min(0.05, 0.3 * least), "candy": min(0.1, 0.46 * least), "felt": min(0.08, 0.42 * least), "crayon": min(0.012, 0.22 * least)}.get(look, 0.0)


def shape(obj, look):
    """Clay: pressed by fingers. Crayon: lines a hand did not draw quite straight."""
    amp = {"clay": 0.016, "crayon": 0.009, "paper": 0.004}.get(look)
    if not amp:
        return
    m = bmesh.new()
    m.from_mesh(obj.data)
    bmesh.ops.remove_doubles(m, verts=m.verts[:], dist=1e-5)
    if look != "paper":
        for _ in range(4):
            long = [e for e in m.edges if e.calc_length() > 0.15]
            if not long:
                break
            bmesh.ops.subdivide_edges(m, edges=long, cuts=1, use_grid_fill=True)
            bmesh.ops.triangulate(m, faces=[f for f in m.faces if len(f.verts) > 4])
    m.normal_update()
    amp = min(amp, 0.18 * min(obj.dimensions) + 0.001)
    moved = [(v, v.normal * noise.noise(v.co * 7.0) * amp * 1.6 + Vector(noise.noise_vector(v.co * 4.0)) * amp * 0.5) for v in m.verts]
    for v, off in moved:
        if v.co.z < 0.012:
            off.z = 0
        v.co += off
    m.to_mesh(obj.data)
    m.free()


def tone(look, rgb, normal, point, top):
    """The colour of one corner."""
    h, s, v = colorsys.rgb_to_hsv(*rgb)
    if look == "clay":
        return colorsys.hsv_to_rgb(h, s * 0.95, min(1, v * 1.04))
    if look == "candy":                                    # sweet-shop colours, with icing on whatever looks up
        if normal.z > 0.75 and point.z > top - 0.035 - 0.012 * math.sin(point.x * 60) * math.sin(point.y * 47):
            return (1.0, 0.94, 0.95)
        return colorsys.hsv_to_rgb((h - 0.025) % 1, min(1, s * 0.8), min(1, v * 1.18 + 0.12))
    if look == "felt":
        return colorsys.hsv_to_rgb(h, s * 0.82, min(1, v * 1.08 + 0.05))
    light = normal.dot(Vector((-0.40, -0.62, 0.68)).normalized())
    if look == "paper":                                    # card in three clear shades
        k = 1.1 if light > 0.7 else 0.98 if light > 0.2 else 0.84
        return tuple(min(1, c * k) for c in colorsys.hsv_to_rgb(h, s * 0.72, min(1, v * 1.12 + 0.08)))
    k = 1.08 if light > 0.6 else 0.98 if light > 0.1 else 0.86
    return tuple(min(1, c * k) for c in colorsys.hsv_to_rgb(h, min(1, s * 1.15), min(1, v * 1.08 + 0.04)))


def grain(look):
    """A surface as a grey picture that repeats: paper fibres, crayon strokes or felt fluff."""
    size, r = 512, np.random.default_rng(11)
    y, x = np.mgrid[0:size, 0:size]
    if look == "crayon":
        pic = np.full((size, size), 0.9)
        for _ in range(2600):
            cx, cy, long, wide = r.uniform(0, size), r.uniform(0, size), r.uniform(14, 46), r.uniform(1.2, 3.2)
            turn = r.normal(0.8, 0.12)
            dx, dy = (x - cx + size / 2) % size - size / 2, (y - cy + size / 2) % size - size / 2
            a, b = dx * math.cos(turn) + dy * math.sin(turn), -dx * math.sin(turn) + dy * math.cos(turn)
            pic[(a / long) ** 2 + (b / wide) ** 2 < 1] = r.choice([0.72, 0.82, 0.94, 1.0, 1.0])
        pic[r.random((size, size)) > 0.9] = 1.0
    else:
        dots = r.random((size, size))
        for step in (1, 2) if look == "felt" else (1,):
            dots = (dots + np.roll(dots, step, 0) + np.roll(dots, step, 1)) / 3
        dots = (dots - dots.mean()) / dots.std()
        pic = np.clip((0.9 + 0.1 * dots) if look == "felt" else (0.955 + 0.03 * dots), 0, 1)
    image = bpy.data.images.new(look, size, size, alpha=True)
    image.pixels.foreach_set(np.dstack([pic, pic, pic, np.ones_like(pic)]).astype(np.float32).ravel())
    image.pack()
    return image


def line(look, rgb):
    """The outline: dark crayon, or the pale cut edge of card."""
    r, g, b = rgb
    return (0.97, 0.95, 0.9, 1.0) if look == "paper" else (r * 0.28 + 0.04, g * 0.2 + 0.02, b * 0.28 + 0.06, 1.0)


def stitches(obj, material):
    """Felt: a running stitch just inside the edges of the broad front face and of the top."""
    low = [min(v.co[i] for v in obj.data.vertices) for i in range(3)]
    high = [max(v.co[i] for v in obj.data.vertices) for i in range(3)]
    size, made = [b - a for a, b in zip(low, high)], []
    skin = BVHTree.FromPolygons([v.co.copy() for v in obj.data.vertices], [list(f.vertices) for f in obj.data.polygons])
    for across, up, out, side in ((0, 2, 1, low), (0, 1, 2, high)):
        if size[across] < 0.16 or size[up] < 0.16:
            continue
        inset = 0.035
        corners = [(low[across] + inset, low[up] + inset), (high[across] - inset, low[up] + inset), (high[across] - inset, high[up] - inset), (low[across] + inset, high[up] - inset)]
        for (ax, ay), (bx, by) in zip(corners, corners[1:] + corners[:1]):
            long = math.hypot(bx - ax, by - ay)
            for i in range(int(long / 0.05)):
                t = (i + 0.5) / int(long / 0.05)
                p = [0, 0, 0]
                p[across], p[up], p[out] = ax + (bx - ax) * t, ay + (by - ay) * t, side[out]
                dims = [0.009, 0.009, 0.009]
                dims[across if abs(bx - ax) > abs(by - ay) else up] = 0.028
                if skin.find_nearest(Vector(p))[3] < 0.012:          # only where there is cloth: a round shade has none at its box corners
                    made.append((p, dims))
    if not made:
        return None
    m = bmesh.new()
    for p, dims in made:
        for v in bmesh.ops.create_cube(m, size=1.0)["verts"]:
            v.co = Vector([p[i] + v.co[i] * dims[i] for i in range(3)])
    mesh = bpy.data.meshes.new("stitches")
    m.to_mesh(mesh)
    m.free()
    seam = bpy.data.objects.new("stitches", mesh)
    bpy.context.collection.objects.link(seam)
    mesh.materials.append(material)
    layer = mesh.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
    for d in layer.data:
        d.color_srgb = (1.0, 0.96, 0.86, 1.0)
    return seam
