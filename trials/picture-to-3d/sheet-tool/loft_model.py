#!/usr/bin/env python3
"""Builds a low-poly figure from a sheet and a list of its parts. You read the parts off the views (grid.py), the script builds them, paints them from the views and measures.
  python3.13 loft_model.py PARTS.json OUT.glb [--tall 1.7] [--look picture|faces]
PARTS.json: {"views": {"front": "view_1.png", "left45": "view_2.png", "back": "view_3.png"}, "axis": 110, "parts": [ ... ]}
All numbers are pixels of the front view: x to the right, y down, z toward the viewer (0 = the middle of the body, below 0 behind). "axis": x of the middle.
A part is one of
  {"name": "torso", "sides": 10, "rings": [[y, xLeft, xRight, zBack, zFront], ...]}   from top to bottom, around each an ellipse. Without z: as deep as "deep" (1) times half the width
  {"name": "ear", "hull": [[x, y, z], ...]}                                           the skin over these points: ears, a nose, a toe, a tip of hair
  {"name": "cloth", "poly": [[x, y, z], ...], "thick": 4}                             a flat piece with that outline: cloth, a blade, a shield
For rings also: "power": 3 boxier, "turn": degrees the facets are turned, "along": "z" for a foot or a tail: rings are [z, xLeft, xRight, yTop, yBottom].
For each: "mirror": true adds the same on the other side of the axis. "colour": "#aa3322" paints it flat, "side": "#aa3322" only what no view looks straight at (hair, the flank of a coat),
"slant": 0.15 keeps the drawing on steeper faces (a face with eyes), 0.8 fills sooner. "alone": true paints a part as if nothing
stood before it (a face under locks of hair). "join": "hair" welds all parts of that name into one skin ("voxel": 3, px: how fine). Colour comes from the straight views (front, back, left, right);
"views": ["front", "left45"] names others for one part. Turned views (45) give the shape and, with --fit-depth, the depth.
--rows 20   prints for every 20th row where each picture and the model begin and end; "<<" marks rows that are far apart
--fit-depth solves the depth: each part is moved and stretched front to back until the turned views (45, 90) fit. Depth in the list then only has to be roughly right
--lit         let the game's lights shade it (as it comes it shows the colours of the drawing, unlit)
Out: OUT.glb, OUT.json and OUT_fit.png, the views with the model's outline: red = the picture has it and the model not, blue = the other way round.
Then compare.py OUT.glb LOOK.png. Needs Blender as a Python module (skill blender-python-models, step 1) and: pip install opencv-python-headless numpy pillow"""
import argparse, json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_model import angle, paint, place, save
import cv2, numpy as np
from PIL import Image


def ring(cx, cz, rx, rz, sides, power, turn):
    t = math.radians(turn) + 2 * math.pi * np.arange(sides) / sides; c, s = np.cos(t), np.sin(t)
    return cx + rx * np.sign(c) * np.abs(c) ** (2 / power), cz + rz * np.sign(s) * np.abs(s) ** (2 / power)


def outward(v, f):
    """Turned so that the outside looks out"""
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    return f[:, ::-1] if np.einsum("ij,ij->i", a, np.cross(b, c)).sum() < 0 else f


def loft(p, axis, foot):
    sides = int(p.get("sides", 8)); power = float(p.get("power", 2)); turn = float(p.get("turn", 180 / sides)); along = p.get("along", "y"); deep = float(p.get("deep", 1)); v = []
    for r in p["rings"]:
        if along == "z":
            z, xl, xr, yt, yb = r; x, y = ring((xl + xr) / 2, (yt + yb) / 2, max(0.5, (xr - xl) / 2), max(0.5, (yb - yt) / 2), sides, power, turn); v.append(np.stack([x - axis, foot - y, np.full(sides, z, float)], 1))
        else:
            y, xl, xr = r[:3]; half = max(0.5, (xr - xl) / 2); zb, zf = r[3:5] if len(r) > 3 else (-half * deep, half * deep); x, z = ring((xl + xr) / 2, (zb + zf) / 2, half, max(0.5, (zf - zb) / 2), sides, power, turn); v.append(np.stack([x - axis, np.full(sides, foot - y, float), z], 1))
    n = len(v); v = np.concatenate(v); v = np.r_[v, v[:sides].mean(0)[None], v[-sides:].mean(0)[None]]; top, low = n * sides, n * sides + 1; f = []
    for k in range(n - 1):
        for i in range(sides):
            a, b, c, d = k * sides + i, k * sides + (i + 1) % sides, (k + 1) * sides + i, (k + 1) * sides + (i + 1) % sides; f += [(a, c, d), (a, d, b)]
    for i in range(sides): f += [(top, i, (i + 1) % sides), (low, (n - 1) * sides + (i + 1) % sides, (n - 1) * sides + i)]
    f = np.array(f); return v, outward(v - v.mean(0), f)


