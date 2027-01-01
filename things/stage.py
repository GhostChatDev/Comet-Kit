# Puts a place together in Blender: the ground, the things as linked copies, one sun and a sky; a GLB and a wide picture.
import math
import random

import bpy
from mathutils import Vector

import model
import sky
from land import ground, near_path
from place_read import PAINTED

TALL, STEP = 1.8, 0.15


def still(recipe):
    """The same thing without bones and moves: in a place it stands."""
    return {**{k: v for k, v in recipe.items() if k not in ("bones", "moves")}, "parts": [{k: v for k, v in p.items() if k != "bone"} for p in recipe["parts"]]}


def flat(name, colour, glass=False):
    """A colour that is just that colour, for the looks whose light is painted."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    shine = m.node_tree.nodes.get("Principled BSDF")
    shine.inputs["Base Color"].default_value = (0, 0, 0, 1)
    shine.inputs["Specular IOR Level"].default_value = 0.0
    c = [int(colour[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    shine.inputs["Emission Color"].default_value = (*[v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c], 1)
    shine.inputs["Emission Strength"].default_value = 1.0
    return m


def land(place, painted):
    height, kind = ground(place)
    make = flat if painted else model.material
    wide, deep = place["ground"]["size"]
    nx, ny = int(wide / STEP), int(deep / STEP)
    points = [(x * STEP - wide / 2, y * STEP - deep / 2) for y in range(ny + 1) for x in range(nx + 1)]
    faces = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)]
    mesh = bpy.data.meshes.new("ground")
    mesh.from_pydata([(x * TALL, y * TALL, height(x, y) * TALL) for x, y in points], [], faces)
    colours = {"grass": sky.MOODS[place["mood"]].get("ground", place["ground"]["colour"]), "path": "#c9a06b", "shore": "#d9c28a", "water bed": "#3f7f9a"}
    shades = (1.0, 0.9, 1.08) if painted else (1.0,)          # painted ground shows its hills in three tones
    for name, c in colours.items():
        for k in shades:
            mesh.materials.append(make(name, "#" + "".join(f"{min(255, int(int(c[i:i + 2], 16) * k)):02x}" for i in (1, 3, 5))))
    for face, f in zip(mesh.polygons, faces):
        x, y = (sum(points[k][i] for k in f) / 4 for i in (0, 1))
        slope = face.normal.x * -0.6 + face.normal.y * -0.4
        face.material_index = list(colours).index(kind(x, y)) * len(shades) + (0 if not painted or abs(slope) < 0.06 else 1 if slope < 0 else 2)
    bpy.context.scene.collection.objects.link(bpy.data.objects.new("ground", mesh))
    if place["water"]:
        (x, y), r = place["water"]["at"], place["water"]["radius"]
        pond = bpy.data.meshes.new("water")
        pond.from_pydata([((x + math.cos(a) * r * 1.05) * TALL, (y + math.sin(a) * r * 1.05) * TALL, -0.06 * TALL) for a in (math.tau * i / 40 for i in range(40))], [], [tuple(range(40))])
        pond.materials.append(make("water metal", "#5bb8d6"))
        bpy.context.scene.collection.objects.link(bpy.data.objects.new("water", pond))
    return height, kind


def spots(place, strew, kind, high):
    """So many free places: on grass, not on another thing, the same for the same seed."""
    dice, found = random.Random(int(strew.get("seed", 1))), []
    wide, deep = place["ground"]["size"]
    for _ in range(int(strew["count"]) * 40):
        x, y = dice.uniform(-wide / 2 + 0.4, wide / 2 - 0.4), dice.uniform(-deep / 2 + 0.4, deep / 2 - 0.4)
        if high > 0.8 and y < 0.5 and abs(x) < wide * 0.4:           # nothing tall between the eye and the middle
            continue
        if kind(x, y) != "grass" or math.hypot(x, y) < place["ground"]["flat"] * 0.8:
            continue
        if place["path"] and near_path(x, y, place["path"]["points"]) < 0.7:
            continue
        if all(math.hypot(x - a, y - b) > 0.8 for a, b in [t["at"] for t in place["things"]] + [s["at"] for s in found]):
            found.append({"at": [x, y], "turn": dice.uniform(0, 360), "size": strew.get("size", 1) * dice.uniform(0.8, 1.2)})
            if len(found) == int(strew["count"]):
                break
    return found


def build(place, look, tmp, glb, png=None):
    files = {}
    for t in place["things"] + place["scatter"]:
        key = repr(t["thing"])
        if key not in files:
            files[key] = str(tmp / f"{len(files)}.glb")
            model.run(still(t["thing"]), look, files[key])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    painted = look in PAINTED
    height, kind = land(place, painted)
    kept, tall = {}, {}
    for key, file in files.items():
        before = set(scene.objects)
        bpy.ops.import_scene.gltf(filepath=file)
        new = [o for o in scene.objects if o not in before]
        kept[key] = [o.data for o in new if o.type == "MESH"]
        tall[key] = max((o.matrix_world @ Vector(c)).z for o in new if o.type == "MESH" for c in o.bound_box) / TALL
        for o in new:
            bpy.data.objects.remove(o)
    stand = [(t["thing"], t) for t in place["things"]] + [(s["thing"], spot) for s in place["scatter"] for spot in spots(place, s, kind, tall[repr(s["thing"])])]
    for recipe, t in stand:
        x, y = t["at"]
        for mesh in kept[repr(recipe)]:
            o = bpy.data.objects.new(recipe.get("name", "thing"), mesh)
            scene.collection.objects.link(o)
            o.location = (x * TALL, y * TALL, height(x, y) * TALL)
            o.rotation_euler.z = math.radians(t.get("turn", 0))
            o.scale = (t.get("size", 1),) * 3
    bpy.context.view_layer.update()
    bpy.ops.export_scene.gltf(filepath=str(glb), export_format="GLB", export_yup=True)
    if png:
        for m in bpy.data.materials:
            if m.name.startswith("ink"):
                cut_line(m)
        draw(place, png, look)
    triangles = 0
    for o in scene.objects:
        if o.type == "MESH":
            o.data.calc_loop_triangles()
            triangles += len(o.data.loop_triangles)
    return {"things": len(stand), "triangles": triangles}


def cut_line(m):
    """The ink line is seen only from behind its faces; this camera has to be told."""
    tree = m.node_tree
    names = [a.name for mesh in bpy.data.meshes if m.name in mesh.materials for a in mesh.color_attributes]
    out = next(n for n in tree.nodes if n.type == "OUTPUT_MATERIAL")
    colour, shine, geo, mixed, clear = (tree.nodes.new(k) for k in ("ShaderNodeVertexColor", "ShaderNodeEmission", "ShaderNodeNewGeometry", "ShaderNodeMixShader", "ShaderNodeBsdfTransparent"))
    colour.layer_name = names[0] if names else ""
    for a, b in ((colour.outputs["Color"], shine.inputs["Color"]), (geo.outputs["Backfacing"], mixed.inputs[0]), (shine.outputs[0], mixed.inputs[1]), (clear.outputs[0], mixed.inputs[2]), (mixed.outputs[0], out.inputs["Surface"])):
        tree.links.new(a, b)


def draw(place, png, look, size=(1280, 720)):
    """The wide picture from the front, a little from above, with the sky of the mood behind."""
    mood = place["mood"]
    air_of = sky.MOODS[mood]
    scene = bpy.context.scene
    wide = max(place["ground"]["size"]) * TALL
    camera = bpy.data.cameras.new("c")
    camera.lens = 45
    eye = bpy.data.objects.new("c", camera)
    scene.collection.objects.link(eye)
    eye.location = (0, -wide * 1.05, wide * 0.5)
    eye.rotation_euler = (Vector((0, 0, wide * 0.06)) - eye.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = eye
    sun = bpy.data.objects.new("s", bpy.data.lights.new("s", "SUN"))
    sun.data.energy, sun.data.angle, sun.data.color = air_of["power"], 0.2, air_of["sun"]
    sun.rotation_euler = (math.radians(air_of["high"]), 0, math.radians(35))
    scene.collection.objects.link(sun)
    scene.world = bpy.data.worlds.new("w")
    scene.world.use_nodes = True
    air = scene.world.node_tree.nodes["Background"]
    air.inputs["Color"].default_value, air.inputs["Strength"].default_value = (*air_of["air"], 1), air_of["fill"]
    scene.render.engine, scene.cycles.samples, scene.render.film_transparent = "CYCLES", 24, True
    scene.cycles.transparent_max_bounces = 64
    scene.view_settings.view_transform = "Standard"
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.filepath = str(png.resolve())
    bpy.ops.render.render(write_still=True)
    above, below = place["sky"] or air_of["sky"]
    from PIL import Image
    back = sky.behind(size, mood, above, below, air_of.get("ground", place["ground"]["colour"]))
    with Image.open(png) as seen:
        front = seen.convert("RGBA")
    back.alpha_composite(sky.tinted(front, mood) if look in PAINTED else front)
    back = sky.before(back, mood)
    (sky.dots(back) if look == "pixel" else back.convert("RGB")).save(png)
