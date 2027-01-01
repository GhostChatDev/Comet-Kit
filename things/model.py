# The parts of a recipe become one model with its bones and moves, and a file a game can open.
import json
import math
import os

import bpy
from mathutils import Matrix, Vector

import blocks
import checks
import glbfile
import shapes
import slim
import smile
import styles
from read import DRAWN, LOOKS, No, number, read, row

FPS = 30


def material(name, colour):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    shine = m.node_tree.nodes.get("Principled BSDF")
    linear = [((c / 255) / 12.92 if c / 255 <= 0.04045 else ((c / 255 + 0.055) / 1.055) ** 2.4) for c in bytes.fromhex(colour[1:])]
    shine.inputs["Base Color"].default_value = (*linear, 1)
    shine.inputs["Roughness"].default_value = 0.35 if "metal" in name or "glass" in name else 0.85
    shine.inputs["Metallic"].default_value = 0.8 if "metal" in name else 0.0
    if "glow" in name:
        shine.inputs["Emission Color"].default_value = (*linear, 1)
        shine.inputs["Emission Strength"].default_value = 2.0
    m.diffuse_color = (*linear, 1)
    return m


def fixed(obj):
    """The modifiers become the shape itself."""
    mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    obj.modifiers.clear()
    obj.data = mesh


def settle(objects):
    """A look makes parts rounder or fatter, so a bush sinks a little into the floor or a palm hovers: the whole thing is set down on it."""
    low = min(v.co.z for o in objects for v in o.data.vertices)
    if 1e-4 < abs(low) < 0.1:
        for o in objects:
            o.data.transform(Matrix.Translation((0, 0, -low)))


def build(recipe, height, look="smooth", own=False):
    shapes.LOOK = look
    bpy.ops.wm.read_factory_settings(use_empty=True)
    colours = {n: material(n, c) for n, c in recipe.get("colours", {}).items()}
    made = []                                                  # [object, bone]
    for p in recipe["parts"]:
        p = styles.stout(p, look)
        for m in shapes.place(p):
            obj = shapes.body_of(p)
            fixed(obj)
            obj.data.transform(m)
            if m.determinant() < 0:
                obj.data.flip_normals()
            if p.get("cut"):                                   # takes away from what stands there already, of the same bone
                for other, bone in made:
                    if bone == p.get("bone", ""):
                        obj.data.materials.clear()
                        obj.data.materials.append(other.data.materials[0])      # the wall of the hole has the colour of what it is in
                        c = other.modifiers.new("cut", "BOOLEAN")
                        c.operation, c.object, c.solver = "DIFFERENCE", obj, "EXACT"
                        bpy.context.view_layer.update()
                        fixed(other)
                bpy.data.objects.remove(obj)
                continue
            obj.data.materials.clear()
            obj.data.materials.append(colours[p["colour"]])
            made.append([obj, p.get("bone", "")])
    made = [[o, b] for o, b in made if len(o.data.polygons)]
    if not made:
        raise No("Everything is cut away: nothing is left.")
    tall = max(max(v.co.z for v in o.data.vertices) for o, _ in made)
    for obj, _ in made:
        styles.shape(obj, look, tall)
    if not recipe.get("bones"):
        settle([o for o, _ in made])
    found = checks.run(made)                                   # before they become one: floats, floor, holes
    if look == "blocks":
        made = blocks.run(made, colours, recipe)
    if look in DRAWN:
        made = styles.run(made, look, recipe, own)
    if look in ("toy", "clay", "candy", "felt") and "face" in recipe:
        made = made + smile.run(made, recipe)
    for obj, bone in made:
        obj.vertex_groups.new(name=bone or "root").add(range(len(obj.data.vertices)), 1.0, "REPLACE")
        for f in obj.data.polygons:
            if look not in DRAWN:
                f.use_smooth = look == "smooth"
    with bpy.context.temp_override(active_object=made[0][0], selected_editable_objects=[o for o, _ in made], object=made[0][0], selected_objects=[o for o, _ in made]):
        if len(made) > 1:
            bpy.ops.object.join()
    whole = made[0][0]
    whole.name = whole.data.name = recipe.get("name", "thing")
    whole.data.set_sharp_from_angle(angle=math.radians(38))
    grow = height
    whole.data.transform(Matrix.Scale(grow, 4))
    rig = None
    if recipe.get("bones"):
        frame = bpy.data.armatures.new("bones")
        rig = bpy.data.objects.new("bones", frame)
        bpy.context.collection.objects.link(rig)
        bpy.context.view_layer.objects.active = rig
        bpy.ops.object.mode_set(mode="EDIT")
        for name, about in {"root": {"at": [0, 0, 0]}, **recipe["bones"]}.items():
            b = frame.edit_bones.new(name)                     # every bone points up and is as long as a hand: its own axes are then those of the recipe
            b.head = Vector(about["at"]) * grow
            b.tail = b.head + Vector((0, 0.1 * grow, 0))
            b.roll = 0
        for name, about in recipe["bones"].items():
            frame.edit_bones[name].parent = frame.edit_bones[about.get("of") or "root"]
        bpy.ops.object.mode_set(mode="OBJECT")
        whole.parent = rig
        whole.modifiers.new("bones", "ARMATURE").object = rig
        animate(rig, recipe.get("moves", {}), grow)
    whole["found"] = found
    return whole, rig


