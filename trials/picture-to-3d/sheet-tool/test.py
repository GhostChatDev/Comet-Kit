#!/usr/bin/env python3
"""Tests picture-to-3d: python3.13 scripts/picture-to-3d-test.py
A drawn sheet is cut; a ball and a figure whose measures are known are built (the figure's depth is found from a turned view); a heavy model is made light. Needs bpy, opencv, numpy, pillow."""
import json, os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
root = tool = os.path.dirname(os.path.abspath(__file__))
place = os.environ.get("BLENDER_PATH") or os.path.expanduser("~/.local/share/remi-tools/blender-5.3.1")
if subprocess.run([sys.executable, "-c", f"import sys; sys.path.insert(0, {place!r}); import bpy, cv2, numpy, PIL"], capture_output=True).returncode: print("NOT CHECKED: picture-to-3d needs Blender as a Python module, opencv, numpy and pillow"); sys.exit(0)
from PIL import Image, ImageDraw
tmp = tempfile.mkdtemp(prefix="p3d-"); at = lambda f: os.path.join(tmp, f); env = dict(os.environ, BLENDER_PATH=place)


def run(script, *args, code=0):
    r = subprocess.run([sys.executable, "-W", "ignore", os.path.join(tool, script), *args], capture_output=True, text=True, cwd=tmp, env=env, timeout=170); assert "Traceback" not in r.stderr, r.stderr[-2000:]
    assert bool(r.returncode) == bool(code), f"{script} {args}: {r.returncode}\n{r.stdout[-800:]}{r.stderr[-800:]}"; return r.stdout + r.stderr


FACTS = """
import sys, json; sys.path.insert(0, sys.argv[1]); import bpy, numpy as np
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=sys.argv[2]); o = [o for o in bpy.data.objects if o.type == "MESH"][0]; m = o.data; p = np.array([tuple(o.matrix_world @ v.co) for v in m.vertices])
im = next(i for i in bpy.data.images if i.size[0]); w, h = im.size; px = np.array(im.pixels[:]).reshape(h, w, 4); uv = m.uv_layers.active.data; got = {}
for f in m.polygons:
    n = o.matrix_world.to_3x3() @ f.normal; c = o.matrix_world @ f.center
    if n.y < -0.8:                                       # looks to the front
        u = np.mean([tuple(uv[i].uv) for i in f.loop_indices], 0); col = px[int(u[1] % 1 * h), int(u[0] % 1 * w), :3]; got.setdefault("top" if c.z > 1.4 else "middle" if 0.7 < c.z < 1.2 else "other", []).append(col.tolist())
print("FACTS" + json.dumps(dict(tris=sum(len(f.vertices) - 2 for f in m.polygons), low=p.min(0).tolist(), high=p.max(0).tolist(), colours={k: np.median(v, 0).tolist() for k, v in got.items()})))
"""
def facts(path):
    r = subprocess.run([sys.executable, "-c", FACTS, place, at(path)], capture_output=True, text=True, timeout=120); assert "FACTS" in r.stdout, r.stderr[-1500:]; return json.loads(r.stdout.split("FACTS")[1].split("\n")[0])


def figure(wide, head, body, legs, x, d):
    """Draws the known figure: head, body, two legs. x: where its middle is; wide: the half widths that this view sees"""
    d.ellipse([x - wide[0], 10, x + wide[0], 90], fill=head); d.rectangle([x - wide[1], 90, x + wide[1], 230], fill=body)
    for side in (-1, 1): d.rectangle([x + side * legs[0] - legs[1], 230, x + side * legs[0] + legs[1], 390], fill=(60, 60, 70, 255))