def hull(p, axis, foot):
    import bpy, bmesh                                          # noqa: F401 (bpy makes bmesh importable)
    bm = bmesh.new(); vs = [bm.verts.new((x - axis, foot - y, z)) for x, y, z in p["hull"]]; got = bmesh.ops.convex_hull(bm, input=vs)
    inner = [g for g in got["geom_interior"] if isinstance(g, bmesh.types.BMVert)]; bmesh.ops.delete(bm, geom=inner, context="VERTS"); bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.verts.index_update()
    v = np.array([tuple(x.co) for x in bm.verts]); f = np.array([[x.index for x in face.verts] for face in bm.faces]); bm.free(); return v, outward(v - v.mean(0), f)


def poly(p, axis, foot):
    import bpy                                                 # noqa: F401
    from mathutils import Vector; from mathutils.geometry import tessellate_polygon
    pts = np.array([(x - axis, foot - y, z) for x, y, z in p["poly"]], float); n = len(pts); flat = tessellate_polygon([[Vector((x, y, 0)) for x, y, z in pts]]); half = float(p.get("thick", 4)) / 2
    v = np.r_[pts + [0, 0, half], pts - [0, 0, half]]; area = sum((pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1]) for i in range(n))
    f = []
    for a, b, c in flat:
        u, w = pts[b] - pts[a], pts[c] - pts[a]
        if u[0] * w[1] - u[1] * w[0] < 0: b, c = c, b
        f += [(a, b, c), (n + a, n + c, n + b)]
    for i in range(n):
        j = (i + 1) % n; a, b = (i, j) if area > 0 else (j, i); f += [(a, n + a, n + b), (a, n + b, b)]
    return v, np.array(f)


def geometry(parts, axis, foot):
    """Each part as points and triangles"""
    out = []
    for k, p in enumerate(parts):
        kind = "rings" if "rings" in p else "hull" if "hull" in p else "poly" if "poly" in p else sys.exit(f"part {p.get('name', k)}: it needs rings, hull or poly")
        v, f = {"rings": loft, "hull": hull, "poly": poly}[kind](p, axis, foot); out.append([(v, f)] + ([(v * [-1, 1, 1], f[:, ::-1])] if p.get("mirror") else []))
    return out


def together(made):
    verts, faces, owner, total = [], [], [], 0
    for k, both in enumerate(made):
        for v, f in both: verts.append(v); faces.append(f + total); owner += [k] * len(f); total += len(v)
    return np.concatenate(verts), np.concatenate(faces), np.array(owner)


def deeper(v, stretch, move):
    out = v.copy(); middle = v[:, 2].mean(); out[:, 2] = middle + (v[:, 2] - middle) * stretch + move; return out


def settle(verts, faces, v, foot):
    """A drawn view is often a little wider or narrower than the front one: once, stretch it to what fits"""
    turns = [v["a"] + d for d in range(-15, 16, 3)] if v["free"] else [v["a"]]; best = None
    for wide in ((1.0, 0.92, 0.96, 1.04, 1.08) if v["a"] % 180 == 0 else (1.0,)):
        got = {**v, "mask": cv2.resize(v["mask"].astype(np.uint8), None, fx=1 / wide, fy=1, interpolation=cv2.INTER_NEAREST) > 0}
        score, a, axis = fit(verts, faces, got, foot, turns)
        if best is None or score > best[0] + 0.002: best = (score, a, axis, wide, got["mask"])
    v["fit"], v["a"], v["axis"], v["wide"], v["mask"] = best; v["colour"] = cv2.resize(v["colour"], (v["mask"].shape[1], v["mask"].shape[0]), interpolation=cv2.INTER_LINEAR)


