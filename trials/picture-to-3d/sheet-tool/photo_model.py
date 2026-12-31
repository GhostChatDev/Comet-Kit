#!/usr/bin/env python3
"""A picture becomes a low-poly 3D model: TripoSR (an AI model that runs on your own computer, no graphics card needed) finds the shape,
then it is built as flat triangles, one clean colour each, coloured from your pictures.
  python3 photo_model.py PICTURE.png OUT.glb [--back BACK.png] [--view left=SIDE.png] [--tall 1.7]
--back, --view NAME=PNG  more pictures of the same figure: back, left (looks to the left edge), right, left45 ... They colour what the first cannot show
--turned left30          the first picture shows him turned that far (looks to the left edge: left), the model still faces +Z
--triangles 2500         fewer: coarser. --colours 22: the palette of the flat facets. --picture-from 2: flat colours everywhere (--detail 2 then cuts facets where the drawing has detail)
--soft                   not low-poly: smooth, with your picture laid on. --only-ai: what the AI alone made
A see-through PNG is used as it is, else the background is cut away (cut_sheet.py). Out: OUT.glb and OUT.json for compare.py.
Needs once:  pip install torch --index-url https://download.pytorch.org/whl/cpu
             pip install einops omegaconf huggingface-hub transformers trimesh PyMCubes opencv-python-headless numpy pillow
and Blender as a Python module (blender-python-models, step 1). The first run downloads the trained model (1.7 GB, MIT) from huggingface.co."""
import argparse, json, os, subprocess, sys, tempfile, time
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here)


def picture(path):
    """The figure alone, see-through around it, cut to its edges"""
    import numpy as np; from PIL import Image
    im = Image.open(path); rgba = np.array(im.convert("RGBA"))
    if rgba[:, :, 3].min() > 250:                                  # no see-through part: cut the background away
        from cut_sheet import cut
        rgb = rgba[:, :, :3].copy(); mask = cut(rgb)
        if mask.sum() < 500: sys.exit(f"{path}: I find no figure. A calm background works best, or give a see-through PNG")
        rgba[:, :, 3] = mask * 255
    ys, xs = np.nonzero(rgba[:, :, 3] > 127); return rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def ai(rgba, a):
    """TripoSR: points, triangles and a colour for each point, x to the front, z up"""
    import numpy as np, torch; from PIL import Image
    from tsr.system import TSR
    from tsr.utils import resize_foreground
    weights = a.weights or "stabilityai/TripoSR"; device = "cuda" if torch.cuda.is_available() else "cpu"
    model = TSR.from_pretrained(weights, config_name="config.yaml", weight_name="model.ckpt"); model.renderer.set_chunk_size(8192); model.to(device)
    im = np.array(resize_foreground(Image.fromarray(rgba), 0.85)).astype(np.float32) / 255; im = Image.fromarray(((im[:, :, :3] * im[:, :, 3:] + (1 - im[:, :, 3:]) * 0.5) * 255).astype(np.uint8))   # on grey, as it was trained
    with torch.no_grad(): code = model([im], device=device)
    mesh = model.extract_mesh(code, True, resolution=a.resolution)[0]
    return np.asarray(mesh.vertices, np.float32), np.asarray(mesh.faces, np.int64), np.asarray(mesh.visual.vertex_colors, np.uint8)[:, :3]


CAMERA, FIELD = 1.9, 40.0                                          # how TripoSR looks at its picture: from the front, this far, this wide (tsr/utils.py)


def through(p, turn, w, h):
    """Where a point lands in the cut picture (w x h), seen as TripoSR sees it: turn 0 from the front, 90 a view that looks left, 180 from behind. p: x right, y up, z front."""
    import numpy as np
    a = np.radians(turn); depth = CAMERA - (p[:, 0] * np.sin(a) + p[:, 2] * np.cos(a)); across = p[:, 0] * np.cos(a) - p[:, 2] * np.sin(a); f = 0.5 / np.tan(np.radians(FIELD) / 2); square = max(w, h) / 0.85
    return np.stack([(0.5 + f * across / depth) * square - (square - w) / 2, (0.5 - f * p[:, 1] / depth) * square - (square - h) / 2], 1), depth


