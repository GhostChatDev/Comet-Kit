# The drawn looks: anime (two tones and an ink line), low poly (clear facets), paint brush (strokes), toy (round and stout) and pixel (the toy, later made into dots).
# The light of anime and paint is put into the colours of the points, so that they look the same in every engine.
import colorsys
import math
import zlib

import bmesh
import bpy
import numpy as np
from mathutils import Vector

import crafts

ONE, TWO = Vector((-0.40, -0.62, 0.68)).normalized(), Vector((0.62, 0.30, 0.72)).normalized()      # a light from the front left, a weaker one from behind
FLAT = ("anime", "paint", "pixel") + crafts.DRAWN_FLAT                     # their light is painted; the others are lit by the engine
MADE = {}


def jot(p, size):
    """A number from -1 to 1 that the same place always has, in every run."""
    return zlib.crc32(",".join(f"{c:.3f}" for c in p).encode()) / 0xFFFFFFFF * 2 - 1


KEEP = ("book", "bars", "sides", "door bands", "pane")      # fattened, these would run into each other


def puffed(part):
    """Toy: every small thing fatter, the round ones bigger."""
    name, kind = str(part.get("name", "")), part["shape"]
    if part.get("cut") or name in KEEP:
        return part
    out = dict(part)
    if kind in ("pipe", "ring"):
        out["thick"] = min(part["thick"] * 1.9, max(part["thick"], 0.17))
    if kind == "turned":
        out["profile"] = [[r * 1.22, z] for r, z in part["profile"]]
    if "size" in part and kind != "ring":
        grow = 1.28 if kind in ("ball", "cone") else 1.0
        out["size"] = [max(d * grow, min(d * 2.2, 0.115)) for d in part["size"]]
        at = list(part.get("at", [0, 0, 0]))
        if not part.get("turn") and abs(at[2] - part["size"][2] / 2) < 0.006:
            at[2] += (out["size"][2] - part["size"][2]) / 2
        out["at"] = at
    return out


def stout(part, look):
    """Toy and pixel: thin boards and poles grow thicker, so that they read small."""
    if look in ("toy", "candy", "felt"):
        return puffed(part)
    if look not in ("pixel", "clay", "crayon") or part.get("cut") or part["shape"] not in ("box", "tube"):
        return part
    size = [max(d, min(d * 1.7, 0.085)) for d in part["size"]]
    at = list(part.get("at", [0, 0, 0]))
    if not part.get("turn") and abs(at[2] - part["size"][2] / 2) < 0.006:      # it stood on the floor: it still does
        at[2] += (size[2] - part["size"][2]) / 2
    return {**part, "size": size, "at": at}


def chibi(obj, tall):
    """Toy: shorter, and wider the higher it is, as the big-headed toy people are."""
    low, grow = (0.92, 0.24) if tall > 1.4 else (0.78, 0.17)      # houses and doors keep their height: the door stays higher than the hero
    for v in obj.data.vertices:
        up = min(max(v.co.z / max(tall, 0.01), 0), 1)
        v.co.x *= 1.02 + grow * up
        v.co.y *= 1.02 + grow * up
        v.co.z *= low


def shape(obj, look, tall=1.0):
    """Low poly: long sides break into a few planes, and every corner stands a little off."""
    if look in ("toy", "candy"):
        chibi(obj, tall)
    crafts.shape(obj, look)
    if look != "low":
        return
    m = bmesh.new()
    m.from_mesh(obj.data)
    bmesh.ops.remove_doubles(m, verts=m.verts[:], dist=1e-5)
    bmesh.ops.triangulate(m, faces=m.faces[:])
    for _ in range(2):
        long = [e for e in m.edges if e.calc_length() > 1.5]
        if long:
            bmesh.ops.subdivide_edges(m, edges=long, cuts=1)
            bmesh.ops.triangulate(m, faces=m.faces[:])
    for v in m.verts:
        amp = min(0.012, 0.14 * min(obj.dimensions) + 0.002)
        off = Vector((jot(v.co, 1), jot(v.co.yzx, 2), jot(v.co.zxy, 3))) * amp
        if v.co.z < 0.012:
            off.z = 0
        v.co += off
    m.to_mesh(obj.data)
    m.free()


