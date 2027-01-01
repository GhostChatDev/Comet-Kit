# One part of a recipe as a mesh of its own, and every place a copy of it stands.
import math

import bpy
import bmesh
from mathutils import Matrix, Vector

import crafts
from read import SHAPES, number

LOOK = "smooth"        # build() sets it: it says how round and how fine a part is made


def seg(n, least=6):
    """So many sides round: fewer for low poly and folded paper."""
    return max(least, n // 3) if LOOK in ("low", "paper") else n


def body_of(p):
    """One part round its own middle, as a mesh of its own."""
    m = bmesh.new()
    kind, size = p["shape"], p.get("size", [1, 1, 1])
    if kind == "box":
        bmesh.ops.create_cube(m, size=1.0)
    elif kind == "ball":
        bmesh.ops.create_uvsphere(m, u_segments=seg(24, 7), v_segments=seg(14, 5), radius=0.5)
    elif kind in ("tube", "cone"):
        bmesh.ops.create_cone(m, cap_ends=True, segments=seg(24), radius1=0.5, radius2=0.0 if kind == "cone" else 0.5 * number(p.get("top", 1.0), "top", 0, 4), depth=1.0)
    elif kind == "ring":                                       # lies flat, like a wheel on the ground; turn [90, 0, 0] stands it up
        thick = number(p["thick"], "thick", 0.004, 10)
        big = [[m.verts.new(((0.5 * size[0] - thick / 2 + math.cos(b) * thick / 2) * math.cos(a), (0.5 * size[1] - thick / 2 + math.cos(b) * thick / 2) * math.sin(a), math.sin(b) * size[2] / 2))
                for b in (math.tau * j / seg(10, 4) for j in range(seg(10, 4)))] for a in (math.tau * i / seg(28, 9) for i in range(seg(28, 9)))]
        for one, two in zip(big, big[1:] + big[:1]):
            for j in range(len(one)):
                m.faces.new((one[j], two[j], two[(j + 1) % len(one)], one[(j + 1) % len(one)]))
    elif kind == "turned":                                     # [[how far from the middle, how high], ...] turned round z, as on a lathe
        rings = [[m.verts.new((max(r, 0.0005) * math.cos(a), max(r, 0.0005) * math.sin(a), z)) for a in (math.tau * i / seg(24) for i in range(seg(24)))] for r, z in p["profile"]]
        for one, two in zip(rings, rings[1:]):
            for i in range(len(one)):
                m.faces.new((one[i], one[(i + 1) % len(one)], two[(i + 1) % len(one)], two[i]))
        m.faces.new(rings[0][::-1])
        m.faces.new(rings[-1])
    elif kind == "plate":                                      # an outline in x and z, so deep in y
        deep = p["deep"] / 2
        front = [m.verts.new((x, -deep, z)) for x, z in p["outline"]]
        back = [m.verts.new((x, deep, z)) for x, z in p["outline"]]
        m.faces.new(front)
        m.faces.new(back[::-1])
        for i in range(len(front)):
            m.faces.new((front[i], back[i], back[(i + 1) % len(back)], front[(i + 1) % len(front)]))
    elif kind == "pipe":
        way = [Vector(q) for q in p["path"]]
        r, rings, side = p["thick"] / 2, [], None
        for i, q in enumerate(way):
            ahead = (way[min(i + 1, len(way) - 1)] - way[max(i - 1, 0)]).normalized()
            side = (side - ahead * side.dot(ahead)).normalized() if side is not None else ahead.cross(Vector((0, 1, 0)) if abs(ahead.y) < 0.9 else Vector((1, 0, 0))).normalized()
            up = ahead.cross(side)
            rings.append([m.verts.new(q + (side * math.cos(a) + up * math.sin(a)) * r) for a in (math.tau * k / seg(10, 5) for k in range(seg(10, 5)))])
        for one, two in zip(rings, rings[1:]):
            for i in range(len(one)):
                m.faces.new((one[i], one[(i + 1) % len(one)], two[(i + 1) % len(one)], two[i]))
        m.faces.new(rings[0][::-1])
        m.faces.new(rings[-1])
    if "size" in SHAPES[kind] and kind != "ring":
        bmesh.ops.scale(m, vec=size, verts=m.verts)
    bmesh.ops.recalc_face_normals(m, faces=m.faces)
    mesh = bpy.data.meshes.new(kind)
    m.to_mesh(mesh)
    m.free()
    obj = bpy.data.objects.new(p.get("name", kind), mesh)
    bpy.context.collection.objects.link(obj)
    wide = number(p["round"], "round", 0, 2) if p.get("round") else 0.0
    if LOOK == "pixel" and not p.get("cut") and kind in ("box", "plate"):
        wide = max(wide, min(0.06, 0.34 * min(size if kind == "box" else [p["deep"]])))
    if LOOK == "toy" and not p.get("cut") and kind in ("box", "plate", "tube", "cone"):
        wide = max(wide, min(0.1, 0.46 * min(size if kind != "plate" else [p["deep"]])))
    if LOOK in ("smooth", "anime", "paint") and not wide and not p.get("cut") and kind in ("box", "plate"):       # no knife edges in the smooth look
        wide = min(0.012, 0.22 * min(size if kind == "box" else [p["deep"]]))
    if wide:
        b = obj.modifiers.new("round", "BEVEL")
        b.width, b.segments, b.limit_method, b.angle_limit = wide, 1 if LOOK == "low" or wide < 0.006 else 5 if LOOK == "toy" else 3, "ANGLE", math.radians(35)
    if LOOK in crafts.LOOKS and not p.get("cut") and kind in ("box", "plate", "tube", "cone"):
        round_to = crafts.bevel(LOOK, min(size if kind != "plate" else [p["deep"]]))
        if round_to and round_to > wide:
            b = obj.modifiers.get("round") or obj.modifiers.new("round", "BEVEL")
            b.width, b.segments, b.limit_method, b.angle_limit = round_to, 5 if LOOK in ("candy", "felt") else 3, "ANGLE", math.radians(35)
    if p.get("smooth") and LOOK == "smooth":
        s = obj.modifiers.new("smooth", "SUBSURF")
        s.levels = s.render_levels = int(number(p["smooth"], "smooth", 1, 2))
    return obj


def place(p):
    """Every copy of a part, where it stands."""
    turn = Matrix.Rotation(math.radians(p.get("turn", [0, 0, 0])[2]), 4, "Z") @ Matrix.Rotation(math.radians(p.get("turn", [0, 0, 0])[1]), 4, "Y") @ Matrix.Rotation(math.radians(p.get("turn", [0, 0, 0])[0]), 4, "X")
    first = Matrix.Translation(p.get("at", [0, 0, 0])) @ turn
    again = p.get("repeat") or {}
    out = []
    for i in range(int(again.get("count", 1))):
        m = Matrix.Translation(Vector(again.get("step", [0, 0, 0])) * i) @ first
        if again.get("round_about"):                           # so many round an axis through "middle"
            middle = Matrix.Translation(again.get("middle", [0, 0, 0]))
            m = middle @ Matrix.Rotation(math.tau * i / int(again["count"]), 4, again["round_about"].upper()) @ middle.inverted() @ m
        out.append(m)
        for axis in p.get("mirror", ""):
            s = Matrix.Diagonal([-1 if axis == "x" else 1, -1 if axis == "y" else 1, 1, 1])
            out += [s @ m] if axis == p["mirror"][0] else [s @ m, s @ out[-1]]
    return out
