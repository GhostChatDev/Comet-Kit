#!/usr/bin/env python3
"""Shows a model beside the pictures it was made from, from the same sides, so that you can judge it.
  python3.13 compare.py MODEL.glb OUT.png [front=view_1.png left45=view_2.png ...] [--clay] [--height 420]
Beside a model of build_model.py lies MODEL.json, then the views are known. For a model from an AI name them; it has to look along +Z.
Names without a picture (front left back) only show the model from there: that makes a sheet out of a model you have.
Upper row: the pictures. Below: the model from there. Right of it: sides that nobody drew, there the faults are. --clay: once more without colours."""
import argparse, contextlib, glob, json, math, os, re, sys, tempfile
for place in [os.environ.get("BLENDER_PATH", ""), *glob.glob(os.path.expanduser("~/.local/share/remi-tools/blender-*"))]:
    if place and place not in sys.path: sys.path.insert(0, place)
import bpy, numpy as np
from mathutils import Vector
from PIL import Image, ImageDraw


@contextlib.contextmanager
def quiet():
    keep = os.dup(1); null = os.open(os.devnull, os.O_WRONLY); os.dup2(null, 1)
    try: yield
    finally: sys.stdout.flush(); os.dup2(keep, 1); os.close(null)


def angle(name):
    m = re.fullmatch(r"(front|back|left|right)(\d+)?", name) or sys.exit(f"I do not know the view \"{name}\""); return {"front": 0, "back": 180}.get(m[1], (1 if m[1] == "left" else -1) * int(m[2] or 90))


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); a.add_argument("model"); a.add_argument("out"); a.add_argument("views", nargs="*"); a.add_argument("--clay", action="store_true"); a.add_argument("--height", type=int, default=420); a = a.parse_args(); beside = os.path.splitext(a.model)[0] + ".json"
    views = [(w.partition("=")[0], angle(w.partition("=")[0]), w.partition("=")[2] or None) for w in a.views] or ([(v["name"], v["angle"], v["picture"]) for v in json.load(open(beside))["views"]] if os.path.exists(beside) else [("front", 0, None)])
    more = [(n, g, None) for n, g in (("left45", 45), ("left", 90), ("right45", -45), ("right", -90), ("back", 180), ("left135", 135)) if any(v[2] for v in views) and all(abs((g - v[1] + 180) % 360 - 180) > 25 for v in views)][:4]
    with quiet(): bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=os.path.abspath(a.model))
    s = bpy.context.scene; obs = [o for o in bpy.context.view_layer.objects if o.type == "MESH"]; p = np.array([tuple(o.matrix_world @ Vector(c)) for o in obs for c in o.bound_box]); lo, hi = p.min(0), p.max(0); mid = (lo + hi) / 2; tall = hi[2] - lo[2]; wide = 2 * max(np.abs(p[:, :2] - mid[:2]).max(), tall * 0.2) * 1.45; h = a.height; w = int(h * 1.08 * wide / (tall * 1.08))
    s.render.engine = "CYCLES"; s.cycles.samples = 48; s.cycles.use_denoising = False; s.cycles.device = "CPU"; s.render.film_transparent = True; s.render.resolution_x, s.render.resolution_y = w, int(h * 1.08); s.view_settings.view_transform = "Standard"
    world = bpy.data.worlds.new("w"); s.world = world; world.use_nodes = True; world.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1); world.node_tree.nodes["Background"].inputs[1].default_value = 0.75
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); s.collection.objects.link(cam); s.camera = cam; cam.data.type = "ORTHO"; cam.data.ortho_scale = max(wide, tall * 1.08); sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN")); s.collection.objects.link(sun); sun.data.energy = 1.1
    rows = [False] + ([True] if a.clay else []); sheet = Image.new("RGB", (w * len(views + more), (len(rows) + 1) * (int(h * 1.08) + 26)), (52, 58, 70)); pen = ImageDraw.Draw(sheet); clay = bpy.data.materials.new("clay"); clay.use_nodes = True; clay.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.62, 0.6, 0.57, 1); clay.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 1
    for i, (name, turn, path) in enumerate(views + more):
        pen.text((i * w + 8, 5), name + ("" if path or i < len(views) else ": nobody drew it"), fill=(225, 230, 240), font_size=15)
        if path: im = Image.open(path).convert("RGBA"); im = im.crop(im.getbbox()); im = im.resize((round(im.width * h / im.height), h), Image.LANCZOS); im = im.crop((max(0, (im.width - w) // 2), 0, min(im.width, (im.width + w) // 2), h)); sheet.paste(im, (i * w + (w - im.width) // 2, 26 + int(h * 0.04)), im)
        t = math.radians(turn); way = Vector((math.sin(t), -math.cos(t), 0)); cam.location = Vector(mid) + way * 20; cam.rotation_euler = (-way).to_track_quat("-Z", "Y").to_euler(); light = way + Vector((way.y * 0.6, -way.x * 0.6, 0.9)); sun.rotation_euler = (-light).to_track_quat("-Z", "Y").to_euler()
        for k, grey in enumerate(rows):
            s.view_layers[0].material_override = clay if grey else None
            with tempfile.TemporaryDirectory() as d, quiet(): s.render.filepath = os.path.join(d, "a.png"); bpy.ops.render.render(write_still=True); im = Image.open(s.render.filepath).convert("RGBA"); im.load()
            sheet.paste(im, (i * w, (k + 1) * (int(h * 1.08) + 26)), im)
    sheet.save(a.out); print(f"{a.out}: above the pictures, below the model. LOOK first at the sides that nobody drew")


if __name__ == "__main__": main()