def brush():
    """Strokes of a flat brush, as a picture that repeats without a seam."""
    size, r = 512, np.random.default_rng(7)
    pic = np.full((size, size), 0.90)
    y, x = np.mgrid[0:size, 0:size]
    for _ in range(900):
        cx, cy, long, wide = r.uniform(0, size), r.uniform(0, size), r.uniform(22, 70), r.uniform(3, 9)
        turn = r.normal(1.35, 0.16)
        dx, dy = (x - cx + size / 2) % size - size / 2, (y - cy + size / 2) % size - size / 2
        a, b = dx * math.cos(turn) + dy * math.sin(turn), -dx * math.sin(turn) + dy * math.cos(turn)
        inside = (a / long) ** 2 + (b / wide) ** 4 < 1
        pic[inside] = pic[inside] * 0.25 + r.choice([0.80, 0.87, 0.94, 1.0]) * 0.75
    image = bpy.data.images.new("brush", size, size, alpha=True)
    image.pixels.foreach_set(np.dstack([pic, pic, pic, np.ones_like(pic)]).astype(np.float32).ravel())
    image.pack()
    return image


def material(look, kind, own=""):
    key = (look, kind, own)
    try:
        if MADE.get(key) and MADE[key].name:
            return MADE[key]
    except ReferenceError:
        pass
    m = bpy.data.materials.new(kind)
    m.use_nodes = True
    tree = m.node_tree
    shine = tree.nodes.get("Principled BSDF")
    col = tree.nodes.new("ShaderNodeVertexColor")
    col.layer_name = "Col"
    out = col.outputs["Color"]
    if look in ("paint", "paper", "crayon", "felt") and kind == "paint":
        pic, mix = tree.nodes.new("ShaderNodeTexImage"), tree.nodes.new("ShaderNodeMix")
        pic.image, mix.data_type, mix.blend_type = brush() if look == "paint" else crafts.grain(look), "RGBA", "MULTIPLY"
        mix.inputs[0].default_value = 1.0
        tree.links.new(out, mix.inputs[6])
        tree.links.new(pic.outputs["Color"], mix.inputs[7])
        out = mix.outputs[2]
    shine.inputs["Base Color"].default_value = (0, 0, 0, 1)
    if kind == "glow":                                 # one plain colour: a file can not make points glow
        shine.inputs["Emission Color"].default_value = tuple(linear(c) for c in bytes.fromhex(own[1:])) + (1.0,)
        shine.inputs["Emission Strength"].default_value = 1.0
        shine.inputs["Specular IOR Level"].default_value = 0.0
    elif look in FLAT or kind == "ink":
        m["flat"] = True
        tree.links.new(out, shine.inputs["Emission Color"])
        shine.inputs["Emission Strength"].default_value = 1.0
        shine.inputs["Specular IOR Level"].default_value = 0.0
        shine.inputs["Roughness"].default_value = 1.0
    else:
        tree.links.new(out, shine.inputs["Base Color"])
        shine.inputs["Roughness"].default_value = 0.16 if look == "toy" else crafts.ROUGH.get(look, 0.92)
    m.use_backface_culling = kind == "ink"
    MADE[key] = m
    return m


def linear(c):
    c /= 255
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def tone(look, colour, n, z, tall, seed, point=None, top=0.0):
    r, g, b = (c / 255 for c in bytes.fromhex(colour[1:]))
    if look in crafts.LOOKS:
        return tuple(min(1.0, v) for v in crafts.tone(look, (r, g, b), n, point, top)) + (1.0,)
    if look == "toy":                                  # sweeter: brighter and fuller
        h, s, v = colorsys.rgb_to_hsv(r, g, b)
        r, g, b = colorsys.hsv_to_rgb(h, min(1, s * 1.12), min(1, v * 1.10 + 0.03))
    if look in FLAT:
        light = max(n.dot(ONE), 0.80 * n.dot(TWO))
        k = (1.12, 1.08, 1.02) if light > 0.80 else (1.0, 1.0, 1.0) if light > 0.38 else (0.84, 0.80, 0.87)
        if look == "paint":                            # warm above, cool and deep below
            up = min(max(z / max(tall, 0.01), 0), 1)
            k = tuple(v * (0.84 + 0.26 * up) for v in k)
            k = (k[0] * 1.10, k[1] * 1.07, k[2] * 1.04)
    else:
        k = (1, 1, 1)
        if look == "low":
            d = 1 + 0.11 * seed
            k = (d, d * (1 + 0.025 * seed), d)
    return tuple(min(1.0, v * f) for v, f in zip((r, g, b), k)) + (1.0,)