def solve_depth(made, views, foot, far=16):
    """How deep and how far to the front each part has to be, so that the turned views fit. Front and back say nothing about depth."""
    turned = [v for v in views if v["a"] % 180]
    if not turned: return made, None
    now = [[1.0, 0.0] for _ in made]
    def masks(k, s, d, v): return np.logical_or.reduce([shadow(deeper(p, s, d), f, v["a"], v["axis"], foot, v["mask"].shape) for p, f in made[k]])
    def score(all_, v): return (all_ & v["mask"]).sum() / max(1, (all_ | v["mask"]).sum())
    for stretch_step, move_step in ((1.3, 12), (1.15, 6), (1.07, 3)):
        for v in turned:                                            # the middle and the angle first, they move when the depth does
            vv, ff, _ = together([[(deeper(p, *now[k]), f) for p, f in both] for k, both in enumerate(made)]); _, v["a"], v["axis"] = fit(vv, ff, v, foot, [v["a"] + d for d in (-6, -3, 0, 3, 6)] if v["free"] else [v["a"]])
        parts = [[masks(k, *now[k], v) for k in range(len(made))] for v in turned]
        for k in range(len(made)):
            rest = [np.logical_or.reduce([m for j, m in enumerate(per) if j != k] + [np.zeros_like(per[0])]) for per in parts]; s0, d0 = now[k]; best = None
            for s in (s0 / stretch_step, s0, s0 * stretch_step):
                for d in (d0 - move_step, d0, d0 + move_step):
                    if not 0.7 <= s <= 1.35 or abs(d) > far: continue
                    mine = [masks(k, s, d, v) for v in turned]; cost = sum(1 - score(r | m, v) for r, m, v in zip(rest, mine, turned)) + 0.012 * (math.log(s) ** 2 + (d / 16) ** 2)
                    if best is None or cost < best[0]: best = (cost, s, d, mine)
            now[k] = [best[1], best[2]]
            for i, m in enumerate(best[3]): parts[i][k] = m
    return [[(deeper(p, *now[k]), f) for p, f in both] for k, both in enumerate(made)], now


def weld(made, parts, voxel=3.0):
    """Parts with the same "join" become one skin: no gaps, no seams where one sticks into another. Each triangle of it stays with the part it came from."""
    import bpy, bmesh                                          # noqa: F401
    groups = {}
    for k, p in enumerate(parts):
        if "join" in p: groups.setdefault(p["join"], []).append(k)
    for name, ks in groups.items():
        pieces = [(k, v, f) for k in ks for v, f in made[k]]; total = 0; verts, faces, middles, whose = [], [], [], []
        for k, v, f in pieces: verts += v.tolist(); faces += (f + total).tolist(); total += len(v); middles.append(v[f].mean(1)); whose += [k] * len(f)
        mesh = bpy.data.meshes.new(name); mesh.from_pydata(verts, [], faces); mesh.update(); ob = bpy.data.objects.new(name, mesh); bpy.context.scene.collection.objects.link(ob)
        ob.modifiers.new("skin", "REMESH"); ob.modifiers["skin"].mode = "VOXEL"; ob.modifiers["skin"].voxel_size = min(float(parts[k].get("voxel", voxel)) for k in ks)
        dense = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); ob.modifiers.clear(); ob.data = dense; m = ob.modifiers.new("less", "DECIMATE"); m.ratio = min(1.0, len(faces) * 1.2 / max(1, sum(len(q.vertices) - 2 for q in dense.polygons)))
        got = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); got.calc_loop_triangles()
        v = np.array([tuple(x.co) for x in got.vertices]); f = np.array([tuple(t.vertices) for t in got.loop_triangles]); middles = np.concatenate(middles); whose = np.array(whose); f = outward(v - v.mean(0), f)
        mid = v[f].mean(1); mine = whose[np.concatenate([((mid[i:i + 500, None] - middles[None]) ** 2).sum(2).argmin(1) for i in range(0, len(mid), 500)])]
        for k in ks: keep = f[mine == k]; used, inv = np.unique(keep, return_inverse=True); made[k] = [(v[used], inv.reshape(-1, 3))] if len(keep) else []
        bpy.data.objects.remove(ob)
    return made


def read_view(path):
    im = cv2.imread(path, cv2.IMREAD_UNCHANGED)
    if im is None or im.ndim < 3 or im.shape[2] < 4: sys.exit(f"{path}: I need a view with a see-through background (cut_sheet.py)")
    colour = im[:, :, :3][:, :, ::-1].copy(); solid = cv2.erode((im[:, :, 3] > 200).astype(np.uint8), np.ones((3, 3))) > 0          # the pale rim of the cut stays out
    near = cv2.distanceTransformWithLabels((~solid).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)[1]; names = np.zeros(near.max() + 1, np.int64); names[near[solid]] = np.flatnonzero(solid.ravel()); colour = colour.reshape(-1, 3)[names[near]].reshape(colour.shape)
    return {"mask": im[:, :, 3] > 127, "colour": colour, "k": 1.0, "pad": 0, "path": os.path.abspath(path)}


