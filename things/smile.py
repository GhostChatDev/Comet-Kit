# A little face for a toy thing, part of the model itself: two shining eyes, pink cheeks and a smile, put onto whatever is there when one looks from the front.
# The recipe may say where: "face": [across, height, size, turn]: parts of its width and height, and 0 to face forward (-y) or 90 to face ahead (+x).
import math

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

import styles

EYE, SPARK, CHEEK = "#1c1220", "#ffffff", "#ff7f8c"


def run(made, recipe):
    u, h, k, turn = recipe.get("face", [0.0, 0.6, 0.06, 0])
    points, faces, bones = [], [], []
    for obj, bone in made:
        base = len(points)
        points += [v.co.copy() for v in obj.data.vertices]
        faces += [[base + i for i in f.vertices] for f in obj.data.polygons]
        bones += [bone] * len(obj.data.polygons)
    tree = BVHTree.FromPolygons(points, faces)
    a = math.radians(turn - 90)
    out, up = Vector((math.cos(a), math.sin(a), 0)), Vector((0, 0, 1))
    right = Vector((-out.y, out.x, 0))
    across = [p.dot(right) for p in points]
    wide, middle = max(across) - min(across), (max(across) + min(across)) / 2
    tall = max(p.z for p in points)
    size = k * 1.28 * max(wide, tall * 0.6)

    def hit(du, dz):
        where, _, index, _ = tree.ray_cast(right * (middle + u * wide + du) + up * (h * tall + dz) + out * 20, -out)
        return (None, "") if where is None else (where, bones[index])

    found = []

    def blob(at, sx, sy, sz, colour, glow, bone):
        """A small flat ball: sx across, sy up, sz deep."""
        m = bmesh.new()
        bmesh.ops.create_uvsphere(m, u_segments=16, v_segments=10, radius=1.0)
        bmesh.ops.transform(m, matrix=Matrix.Translation(at) @ Matrix((right, up, out)).transposed().to_4x4() @ Matrix.Diagonal((sx, sy, sz, 1)), verts=m.verts)
        bmesh.ops.recalc_face_normals(m, faces=m.faces)
        mesh = bpy.data.meshes.new("face")
        m.to_mesh(mesh)
        m.free()
        obj = bpy.data.objects.new("face", mesh)
        bpy.context.collection.objects.link(obj)
        styles.paint(obj, "toy", colour, glow, tall)
        found.append([obj, bone])

    eyes = [hit(s * size * 1.25, 0) for s in (-1, 1)]
    seen = [p.dot(out) for p, _ in eyes if p is not None]
    if not seen:
        return []
    front = max(seen)
    level = lambda p, least: p + out * max(0.0, least - p.dot(out))       # never sunk into a gap
    for p, bone in eyes:
        if p is None:
            continue
        p = level(p, front)
        blob(p + out * size * 0.12, size * 0.62, size * 0.8, size * 0.35, EYE, False, bone)
        blob(p + out * size * 0.48 + right * size * 0.2 + up * size * 0.28, size * 0.2, size * 0.2, size * 0.12, SPARK, True, bone)
        blob(p + out * size * 0.46 - right * size * 0.18 - up * size * 0.3, size * 0.09, size * 0.09, size * 0.07, SPARK, True, bone)
    for s in (-1, 1):
        p, bone = hit(s * size * 2.15, -size * 0.95)
        if p is not None and p.dot(out) > front - size * 2:
            blob(p + out * size * 0.06, size * 0.6, size * 0.36, size * 0.1, CHEEK, False, bone)
    for i in range(9):
        t = (i / 8 - 0.5) * 2
        p, bone = hit(t * size * 0.55, -size * 0.95 + t * t * size * 0.34)
        if p is not None:
            blob(level(p, front - size * 0.6) + out * size * 0.1, size * 0.14, size * 0.14, size * 0.12, EYE, False, bone)
    return found
