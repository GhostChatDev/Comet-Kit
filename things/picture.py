# A picture of a built thing, and the pixel look: the stout thing drawn small, in few colours, with a dark line of one dot round it.
import math
import os

import bpy
import numpy as np
from mathutils import Vector
from PIL import Image

BACK = (222, 233, 229)


def ink_cut(m):
    """For this camera: the ink line is seen only from behind its faces (a game engine does that by itself)."""
    tree = m.node_tree
    out, shine = tree.nodes["Material Output"], tree.nodes["Principled BSDF"]
    geo, mix, clear = tree.nodes.new("ShaderNodeNewGeometry"), tree.nodes.new("ShaderNodeMixShader"), tree.nodes.new("ShaderNodeBsdfTransparent")
    tree.links.new(geo.outputs["Backfacing"], mix.inputs[0])
    tree.links.new(shine.outputs[0], mix.inputs[1])
    tree.links.new(clear.outputs[0], mix.inputs[2])
    tree.links.new(mix.outputs[0], out.inputs["Surface"])


def dots(picture):
    """A drawing as pixel art."""
    a = np.array(picture.resize((80, 80), Image.BOX))
    solid = a[..., 3] > 127
    rgb = np.array(Image.fromarray(a[..., :3]).quantize(28, method=Image.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB"))
    near = np.zeros_like(solid)
    for step in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        near |= np.roll(solid, step, (0, 1))
    edge = near & ~solid
    rgb[edge] = (38, 28, 44)
    return Image.fromarray(np.dstack([rgb, (solid | edge) * 255]).astype(np.uint8), "RGBA").resize((400, 400), Image.NEAREST)


def draw(whole, look, path, turn=35, side=0):
    """The model in the open scene, seen a little from above. side: 0 its front is -y, 90 its front is +x."""
    for m in whole.data.materials:
        if m.name.startswith("ink") and not any(n.type == "NEW_GEOMETRY" for n in m.node_tree.nodes):
            ink_cut(m)
    scene = bpy.context.scene
    points = [whole.matrix_world @ v.co for v in whole.data.vertices]
    a, tilt = math.radians(side + turn - 90), math.radians(20)
    eye = Vector((math.cos(a) * math.cos(tilt), math.sin(a) * math.cos(tilt), math.sin(tilt)))
    quat = (-eye).to_track_quat("-Z", "Y")
    right, up = quat @ Vector((1, 0, 0)), quat @ Vector((0, 1, 0))
    xs, ys = [p.dot(right) for p in points], [p.dot(up) for p in points]
    for old in [o for o in scene.objects if o.type in ("CAMERA", "LIGHT")]:
        bpy.data.objects.remove(old)
    camera = bpy.data.cameras.new("c")
    camera.type, camera.ortho_scale = "ORTHO", max(max(xs) - min(xs), max(ys) - min(ys)) * 1.08
    eyes = bpy.data.objects.new("c", camera)
    scene.collection.objects.link(eyes)
    scene.camera = eyes
    eyes.location = right * (max(xs) + min(xs)) / 2 + up * (max(ys) + min(ys)) / 2 + eye * 30
    eyes.rotation_euler = quat.to_euler()
    lit = look in ("toy", "low", "smooth", "blocks", "clay", "candy", "felt")           # the drawn looks carry their own light
    sun = bpy.data.objects.new("s", bpy.data.lights.new("s", "SUN"))
    scene.collection.objects.link(sun)
    sun.data.energy, sun.data.angle = 3.2 if lit else 0.0, 0.25
    sun.rotation_euler = (math.radians(46), 0, a + math.radians(90 - 35))
    scene.world = bpy.data.worlds.new("w")
    scene.world.use_nodes = True
    sky = scene.world.node_tree.nodes["Background"]
    sky.inputs["Color"].default_value = (0.8, 0.84, 0.9, 1)
    sky.inputs["Strength"].default_value = 0.55 if lit else 0.0
    scene.render.engine = "CYCLES"
    scene.cycles.samples, scene.cycles.transparent_max_bounces = 24, 128
    scene.render.film_transparent = True
    scene.view_settings.view_transform = "Standard"
    scene.render.resolution_x = scene.render.resolution_y = 400
    scene.render.filepath = os.path.abspath(path)
    bpy.ops.render.render(write_still=True)
    seen = Image.open(path).convert("RGBA")
    if look == "pixel":
        seen = dots(seen)
    base = Image.new("RGB", seen.size, BACK)
    base.paste(seen, (0, 0), seen)
    base.save(path)


def four_sides(whole, look, path, side=0):
    """The same thing from four corners in one picture: front-right, back-right, back-left, front-left."""
    sheet = Image.new("RGB", (800, 800), BACK)
    part = str(path) + ".part.png"
    for i, turn in enumerate((35, 125, 215, 305)):
        draw(whole, look, part, turn, side)
        with Image.open(part) as drawn:
            sheet.paste(drawn, (i % 2 * 400, i // 2 * 400))
    os.remove(part)
    sheet.save(path)