def split(p, c, f, marked):
    """The marked triangles become four, their neighbours two or three: no cracks. Gives points, their colours, triangles and the triangle each came from"""
    import numpy as np
    cut_ = {tuple(sorted((int(f[k, i]), int(f[k, (i + 1) % 3])))) for k in np.flatnonzero(marked) for i in range(3)}; mid = {}; p, c = list(p), list(c); out, parent = [], []
    for e in cut_: mid[e] = len(p); p.append((p[e[0]] + p[e[1]]) / 2); c.append((c[e[0]] + c[e[1]]) / 2)
    for k, tri in enumerate(f.tolist()):
        m = [mid.get(tuple(sorted((tri[i], tri[(i + 1) % 3])))) for i in range(3)]; n = sum(x is not None for x in m)
        if n == 0: new = [tri]
        elif n == 3: new = [[tri[0], m[0], m[2]], [m[0], tri[1], m[1]], [m[2], m[1], tri[2]], [m[0], m[1], m[2]]]
        else:
            s = next(i for i in range(3) if m[i] is not None and m[(i + 2) % 3] is None); a_, b_, c_ = tri[s], tri[(s + 1) % 3], tri[(s + 2) % 3]; m1, m2 = m[s], m[(s + 1) % 3]
            new = [[a_, m1, c_], [m1, b_, c_]] if m2 is None else [[a_, m1, c_], [m1, b_, m2], [m1, m2, c_]]
        out += new; parent += [k] * len(new)
    return np.array(p), np.array(c), np.array(out), np.array(parent)


def facets(p, f, colour, chosen, seen, views, a):
    """The low-poly look: flat triangles, one colour each from a small palette, smaller ones only where the drawing has detail (face, belts, trim)"""
    import cv2, numpy as np
    spots = np.array([(i, j, 6 - i - j) for i in range(7) for j in range(7 - i)], float) / 6 * 0.86 + 0.14 / 3       # points inside a triangle
    def look(p, f):
        got = np.zeros((len(spots), len(f), 3)); has = chosen >= 0
        for n, view in enumerate(views):
            mine = has & (chosen == n)
            if not mine.any(): continue
            xy = through(p, view["turn"], *view["size"])[0] * view["scale"] + view["move"]
            at_ = np.einsum("sk,fkc->sfc", spots, xy[f[mine]]); h, w = view["mask"].shape
            got[:, mine] = view["colour"][np.clip(at_[:, :, 1].astype(int), 0, h - 1), np.clip(at_[:, :, 0].astype(int), 0, w - 1)]
        return got
    vc = colour.copy()
    for level in range(a.detail):
        got = look(p, f); spread = got.std(0).mean(1); area = np.linalg.norm(np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]), axis=1) / 2; tall = p[:, 1].max() - p[:, 1].min()
        head = p[f].mean(1)[:, 1] > p[:, 1].min() + 0.8 * tall
        marked = (chosen >= 0) & (spread > np.where(head, 16, 34)) & (area > (tall / 150) ** 2)
        if not marked.any(): break
        p, vc, f, parent = split(p, vc, f, marked); chosen, seen = chosen[parent], seen[parent]
    got = look(p, f); got[:, chosen < 0] = vc[f[chosen < 0]].mean(1)[None]
    def to_lab(x): return np.float32(cv2.cvtColor(np.clip(x, 0, 255).astype(np.uint8), cv2.COLOR_RGB2LAB) * np.float32([0.7, 1.4, 1.4]))
    lab = to_lab(got); some = lab.reshape(-1, 3)[::max(1, lab.shape[0] * lab.shape[1] // 40000)].copy(); cv2.setRNGSeed(7)
    _, _, centre = cv2.kmeans(some, min(a.colours, len(some)), None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 40, 0.3), 4, cv2.KMEANS_PP_CENTERS)
    votes = np.zeros((len(f), len(centre)))
    for s in range(len(spots)): np.add.at(votes, (np.arange(len(f)), ((lab[s][:, None] - centre[None]) ** 2).sum(2).argmin(1)), 1)
    label = votes.argmax(1); sides = {}
    for k, tri in enumerate(f.tolist()):
        for i_ in range(3): sides.setdefault(tuple(sorted((tri[i_], tri[(i_ + 1) % 3]))), []).append(k)
    near = [[] for _ in range(len(f))]
    for both in sides.values():
        for k in both: near[k] += [o for o in both if o != k]
    for turn in range(2):                                          # a facet that is unlike all around it takes the colour around it, unless most of it really is that colour
        new = label.copy()
        for k, others in enumerate(near):
            around = label[others]
            if len(around) >= 2 and label[k] not in around and votes[k, label[k]] < 0.75 * len(spots): vals, n = np.unique(around, return_counts=True); new[k] = vals[n.argmax()]
        label = new
    back = np.clip(centre / np.float32([0.7, 1.4, 1.4]), 0, 255).astype(np.uint8); face = cv2.cvtColor(back[None], cv2.COLOR_LAB2RGB)[0].astype(float)[label]
    normal = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]); normal /= np.maximum(np.linalg.norm(normal, axis=1), 1e-12)[:, None]; light = np.array([-0.35, 0.65, 0.68]); light /= np.linalg.norm(light); lit = np.clip(normal @ light, 0, 1)
    face *= np.where(chosen >= 0, 0.93 + 0.11 * lit, 0.80 + 0.30 * lit)[:, None]                          # what the drawing did not light gets its light here
    return p, f, np.clip(face, 0, 255).astype(np.uint8), chosen, seen


