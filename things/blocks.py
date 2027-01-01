# The blocks look: the same parts, filled into little cubes. A later part paints over an earlier one, as it does in the recipe.
import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import checks

SIDES = (((1, 0, 0), ((1, 0, 0), (1, 1, 0), (1, 1, 1), (1, 0, 1))), ((-1, 0, 0), ((0, 0, 0), (0, 0, 1), (0, 1, 1), (0, 1, 0))),
         ((0, 1, 0), ((0, 1, 0), (0, 1, 1), (1, 1, 1), (1, 1, 0))), ((0, -1, 0), ((0, 0, 0), (1, 0, 0), (1, 0, 1), (0, 0, 1))),
         ((0, 0, 1), ((0, 0, 1), (1, 0, 1), (1, 1, 1), (0, 1, 1))), ((0, 0, -1), ((0, 0, 0), (0, 1, 0), (1, 1, 0), (1, 0, 0))))


def inside(tree, p):
    """An odd number of walls between here and far away."""
    way, n, at = Vector((0.5309, 0.6171, 0.5813)).normalized(), 0, p
    while True:
        hit = tree.ray_cast(at, way)[0]
        if hit is None:
            return n % 2 == 1
        n, at = n + 1, hit + way * 1e-5


def filled(obj, size):
    """The cubes a part takes: those whose middle is inside it, and for thin parts those its skin runs through."""
    mesh = obj.data
    tree = BVHTree.FromPolygons([v.co for v in mesh.vertices], [list(f.vertices) for f in mesh.polygons])
    spots = checks.skin(mesh)
    low, high = np.floor(spots.min(0) / size).astype(int), np.floor(spots.max(0) / size).astype(int)
    out = {(x, y, z) for x in range(low[0], high[0] + 1) for y in range(low[1], high[1] + 1) for z in range(low[2], high[2] + 1)
           if inside(tree, Vector(((x + 0.5) * size, (y + 0.5) * size, (z + 0.5) * size)))}
    thin = (spots.max(0) - spots.min(0)).min() < 1.1 * size
    if thin or not out:
        for f in mesh.polygons:                                # a step inwards from the skin, so that a thin board is one cube thick
            pts = np.array([mesh.vertices[i].co for i in f.vertices], float)
            normal = np.array(f.normal)
            for k in range(1, len(pts) - 1):
                a, b, c = pts[0], pts[k], pts[k + 1]
                n = int(max(np.linalg.norm(b - a), np.linalg.norm(c - a)) / (size * 0.4)) + 1
                for i in range(n + 1):
                    for j in range(n + 1 - i):
                        q = a + (b - a) * (i / n) + (c - a) * (j / n) - normal * min(size * 0.3, 0.004)
                        out.add(tuple(np.floor(q / size).astype(int)))
    return out


def run(made, colours, recipe):
    tall = max(max(v.co.z for v in o.data.vertices) for o, _ in made)
    wide = max(max(abs(v.co.x), abs(v.co.y)) * 2 for o, _ in made for v in o.data.vertices)
    size = min(0.045, max(0.018, max(tall, wide) / 64))
    names = list(colours)
    cells = {}                                                 # place -> (colour, bone)
    for obj, bone in made:
        colour = obj.data.materials[0].name.split(".")[0]
        for at in filled(obj, size):
            if at[2] >= 0:
                cells[at] = (colour, bone)
    out = []
    for bone in sorted({b for _, b in cells.values()}):
        m, corners = bmesh.new(), {}
        for at, (colour, own) in sorted(cells.items()):
            if own != bone:
                continue
            for step, quad in SIDES:
                next_ = cells.get((at[0] + step[0], at[1] + step[1], at[2] + step[2]))
                if next_ and next_[1] == bone:
                    continue
                keys = [tuple(at[i] + q[i] for i in range(3)) for q in quad]
                for k in keys:
                    if k not in corners:
                        corners[k] = m.verts.new([c * size for c in k])
                try:
                    m.faces.new([corners[k] for k in keys]).material_index = names.index(colour)
                except ValueError:
                    pass
        bmesh.ops.dissolve_limit(m, angle_limit=0.01, verts=m.verts[:], edges=m.edges[:], delimit={"MATERIAL"})     # flat runs of cubes become one face: far lighter
        mesh = bpy.data.meshes.new("blocks")
        m.to_mesh(mesh)
        m.free()
        for n in names:
            mesh.materials.append(colours[n])
        obj = bpy.data.objects.new("blocks", mesh)
        bpy.context.collection.objects.link(obj)
        out.append([obj, bone])
    for old, _ in made:
        bpy.data.objects.remove(old)
    return out