# a sheet with three figures on a background that gets darker downwards, and a small letter that is no figure
sheet = Image.new("RGB", (720, 420)); d = ImageDraw.Draw(sheet)
for y in range(420): d.line([(0, y), (720, y)], fill=(228 - y // 12, 230 - y // 12, 236 - y // 12))
for x in (120, 360, 600): figure((40, 55), (40, 90, 200), (190, 50, 40), (28, 16), x, d)
d.rectangle([230, 20, 246, 36], fill=(20, 20, 20)); sheet.save(at("sheet.png"))
said = run("cut_sheet.py", "sheet.png", "v"); assert "3 views" in said, said
for i in (1, 2, 3):
    a = Image.open(at(f"v/view_{i}.png")).getchannel("A"); assert abs(a.height - 381) <= 3 and abs(a.width - 111) <= 3, a.size
empty = Image.new("RGB", (300, 300), (210, 210, 215)); empty.save(at("empty.png")); assert "no figure" in run("cut_sheet.py", "empty.png", "e", code=1)

# a ball: as deep as wide, on the ground, no more triangles than asked
ball = Image.new("RGBA", (200, 200), (0, 0, 0, 0)); ImageDraw.Draw(ball).ellipse([2, 2, 197, 197], fill=(200, 120, 40, 255)); ball.save(at("ball.png"))
said = run("build_model.py", "ball.glb", "front=ball.png", "--kind", "thing", "--tall", "1", "--triangles", "800"); f = facts("ball.glb")
wide, deep, tall = (f["high"][i] - f["low"][i] for i in range(3)); assert abs(tall - 1) < 0.03 and abs(wide - 1) < 0.04 and 0.8 < deep < 1.15 and abs(f["low"][2]) < 0.01 and 300 < f["tris"] <= 960, (wide, deep, tall, f["tris"])

# the figure from its parts: the depth in the list is far too thin, the view from the side says how deep it is
front = Image.new("RGBA", (112, 400), (0, 0, 0, 0)); d = ImageDraw.Draw(front); figure((40, 55), (40, 90, 200, 255), (190, 50, 40, 255), (28, 16), 56, d); front.crop((0, 0, 112, 391)).save(at("front.png"))
side = Image.new("RGBA", (112, 400), (0, 0, 0, 0)); d = ImageDraw.Draw(side); d.ellipse([16, 10, 96, 90], fill=(40, 90, 200, 255)); d.rectangle([24, 90, 88, 230], fill=(190, 50, 40, 255)); d.rectangle([40, 230, 72, 390], fill=(60, 60, 70, 255)); side.crop((0, 0, 112, 391)).save(at("side.png"))
parts = {"tall": 1.6, "views": {"front": "front.png", "left": "side.png"}, "axis": 56, "parts": [
    {"name": "head", "sides": 12, "rings": [[10, 44, 68, -8, 8], [24, 22, 90, -20, 20], [50, 16, 96, -28, 28], [76, 22, 90, -20, 20], [90, 44, 68, -8, 8]]},
    {"name": "body", "sides": 8, "power": 6, "rings": [[90, 1, 111, -22, 22], [230, 1, 111, -22, 22]]},
    {"name": "leg", "sides": 8, "power": 6, "mirror": True, "rings": [[230, 12, 44, -12, 12], [390, 12, 44, -12, 12]]}]}
json.dump(parts, open(at("parts.json"), "w"))
said = run("loft_model.py", "parts.json", "fig.glb", "--fit-depth", "--rows", "40"); info = json.load(open(at("fig.json"))); f = facts("fig.glb")
assert info["fit"]["front"] > 0.93 and info["fit"]["left"] > 0.85, (info["fit"], said[-600:])
assert info["depth"]["body"][0] > 1.15 and "front: y:" in said, info["depth"]                       # it found that the body is deeper than listed
assert abs(f["high"][2] - f["low"][2] - 1.56) < 0.03 and abs(f["low"][2]) < 0.01, f
top, middle = f["colours"]["top"], f["colours"]["middle"]; assert top[2] > 0.6 > top[0] and middle[0] > 0.6 > middle[2], (top, middle)     # blue head, red body
assert os.path.exists(at("fig_fit.png")); run("compare.py", "fig.glb", "look.png", "--height", "160"); assert Image.open(at("look.png")).width > 300
json.dump({"views": {"front": "sheet.png"}, "parts": parts["parts"]}, open(at("bad.json"), "w")); assert "see-through" in run("loft_model.py", "bad.json", "x.glb", code=1)
said = run("grid.py", "g.png", "front.png", "--edges", "100"); assert "150: 1-111" in said, said

# a heavy model with a crumb beside it: fewer triangles, the crumb gone, the right height
MAKE = "import sys; sys.path.insert(0, sys.argv[1]); import bpy; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5, radius=3, location=(0, 0, 9)); bpy.ops.mesh.primitive_cube_add(size=0.05, location=(5, 0, 9)); bpy.ops.export_scene.gltf(filepath=sys.argv[2], export_format='GLB')"
subprocess.run([sys.executable, "-c", MAKE, place, at("heavy.glb")], capture_output=True, check=True, timeout=120)
said = run("clean_model.py", "heavy.glb", "light.glb", "--triangles", "500", "--tall", "2"); assert "1 crumbs" in said, said
run("clean_model.py", "heavy.glb", "faces.glb", "--triangles", "500", "--tall", "2", "--look", "faces"); f = facts("faces.glb")
assert f["tris"] <= 520 and abs(f["high"][2] - 2) < 0.03 and abs(f["low"][2]) < 0.01 and f["high"][0] - f["low"][0] < 2.3, f
assert "no file" in run("clean_model.py", "nothing.glb", "x.glb", code=1)
# photo_model: the part after the AI, on a shape we make ourselves (a tall egg as TripoSR would give it, with a crumb beside it). The AI itself needs torch and a 1.7 GB model: tried by hand
import numpy as np
def ball(centre, radius, n):
    th, ph = np.meshgrid(np.linspace(0, np.pi, n), np.linspace(0, 2 * np.pi, 2 * n, endpoint=False), indexing="ij"); v = np.stack([np.sin(th) * np.cos(ph), np.sin(th) * np.sin(ph), np.cos(th)], -1).reshape(-1, 3) * radius + centre
    i = lambda a, b: a * 2 * n + b % (2 * n); f = [t_ for a in range(n - 1) for b in range(2 * n) for t_ in ((i(a, b), i(a + 1, b), i(a + 1, b + 1)), (i(a, b), i(a + 1, b + 1), i(a, b + 1)))]; return v, np.array(f)
v, f = ball((0, 0, 0), np.array([0.2, 0.2, 0.4]), 40); v2, f2 = ball((0, 0.45, 0), 0.01, 6); v, f = np.r_[v, v2], np.r_[f, f2 + len(v)]
np.savez(at("raw.npz"), v=v.astype(np.float32), f=f, c=np.tile(np.uint8([40, 160, 60]), (len(v), 1)))
egg = Image.new("RGBA", (140, 260), (0, 0, 0, 0)); ImageDraw.Draw(egg).ellipse([10, 10, 129, 249], fill=(210, 40, 30, 255)); egg.save(at("egg.png"))
said = run("photo_model.py", "egg.png", "egg.glb", "--finish", "raw.npz", "--tall", "1", "--triangles", "1200"); info = json.load(open(at("egg.json"))); f = facts("egg.glb")
assert info["fit"]["front"] > 0.95 and f["tris"] <= 1210 and abs(f["high"][2] - 1) < 0.02 and abs(f["low"][2]) < 0.01 and f["high"][0] - f["low"][0] < 0.6, (info, f)      # the crumb is gone
assert f["colours"]["middle"][0] > 0.6 > f["colours"]["middle"][1], f["colours"]                       # the picture lies on the front: red, not the AI's green
assert "no file" in run("photo_model.py", "nothing.png", "x.glb", code=1)
print("PASS: a sheet is cut into three figures, a ball and a figure of known parts are built to measure (the depth found from the side, the colours in place), a heavy model is made light, the picture is laid on a shape as after the AI")