def silhouette(xy, f, shape):
    import cv2, numpy as np
    im = np.zeros(shape, np.uint8)
    for t in np.round(xy[f] * 8).astype(np.int32): cv2.fillConvexPoly(im, t, 1, shift=3)
    return im > 0


def lay(xy, f, mask):
    """Stretch and shift until the model's outline lies best on the picture's: the AI is never exactly the drawing"""
    import numpy as np
    middle = xy.mean(0); best = None; scale, move = 1.0, np.zeros(2)
    for step_s, step in ((0.04, mask.shape[0] * 0.03), (0.015, mask.shape[0] * 0.01), (0.006, 1.5)):
        s0, m0 = scale, move.copy()
        for s in (s0 - step_s, s0, s0 + step_s):
            for dx in (-2, -1, 0, 1, 2):
                for dy in (-2, -1, 0, 1, 2):
                    shift = m0 + [dx * step, dy * step]; got = silhouette((xy - middle) * s + middle + shift, f, mask.shape); score = (got & mask).sum() / max(1, (got | mask).sum())
                    if best is None or score > best: best, scale, move = score, s, shift
    return (xy - middle) * scale + middle + move, best


def finish(raw, a):
    """In Blender: crumbs away, the surface calmed, fewer triangles, feet at zero, the picture laid on what it shows"""
    from build_model import angle                                  # also finds Blender
    import bpy, bmesh, cv2, numpy as np
    from mathutils import kdtree
    from PIL import Image
    d = np.load(raw); v = d["v"][:, [1, 2, 0]].astype(float); f, c = d["f"], d["c"].astype(float)          # to x right, y up, z to the front
    root = np.arange(len(v)); e = np.r_[f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]                        # parts that hang together: what is tiny goes
    while True:
        low = np.minimum(root[e[:, 0]], root[e[:, 1]]); new = root.copy(); np.minimum.at(new, e[:, 0], low); np.minimum.at(new, e[:, 1], low); new = new[new]
        if (new == root).all(): break
        root = new
    area = np.bincount(root[f[:, 0]], weights=np.linalg.norm(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), axis=1), minlength=len(v)); f = f[area[root[f[:, 0]]] >= area.max() * 0.005]
    many = np.bincount(e[:, 0], minlength=len(v))[:, None]
    for step in (0.5, -0.53) * (4 if a.soft else 10):                                  # calm the steps of the grid without shrinking it
        around = np.stack([np.bincount(e[:, 0], weights=v[e[:, 1], k], minlength=len(v)) + np.bincount(e[:, 1], weights=v[e[:, 0], k], minlength=len(v)) for k in range(3)], 1) / np.maximum(many + np.bincount(e[:, 1], minlength=len(v))[:, None], 1)
        v = v + step * (around - v)
    used, inv = np.unique(f, return_inverse=True); v, c, f = v[used], c[used], inv.reshape(-1, 3)
    bpy.ops.wm.read_factory_settings(use_empty=True); mesh = bpy.data.meshes.new("figure"); mesh.from_pydata(v.tolist(), [], f.tolist()); mesh.update()
    ob = bpy.data.objects.new("figure", mesh); bpy.context.scene.collection.objects.link(ob)
    if len(mesh.polygons) > a.triangles:
        m = ob.modifiers.new("less", "DECIMATE"); m.ratio = a.triangles / len(mesh.polygons); m.use_collapse_triangulate = True
        mesh = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    mesh.calc_loop_triangles(); p = np.array([tuple(x.co) for x in mesh.vertices]); f = np.array([tuple(t.vertices) for t in mesh.loop_triangles])
    tree = kdtree.KDTree(len(v)); [tree.insert(q, i) for i, q in enumerate(v)]; tree.balance(); colour = c[np.array([tree.find(q)[1] for q in p])]
    normal = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]); size = np.linalg.norm(normal, axis=1); ok = size > 1e-12; f, normal = f[ok], normal[ok] / size[ok][:, None]; centre = p[f].mean(1)

    views, best, chosen = [], np.zeros(len(f)), np.full(len(f), -1); seen_colour = np.zeros((len(f), 3))
    turned = angle(a.turned); given = [(a.turned, turned, a.picture, 1.0)] + [(n_, angle(n_), path_, 1.0) for n_, _, path_ in (x.partition("=") for x in a.view)] + ([("back", 180, a.back, 1.0)] if a.back else [])
    given += [(n_ + " mirrored", -g, path_, 0.6) for n_, g, path_, _ in given if g % 180 and not any(abs(o + g) < 30 for _, o, _, _ in given)]
    for name, seen_from, path, trust in given:
        turn = seen_from - turned; rgba = picture(path)
        if name.endswith(" mirrored"): rgba = rgba[:, ::-1].copy()
        h, w = rgba.shape[:2]; mask = rgba[:, :, 3] > 127; solid = cv2.erode((rgba[:, :, 3] > 200).astype(np.uint8), np.ones((3, 3))) > 0
        near = cv2.distanceTransformWithLabels((~solid).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)[1]; names = np.zeros(near.max() + 1, np.int64); names[near[solid]] = np.flatnonzero(solid.ravel()); pic = rgba[:, :, :3].reshape(-1, 3)[names[near]].reshape(h, w, 3)
        xy, depth = through(p, turn, w, h)
        lo, hi = xy.min(0), xy.max(0); ys, xs = np.nonzero(mask); xy = (xy - (lo + hi) / 2) * ((ys.max() - ys.min()) / (hi[1] - lo[1])) + [(xs.max() + xs.min()) / 2, (ys.max() + ys.min()) / 2]      # first the same height and middle: the AI is often a little smaller
        start = xy.copy(); xy, fitted = lay(xy, f, mask)
        raw_ = through(p, turn, w, h)[0]; sa, sb = raw_ - raw_.mean(0), xy - xy.mean(0); scale = float((sa * sb).sum() / (sa * sa).sum()); move = xy.mean(0) - scale * raw_.mean(0)    # the same for any point later
        big = 3; front_most = np.zeros((h * big, w * big), np.int32); q = np.round(xy[f] * big * 8).astype(np.int32)
        eye = np.array([np.sin(np.radians(turn)), 0, np.cos(np.radians(turn))]) * CAMERA - centre; look = (normal * eye).sum(1) / np.linalg.norm(eye, axis=1)
        for i in np.argsort(-depth[f].mean(1)):
            if look[i] > 0.02: cv2.fillConvexPoly(front_most, q[i], int(i) + 1, shift=3)
        inside = cv2.resize(mask.astype(np.uint8), (w * big, h * big), interpolation=cv2.INTER_NEAREST) > 0; got = front_most[inside]; count = np.bincount(got, minlength=len(f) + 1)[1:]
        two = xy[f]; e1, e2 = two[:, 1] - two[:, 0], two[:, 2] - two[:, 0]; full = np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]) / 2 * big * big
        large = cv2.resize(pic, (w * big, h * big)); mean = np.stack([np.bincount(got, weights=large[inside][:, k], minlength=len(f) + 1)[1:] for k in range(3)], 1) / np.maximum(count, 1)[:, None]
        good = np.where(count > np.maximum(1, full * 0.35), np.clip(look, 0, 1) ** 2 * trust * (1.0 if turn == 0 else 0.85), 0); take = good > best; best[take], chosen[take], seen_colour[take] = good[take], len(views), mean[take]
        keep = os.path.abspath(os.path.splitext(a.out)[0] + f"_{name}.png"); Image.fromarray(rgba).save(keep)
        views.append({"name": name, "a": seen_from, "turn": turn, "size": (w, h), "mask": mask, "colour": pic, "xy": xy, "fit": fitted, "path": keep, "mirrored": name.endswith(" mirrored"), "scale": scale, "move": move})

    if (best > 0.6).sum() > 50:                                    # the AI's colours, made to match the drawing where both are known
        sure = best > 0.6; A = np.c_[colour[f[sure]].mean(1), np.ones(sure.sum())]; how = np.linalg.lstsq(A, seen_colour[sure], rcond=None)[0]; colour = np.clip(np.c_[colour, np.ones(len(colour))] @ how, 0, 255)
    drawn = best > 0.12                                            # seen within 70 degrees of straight on
    edge = {}
    for k, (i, j, m) in enumerate(f):
        for key in ((min(i, j), max(i, j)), (min(j, m), max(j, m)), (min(m, i), max(m, i))): edge.setdefault(key, []).append(k)
    pairs = np.array([p_[:2] for p_ in edge.values() if len(p_) > 1]); eyes = np.array([0, 0, CAMERA]) - p[f].mean(1); ahead = (normal * eyes).sum(1) / np.linalg.norm(eyes, axis=1)
    for turn in range(3):                                          # no single slivers of one kind inside the other
        near_drawn = np.bincount(pairs[:, 0], weights=drawn[pairs[:, 1]], minlength=len(f)) + np.bincount(pairs[:, 1], weights=drawn[pairs[:, 0]], minlength=len(f))
        more = ~drawn & (near_drawn >= 2) & (ahead > 0.05); chosen[more] = np.maximum(chosen[more], 0); drawn = (drawn | more) & ~((near_drawn == 0) & (chosen >= 0))
    if a.only_ai: drawn[:] = False

    if not a.soft:
        p, f, face, chosen, best = facets(p, f, colour, np.where(drawn, chosen, -1), best, views, a)
        # where a picture looks straight at a facet, the picture itself lies on it (it is drawn in facets already, and the face stays); elsewhere one flat colour
        sharp = (chosen >= 0) & (best > a.picture_from); kinds, which = np.unique(face, axis=0, return_inverse=True); which = which.reshape(-1); cell = 8
        tall = max(v_["colour"].shape[0] for v_ in views); wide = sum(v_["colour"].shape[1] for v_ in views); atlas = np.zeros((tall + cell, max(wide, cell * len(kinds)), 3), np.uint8); at = np.zeros((len(f), 3, 2)); x0 = 0
        for n, view in enumerate(views):
            h, w = view["colour"].shape[:2]; atlas[:h, x0:x0 + w] = view["colour"]; mine = sharp & (chosen == n)
            if mine.any(): at[mine] = np.clip(through(p, view["turn"], *view["size"])[0][f[mine]] * view["scale"] + view["move"], 0.5, [w - 1.5, h - 1.5]) + [x0, 0]
            x0 += w
        for n, k in enumerate(kinds): atlas[tall:, n * cell:(n + 1) * cell] = k
        at[~sharp, :, 0] = ((which[~sharp] + 0.5) * cell)[:, None]; at[~sharp, :, 1] = tall + cell / 2
        at = np.stack([at[:, :, 0] / atlas.shape[1], 1 - at[:, :, 1] / atlas.shape[0]], 2)
    else:
        # one picture for the whole model: the views side by side, and a small triangle of smooth colour for every face the views do not show well
        tile, plain = 8, np.flatnonzero(~drawn); tall = max(v_["colour"].shape[0] for v_ in views); wide = sum(v_["colour"].shape[1] for v_ in views); across = 96
        atlas = np.zeros((max(tall, tile * (len(plain) // across + 1)), wide + across * tile, 3), np.uint8); at = np.zeros((len(f), 3, 2)); x0 = 0
        for n, view in enumerate(views):
            h, w = view["colour"].shape[:2]; atlas[:h, x0:x0 + w] = view["colour"]; mine = drawn & (chosen == n); at[mine] = np.clip(view["xy"][f[mine]], 0.5, [w - 1.5, h - 1.5]) + [x0, 0]; x0 += w
        j, i = np.mgrid[0:tile, 0:tile] / (tile - 1); share = np.stack([np.clip(1 - i - j, 0, 1), i, j], -1); share /= share.sum(-1, keepdims=True)
        for n, k in enumerate(plain):
            cx, cy = wide + n % across * tile, n // across * tile; atlas[cy:cy + tile, cx:cx + tile] = np.clip(share @ colour[f[k]], 0, 255); at[k] = [[cx + 0.5, cy + 0.5], [cx + tile - 0.5, cy + 0.5], [cx + 0.5, cy + tile - 0.5]]
        at = np.stack([at[:, :, 0] / atlas.shape[1], 1 - at[:, :, 1] / atlas.shape[0]], 2)

    q_ = np.radians(angle(a.turned)); p = p @ np.array([[np.cos(q_), 0, -np.sin(q_)], [0, 1, 0], [np.sin(q_), 0, np.cos(q_)]])          # his front to +Z, however he stood in the picture
    lo, hi = p.min(0), p.max(0); p = (p - [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]) * (a.tall / (hi[1] - lo[1]))
    bpy.ops.wm.read_factory_settings(use_empty=True); mesh = bpy.data.meshes.new("figure"); mesh.from_pydata([(x, -z, y) for x, y, z in p], [], f.tolist()); mesh.update()
    ob = bpy.data.objects.new("figure", mesh); bpy.context.scene.collection.objects.link(ob); mesh.uv_layers.new(name="UVMap").data.foreach_set("uv", at.astype(np.float32).ravel())
    for poly_ in mesh.polygons: poly_.use_smooth = a.soft and not a.flat
    mat = bpy.data.materials.new("figure"); mat.use_nodes = True; nodes = mat.node_tree.nodes; im = bpy.data.images.new("figure", atlas.shape[1], atlas.shape[0]); im.pixels.foreach_set((np.dstack([atlas[::-1], np.full(atlas.shape[:2], 255, np.uint8)]) / 255).astype(np.float32).ravel()); im.pack()
    tex = nodes.new("ShaderNodeTexImage"); tex.image = im; nodes.remove(next(n_ for n_ in nodes if n_.type == "BSDF_PRINCIPLED")); mat.node_tree.links.new(tex.outputs["Color"], nodes["Material Output"].inputs["Surface"]); mesh.materials.append(mat)
    bpy.ops.export_scene.gltf(filepath=os.path.abspath(a.out), export_format="GLB", export_yup=True)
    deep = float(p[:, 2].max() - p[:, 2].min())
    json.dump({"tall": a.tall, "triangles": len(f), "fit": {w_["name"]: round(float(w_["fit"]), 3) for w_ in views}, "views": [{"name": w_["name"], "angle": w_["a"], "picture": w_["path"]} for w_ in views if not w_["mirrored"]]}, open(os.path.splitext(a.out)[0] + ".json", "w"), indent=1)
    print(f"{a.out}: {len(f)} triangles, {a.tall} m tall, {deep:.2f} m deep. The outline fits: " + ", ".join(f"{w_['name']} {w_['fit']:.0%}" for w_ in views if not w_["mirrored"]) + ". Now LOOK: compare.py")


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); a.add_argument("picture"); a.add_argument("out"); a.add_argument("--back"); a.add_argument("--tall", type=float, default=1.7)
    a.add_argument("--triangles", type=int); a.add_argument("--view", action="append", default=[]); a.add_argument("--turned", default="front"); a.add_argument("--soft", action="store_true"); a.add_argument("--detail", type=int, default=0); a.add_argument("--picture-from", type=float, default=0.3); a.add_argument("--colours", type=int, default=22); a.add_argument("--resolution", type=int, default=256); a.add_argument("--weights"); a.add_argument("--only-ai", action="store_true"); a.add_argument("--flat", action="store_true"); a.add_argument("--finish", help=argparse.SUPPRESS); a = a.parse_args()
    a.triangles = a.triangles or (9000 if a.soft else 2500)
    if a.finish: return finish(a.finish, a)
    for path in (a.picture, a.back, *[x.partition("=")[2] for x in a.view]):
        if path and not os.path.exists(path): sys.exit(f"There is no file {path}")
    try: import numpy as np, torch, transformers, einops, omegaconf, mcubes, trimesh      # noqa: F401
    except ImportError as e: sys.exit(f"Missing: {e.name}. See the top of this file for the two pip lines")
    start = time.time(); v, f, c = ai(picture(a.picture), a)
    with tempfile.TemporaryDirectory() as tmp:                     # Blender runs in its own process, apart from the AI
        raw = os.path.join(tmp, "raw.npz"); np.savez(raw, v=v, f=f, c=c)
        print(f"The AI made {len(f)} triangles in {time.time() - start:.0f} s", flush=True)
        r = subprocess.run([sys.executable, "-W", "ignore", os.path.abspath(__file__), *sys.argv[1:], "--finish", raw]); sys.exit(r.returncode)


if __name__ == "__main__": main()