def shadow(verts, faces, a, axis, foot, shape, far=0):
    """The outline of the model as the view sees it, `far` px wider on each side so that it can be moved"""
    p, _ = place(verts, a, axis + far, foot); im = np.zeros((shape[0], shape[1] + 2 * far), np.uint8)
    for t in np.round(p[faces] * 8).astype(np.int32): cv2.fillConvexPoly(im, t, 1, shift=3)
    return im > 0


def fit(verts, faces, v, foot, turns):
    """The angle and the middle with which the model's outline fits this view best"""
    best = None; w = v["mask"].shape[1]; far = w
    for a in turns:
        s = shadow(verts, faces, a, w / 2, foot, v["mask"].shape, far)
        for shift in range(-w // 2, w // 2 + 1):
            part = s[:, far - shift: far - shift + w]; both = (part & v["mask"]).sum(); score = both / max(1, (part | v["mask"]).sum())
            if best is None or score > best[0]: best = (score, a, w / 2 + shift)
    return best


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); a.add_argument("parts"); a.add_argument("out"); a.add_argument("--tall", type=float); a.add_argument("--look", choices=["picture", "faces"], default="picture"); a.add_argument("--fit-depth", action="store_true"); a.add_argument("--lit", action="store_true"); a.add_argument("--rows", type=int); a = a.parse_args()
    spec = json.load(open(a.parts)); here = os.path.dirname(os.path.abspath(a.parts)); a.tall = a.tall or spec.get("tall", 1.7); a.smooth = bool(spec.get("smooth", False)); views = []
    for name, path in spec["views"].items(): v = read_view(os.path.join(here, path)); v.update(name=name, a=angle(name), free=angle(name) % 90 != 0); views.append(v)
    front = next((v for v in views if v["name"] == "front"), None) or sys.exit("views needs front"); foot = front["mask"].shape[0] - 1; axis = spec.get("axis", front["mask"].shape[1] / 2)
    made = geometry(spec["parts"], axis, foot); verts, faces, owner = together(made); front["axis"] = axis; depths = None
    for v in views:
        if v is not front: settle(verts, faces, v, foot)
    if a.fit_depth:
        made, depths = solve_depth(made, views, foot); verts, faces, owner = together(made)
    if any("join" in p for p in spec["parts"]): made = weld(made, spec["parts"]); verts, faces, owner = together(made)
    for v in views:
        if v is front: v["fit"] = float((shadow(verts, faces, 0, axis, foot, v["mask"].shape) & v["mask"]).sum() / max(1, (shadow(verts, faces, 0, axis, foot, v["mask"].shape) | v["mask"]).sum())); v["trust"] = 2.0; continue
        turns = [v["a"] + d for d in (-3, 0, 3)] if v["free"] else [v["a"]]; v["fit"], v["a"], v["axis"] = fit(verts, faces, v, foot, turns); v["trust"] = 1.5 if v["a"] == 180 else 0.7 if v["fit"] > 0.8 else 0.35
    normal = np.cross(verts[faces[:, 1]] - verts[faces[:, 0]], verts[faces[:, 2]] - verts[faces[:, 0]]); size = np.linalg.norm(normal, axis=1); keep = size > 1e-6; faces, owner, normal = faces[keep], owner[keep], normal[keep] / size[keep][:, None]
    other = [v for v in views if v["a"] % 180 and not any(abs(o["a"] + v["a"]) < 25 for o in views)]                          # the other side is its mirror, unless a view of it is there
    views = views + [{**v, "name": v["name"] + " mirrored", "a": -v["a"], "mask": v["mask"][:, ::-1], "colour": v["colour"][:, ::-1].copy(), "axis": v["mask"].shape[1] - 1 - v["axis"], "trust": v["trust"] * 0.8, "guess": True} for v in other]
    def takes(names): return [{**v, "trust": v["trust"] if (v["name"].split()[0] in names if names else v["a"] % 90 == 0) else 0.0} for v in views]      # colour from straight views: a turned picture never lies exactly on the body
    from_, colour, seen = paint(verts, faces, normal, takes(None), foot)
    for k, p in enumerate(spec["parts"]):                          # a part may name its own views
        if "views" not in p and not p.get("alone"): continue
        mine = owner == k
        if p.get("alone"): from_[mine], colour[mine], seen[mine] = paint(verts, faces[mine], normal[mine], takes(p.get("views")), foot)       # as if nothing hid it: the drawing shows the lock over the face, so does the model
        else: f2, c2, s2 = paint(verts, faces, normal, takes(p["views"]), foot); from_[mine], colour[mine], seen[mine] = f2[mine], c2[mine], s2[mine]
    middle = verts[faces].mean(1); steep = np.array([p.get("slant", spec.get("slant", 0.5)) for p in spec["parts"]]); weak = seen < steep[owner]; light = np.array([0.35, 0.65, 0.67]); light /= np.linalg.norm(light)
    for k, p in enumerate(spec["parts"]):                          # what no view looks straight at takes the colour of the nearest of its own part at that height: no patches from elsewhere
        mine, good = np.flatnonzero((owner == k) & weak), np.flatnonzero((owner == k) & ~weak)
        if len(good) < 4: good = np.flatnonzero((owner == k) & (seen > 0))
        if len(good) < 4: good = np.flatnonzero(~weak)
        front_of = np.clip(normal @ light, 0, 1)
        for i in mine:
            far = (((middle[good] - middle[i]) * [1, 4.0, 1]) ** 2).sum(1); colour[i] = np.median(colour[good[np.argsort(far)[:3]]], 0)
        for key, which in (("side", mine), ("colour", np.flatnonzero(owner == k))):
            if key in p: h = p[key].lstrip("#"); colour[which] = [int(h[i:i + 2], 16) for i in (0, 2, 4)]; mine = which; weak[which] = True
        colour[mine] = np.clip(colour[mine] * (0.84 + 0.18 * front_of[mine])[:, None], 0, 255)      # facets stay to be seen
    metres = verts * a.tall / foot; save(a, metres, faces, colour, views, from_, foot, fill=weak, px=verts)
    json.dump({"tall": a.tall, "triangles": len(faces), "fit": {v["name"]: round(v["fit"], 3) for v in views if "guess" not in v}, **({"depth": {spec["parts"][k].get("name", str(k)): [round(s, 2), round(d)] for k, (s, d) in enumerate(depths)}} if depths else {}), "views": [{"name": v["name"], "angle": v["a"], "picture": v["path"], "axis": v["axis"] / foot} for v in views if "guess" not in v]}, open(os.path.splitext(a.out)[0] + ".json", "w"), indent=1)
    views = [v for v in views if "guess" not in v]; sheets = []
    for v in views:                                                # where the outline differs from the picture
        s = shadow(verts, faces, v["a"], v["axis"], foot, v["mask"].shape); rgb = (v["colour"] * v["mask"][:, :, None] + 190 * ~v["mask"][:, :, None]).astype(np.uint8)
        rgb[v["mask"] & ~s] = (235, 40, 40); rgb[s & ~v["mask"]] = (30, 90, 235); edge = cv2.dilate(s.astype(np.uint8), np.ones((3, 3))) - s.astype(np.uint8); rgb[edge > 0] = (20, 20, 20); sheets.append(rgb)
    pad = 12; wide = sum(x.shape[1] + pad for x in sheets); out = np.full((max(x.shape[0] for x in sheets), wide, 3), 90, np.uint8); x = 0
    for s_ in sheets: out[: s_.shape[0], x: x + s_.shape[1]] = s_; x += s_.shape[1] + pad
    Image.fromarray(out).save(os.path.splitext(a.out)[0] + "_fit.png")
    if a.rows:                                                      # row by row: where the picture begins and ends, and where the model does
        for v in views:
            s = shadow(verts, faces, v["a"], v["axis"], foot, v["mask"].shape); print(f"{v['name']}: y: picture from-to / model from-to")
            for y in range(a.rows // 2, v["mask"].shape[0], a.rows):
                e = [(int(np.flatnonzero(m[y])[0]), int(np.flatnonzero(m[y])[-1])) if m[y].any() else None for m in (v["mask"], s)]
                if any(e): print(f"  {y:4}: " + " / ".join("-" if x is None else f"{x[0]}-{x[1]}" for x in e) + ("   <<" if None in e or max(abs(e[0][0] - e[1][0]), abs(e[0][1] - e[1][1])) > 0.03 * foot else ""))
    print(f"{a.out}: {len(faces)} triangles, {a.tall} m tall. The outline fits: " + ", ".join(f"{v['name']} {v['fit']:.0%}" + (f" (seen from {v['a']})" if v["a"] not in (0, 180) else "") for v in views) + f". LOOK: {os.path.splitext(a.out)[0]}_fit.png, then compare.py")


if __name__ == "__main__": main()