def paint(obj, look, colour, glow, tall):
    mesh = obj.data
    mesh.materials.clear()
    mesh.materials.append(material(look, "glow" if glow else "paint", colour if glow else ""))
    for f in mesh.polygons:
        f.material_index, f.use_smooth = 0, look in ("toy", "clay", "candy", "felt")
    layer = mesh.color_attributes.get("Col") or mesh.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
    uv = mesh.uv_layers.get("UVMap") or mesh.uv_layers.new(name="UVMap")
    top = max(v.co.z for v in mesh.vertices)
    for f in mesh.polygons:
        axis = max(range(3), key=lambda i: abs(f.normal[i]))
        seed = jot(f.center, 5)
        for i in f.loop_indices:
            p = mesh.vertices[mesh.loops[i].vertex_index].co
            layer.data[i].color_srgb = tone("" if glow else look, colour, f.normal, p.z, tall, seed, p, top)
            across = (p.y, p.z) if axis == 0 else (p.x, p.z) if axis == 1 else (p.x, p.y)
            uv.data[i].uv = (across[0] / 0.9 + axis * 0.31, across[1] / 0.9)


def ink(obj, look, colour, wide):
    """The line: the same shape a little bigger, inside out, seen only from within."""
    if look not in ("anime", "paint", "paper", "crayon"):
        return None
    m = bmesh.new()
    m.from_mesh(obj.data)
    bmesh.ops.remove_doubles(m, verts=m.verts[:], dist=1e-4)
    m.normal_update()
    off = {v: v.normal * wide for v in m.verts}
    for v, d in off.items():
        v.co += d
        v.co.z = max(v.co.z, 0.0)
    bmesh.ops.reverse_faces(m, faces=m.faces[:])
    mesh = bpy.data.meshes.new("ink")
    m.to_mesh(mesh)
    m.free()
    line = bpy.data.objects.new("ink", mesh)
    bpy.context.collection.objects.link(line)
    mesh.materials.append(material(look, "ink"))
    r, g, b = (c / 255 for c in bytes.fromhex(colour[1:]))
    for name in ("Col",):
        layer = mesh.color_attributes.get(name) or mesh.color_attributes.new(name, "BYTE_COLOR", "CORNER")
        dark = (r * 0.22, g * 0.16, b * 0.24, 1.0) if look == "paint" else (r * 0.14 + 0.03, g * 0.11 + 0.02, b * 0.14 + 0.05, 1.0)
        for d in layer.data:
            d.color_srgb = crafts.line(look, (r, g, b)) if look in crafts.LOOKS else dark
    return line


def owned(obj, number):
    """Every point says which colour of the recipe it has (1 is the first, 0 nobody's), so that a page can paint the roof anew."""
    obj.data.attributes.new("_WHAT", "FLOAT", "POINT").data.foreach_set("value", [float(number)] * len(obj.data.vertices))


def run(made, look, recipe, own=False):
    tall = max(max(v.co.z for v in o.data.vertices) for o, _ in made)
    wide = min(0.012, max(0.006, 0.005 * tall + 0.003))
    out = []
    for obj, bone in made:
        name = obj.data.materials[0].name.split(".")[0]
        colour = recipe["colours"][name]
        paint(obj, look, colour, "glow" in name, tall)
        if own:
            owned(obj, list(recipe["colours"]).index(name) + 1)
        out.append([obj, bone])
        line = ink(obj, look, colour, min(wide, max(0.004, 0.14 * min(obj.dimensions))))
        if line:
            out.append([line, bone])
        if look == "felt":
            seam = crafts.stitches(obj, material(look, "paint"))
            if seam:
                out.append([seam, bone])
    return out