def animate(rig, moves, grow):
    bpy.context.scene.render.fps = FPS
    rig.animation_data_create()
    for name, m in moves.items():
        action = bpy.data.actions.new(name)
        action.use_fake_user = True
        rig.animation_data.action = action
        long = max(round(m["seconds"] * FPS), 1)
        for bone in rig.pose.bones:
            bone.rotation_mode = "XYZ"
            bone.rotation_euler, bone.location, bone.scale = (0, 0, 0), (0, 0, 0), (1, 1, 1)
            for k in m.get("keys", {}).get(bone.name, [{"at": 0}, {"at": 1}]):
                bone.rotation_euler = [math.radians(x) for x in row(k.get("turn", [0, 0, 0]), 3, "turn", -3600, 3600)]
                bone.location = Vector(row(k.get("move", [0, 0, 0]), 3, "move")) * grow
                bone.scale = row(k.get("size", [1, 1, 1]), 3, "size", 0.001, 10)
                for what in ("rotation_euler", "location", "scale"):
                    bone.keyframe_insert(what, frame=k["at"] * long)
        action.use_frame_range, action.frame_start, action.frame_end, action.use_cyclic = True, 0, long, bool(m.get("loop"))
    rig.animation_data.action = None
    for bone in rig.pose.bones:
        bone.rotation_euler, bone.location, bone.scale = (0, 0, 0), (0, 0, 0), (1, 1, 1)


def run(recipe, look="smooth", to="", own=False):
    """Builds the thing in one look, says what code can see about it, and saves it as GLB when a path is given. own: each point says its colour's number."""
    read(recipe)
    if look not in LOOKS:
        raise No(f"The looks are {', '.join(LOOKS)}.")
    height = number(recipe.get("metres", 1.8), "metres", 0.1, 20)
    whole, rig = build(recipe, height, look, own)
    bpy.context.view_layer.update()
    mesh = whole.data
    mesh.calc_loop_triangles()
    low = [min(v.co[i] for v in mesh.vertices) / height for i in range(3)]
    high = [max(v.co[i] for v in mesh.vertices) / height for i in range(3)]
    facts = {"name": recipe.get("name", "thing"), "look": look, "size": [round(b - a, 3) for a, b in zip(low, high)], "triangles": len(mesh.loop_triangles),
             "bones": list(recipe.get("bones", {})), "moves": {n: m["seconds"] for n, m in recipe.get("moves", {}).items()}, "notes": list(whole["found"])}
    if to:
        unlit = glbfile.ready(mesh.materials)
        if rig:
            rig.animation_data.action = None
            bpy.context.scene.frame_set(0)
        bpy.ops.export_scene.gltf(filepath=os.path.abspath(to), export_format="GLB", export_yup=True, export_apply=False, export_animations=bool(recipe.get("moves")),
                                  export_animation_mode="ACTIONS", export_force_sampling=True, export_optimize_animation_size=True, export_attributes=own, export_texcoords=not own)
        glbfile.mark(to, unlit)
        slim.slim(to)
        glbfile.back(mesh.materials, unlit)
    return facts
