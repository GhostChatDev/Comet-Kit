#!/usr/bin/env python3
"""Builds a low-poly 3D model from the views that cut_sheet.py cut out. No AI, no internet: the outline gives the shape, the side gives the depth, the pictures give the colours.
  python3.13 build_model.py OUT.glb front=view_1.png left45=view_2.png back=view_3.png [--tall 1.7] [--triangles 2500] [--look faces]
Views, by what you SEE: front, back, left (looks to the left edge of the picture), right, and turns between: left45, right30, left135 (from behind).
front is needed. A side (left or right) gives the true depth; left45 gives a good guess; with front alone every part becomes as deep as it is wide.
--look picture  the drawing itself lies on the model as a texture (as it comes)
--look faces    one colour for each triangle: for things and far figures, small faces get lost
--kind thing    no person: a barrel, a rock, a fruit. As deep as it is wide. (figure: somebody who stands, with feet to the front)
--flat 0.075    a body is at most this part of its height deep, to the front and to the back
--smooth        round shading instead of facets
--lit           let the lights of the game shade it. As it comes it is "unlit": it shows the colours of the drawing, which has its light already
Writes OUT.glb (feet at zero, looks along +Z as glTF wants it) and OUT.json (how well each view fits). Then LOOK: compare.py
Needs Blender as a Python module (skill blender-python-models, step 1) and: pip install opencv-python-headless numpy pillow"""
import argparse, glob, json, math, os, re, sys
for place in [os.environ.get("BLENDER_PATH", ""), *glob.glob(os.path.expanduser("~/.local/share/remi-tools/blender-*"))]:
    if place and place not in sys.path: sys.path.insert(0, place)
try: import cv2, numpy as np
except ImportError as e: sys.exit(f"Missing: {e.name}. pip install opencv-python-headless numpy pillow")
ROWS = 300                                              # the height of the figure in points while we measure


def read(path):
    im = cv2.imread(path, cv2.IMREAD_UNCHANGED)
    if im is None: sys.exit(f"I cannot read {path}")
    if im.ndim < 3 or im.shape[2] < 4: sys.exit(f"{path} has no see-through background. Cut it first: cut_sheet.py")
    ys, xs = np.nonzero(im[:, :, 3] > 127); im = im[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; k = (ROWS - 1) / im.shape[0]; pad = 6
    small = cv2.resize(im[:, :, 3], (max(1, round(im.shape[1] * k)), ROWS - 1), interpolation=cv2.INTER_AREA); mask = np.zeros((ROWS + 2 * pad, small.shape[1] + 2 * pad), np.uint8); mask[pad:pad + small.shape[0], pad:-pad] = small > 127
    colour = im[:, :, :3][:, :, ::-1].copy(); solid = cv2.erode((im[:, :, 3] > 200).astype(np.uint8), np.ones((3, 3))) > 0   # the colour of the inside runs on over the edge, so no background shines through
    near = cv2.distanceTransformWithLabels((~solid).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)[1]; names = np.zeros(near.max() + 1, np.int64); names[near[solid]] = np.flatnonzero(solid.ravel()); colour = colour.reshape(-1, 3)[names[near]].reshape(colour.shape)
    return {"mask": mask, "colour": colour, "k": k, "pad": pad}


def angle(name):
    m = re.fullmatch(r"(front|back|left|right)(\d+)?", name)
    if not m: sys.exit(f"I do not know the view \"{name}\": front, back, left, right, or left45")
    return {"front": 0, "back": 180}.get(m[1], (1 if m[1] == "left" else -1) * int(m[2] or 90))


def swell(mask):
    """How far each point stands out: round like a balloon. An arm becomes a tube, a head a ball."""
    u = np.zeros(mask.shape, np.float32); inside = mask > 0; sizes = [(4, 400), (2, 300), (1, 200)]
    for k, turns in sizes:
        m = cv2.resize(mask, None, fx=1 / k, fy=1 / k, interpolation=cv2.INTER_NEAREST) > 0; v = cv2.resize(u, (m.shape[1], m.shape[0])) / (k * k)
        for _ in range(turns): v = np.where(m, (cv2.blur(v, (3, 3), borderType=cv2.BORDER_CONSTANT) * 9 - v) / 8 + 0.75, 0).astype(np.float32)
        u = cv2.resize(v, (mask.shape[1], mask.shape[0])) * (k * k)
    return np.sqrt(np.maximum(u, 0)) * inside


def trunk(mask, part):
    """The body without what is thin and stands off: a sword, a staff, a hand held out. Feet and head stay."""
    r = max(1, round(ROWS * part)); core = cv2.morphologyEx(mask, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))); core = cv2.dilate(core, np.ones((5, 5))) & mask; n, lab, stat, _ = cv2.connectedComponentsWithStats(core)
    if n < 2: return mask
    big = 1 + int(np.argmax(stat[1:, 4])); out = (lab == big).astype(np.uint8); low = int(np.flatnonzero(out.any(1))[-1]); legs = mask.copy(); legs[: low - 2] = 0; col = np.flatnonzero(out.any(0)); legs[:, : col[0]] = 0; legs[:, col[-1]:] = 0; return out | legs


def ends(mask):
    """The first and last point of the figure in each row, NaN where it is empty"""
    any_ = mask.any(1); w = mask.shape[1]; return np.where(any_, mask.argmax(1), np.nan), np.where(any_, w - 1 - mask[:, ::-1].argmax(1), np.nan)


def calm(a, wide):
    """Without leaps from row to row"""
    a = np.asarray(a, np.float64); ok = np.isfinite(a); a = np.interp(np.arange(len(a)), np.flatnonzero(ok), a[ok]) if ok.any() else np.ones(len(a)); p = wide // 2
    b = np.pad(a, p, mode="edge"); b = np.median(np.lib.stride_tricks.sliding_window_view(b, 2 * p + 1), 1); return cv2.GaussianBlur(b[:, None], (1, 2 * p + 1), 0)[:, 0]


def usual(rows, side, foot):
    """What a standing person looks like from the side, when nobody drew it: feet to the front, a round back of the head, hips to the back."""
    up = (foot - np.arange(rows)) / (ROWS - 1); at = [(-0.1, 3.0), (0.03, 3.0), (0.075, 1.0), (0.45, 1.0), (0.6, 0.85), (0.72, 1.1), (0.83, 0.85), (0.93, 1.15), (1.1, 1.1)] if side > 0 else [(-0.1, 1.3), (0.05, 1.2), (0.12, 0.9), (0.27, 1.15), (0.47, 1.2), (0.6, 0.85), (0.74, 1.05), (0.83, 0.85), (0.93, 1.4), (1.1, 1.3)]
    return np.interp(up, *zip(*at))


def depth(front, views, person):
    """For each row: how much the swelling has to grow to the front and to the back, so that the views from the side fit."""
    mask, h = front["mask"], front["h"]; rows, wide = mask.shape; x = np.arange(wide) - front["axis"]; grow = np.round(np.geomspace(0.4, 3.6, 40), 3); inside = mask > 0; ways = {1: [], -1: []}; guess = {side: usual(rows, side, ROWS - 1 + front["pad"]) if person else np.ones(rows) for side in (1, -1)}
    for v in views:
        a = math.radians(v["a"]); s, c = math.sin(a), math.cos(a)
        if abs(s) < 0.3: continue
        v["body"] = trunk(v["mask"], 0.045); lo, hi = ends(v["body"]); far = np.where(inside, x * c, np.nan); tab = {}
        with np.errstate(all="ignore"):
            import warnings; warnings.simplefilter("ignore")
            for side in (1, -1):                                                   # the point z = side * grow * h lands at x cos - z sin
                tab[side] = np.stack([(np.nanmin if side * s > 0 else np.nanmax)(far - side * g * h * s, axis=1) for g in grow])
        best = None
        for shift in np.arange(-0.16, 0.161, 0.01) * rows:                          # where his axis stands in that picture
            t = float(np.nanmedian((lo + hi) / 2)) + shift; cost = 0; got = {}
            for side in (1, -1):
                want = (lo if side * s > 0 else hi) - t; miss = np.abs(tab[side] - want) + (2.0 if abs(s) > 0.9 else 12.0) * np.abs(np.log(grow[:, None] / guess[side][None])); i = np.nanargmin(np.where(np.isfinite(miss), miss, 1e9), 0); g = np.where(np.isfinite(want) & inside.any(1), grow[i], np.nan); got[side] = g
                cost += np.nanmean(np.minimum(np.nanmin(np.where(np.isfinite(miss), miss, np.nan), 0), 12)) + 3 * np.nanmean(np.abs(np.diff(np.log(g))))
            if best is None or cost < best[0]: best = (cost, t, got)
        v["axis"] = best[1]
        for side in (1, -1): ways[side].append((abs(s), best[2][side]))
    out = {}
    for side in (1, -1):
        if not ways[side]: out[side] = guess[side]; continue
        top = max(w for w, _ in ways[side]); out[side] = calm(np.nanmean([g for w, g in ways[side] if w > top - 0.2], 0), 13 if top > 0.9 else 31)
    return out


def sample(f, p):
    x, y = np.clip(p[:, 0], 0, f.shape[1] - 1.001), np.clip(p[:, 1], 0, f.shape[0] - 1.001); i, j = x.astype(int), y.astype(int); a, b = x - i, y - j
    return f[j, i] * (1 - a) * (1 - b) + f[j, i + 1] * a * (1 - b) + f[j + 1, i] * (1 - a) * b + f[j + 1, i + 1] * a * b


def lines(view, mask, flip, fine):
    """The edges between colours in the picture, as short straight lines: triangles follow them."""
    k, pad = view["k"], view["pad"]; im = cv2.resize(view["colour"], (max(1, round(view["colour"].shape[1] * k * 2)), max(1, round(view["colour"].shape[0] * k * 2))), interpolation=cv2.INTER_AREA)
    for _ in range(2): im = cv2.bilateralFilter(im, 7, 30, 5)
    e = np.max([cv2.Canny(im[:, :, c], 45, 110) for c in range(3)], 0); inner = cv2.erode(cv2.resize(view["mask"][pad:-pad, pad:-pad], (e.shape[1], e.shape[0]), interpolation=cv2.INTER_NEAREST), np.ones((7, 7))); e[inner == 0] = 0; out = []
    for c in cv2.findContours(e, cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)[0]:
        if len(c) < 24: continue
        p = cv2.approxPolyDP(c[: len(c) // 2 + 1], fine * 2, False)[:, 0].astype(np.float64) / 2 + pad
        if flip: p[:, 0] = mask.shape[1] - 1 - p[:, 0]
        out.append(p)
    return out


def net(mask, edges, triangles):
    """Triangles over the outline: many at the rim where it curves away, along the colours, few in the calm middle."""
    import bpy; from mathutils import Vector; from mathutils.geometry import delaunay_2d_cdt
    area = float((mask > 0).sum()); gap = math.sqrt(area / max(60, triangles / 2) * 2.0) * 1.15; pts, segs = [], []; far = cv2.distanceTransform(mask, cv2.DIST_L2, 5); taken = np.zeros(mask.shape, np.uint8)
    def add(p): pts.append((float(p[0]), float(p[1]))); cv2.circle(taken, (int(round(p[0])), int(round(p[1]))), max(1, int(gap * 0.55)), 255, -1); return len(pts) - 1
    rim, tree = cv2.findContours(cv2.copyMakeBorder(mask, 0, 0, 0, 0, cv2.BORDER_CONSTANT), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE); outer = []
    for c in rim:
        if cv2.contourArea(c) < 12: continue
        p = cv2.approxPolyDP(c, max(0.6, gap * 0.12), True)[:, 0].astype(float); q = []
        for a, b in zip(p, np.roll(p, -1, 0)): n = max(1, int(np.linalg.norm(b - a) / (gap * 1.5))); q += [a + (b - a) * i / n for i in range(n)]
        if len(q) < 3: continue
        at = [add(v) for v in q]; segs += list(zip(at, at[1:] + at[:1])); outer += at
    n_rim = len(pts)
    for line in edges:
        last = None
        for p in line:
            if not (0 <= p[0] < mask.shape[1] and 0 <= p[1] < mask.shape[0]) or far[int(p[1]), int(p[0])] < 1.6: last = None; continue
            if taken[int(p[1]), int(p[0])] and last is None: continue
            if last is not None and math.dist(pts[last], p) < gap * 0.35: continue
            i = add(p)
            if last is not None: segs.append((last, i))
            last = i
    for d in (gap * 0.38, gap * 1.1):                                             # rings along the rim make it round
        ring = (far > d).astype(np.uint8)
        for c in cv2.findContours(ring, cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)[0]:
            for p in c[:: max(2, int(gap * 0.9)), 0]:
                if not taken[p[1], p[0]]: add(p)
    for y in np.arange(0, mask.shape[0], gap):
        for i, x in enumerate(np.arange((gap / 2) * (int(y / gap) % 2), mask.shape[1], gap)):
            if far[int(y), int(x)] > gap * 0.5 and not taken[int(y), int(x)]: add((x, y))
    v, _, f, src, _, _ = delaunay_2d_cdt([Vector(p) for p in pts], segs, [], 0, 1e-4); v = np.array([tuple(p) for p in v]); f = np.array([t for t in f if len(t) == 3]); mid = v[f].mean(1)
    f = f[sample(mask.astype(float), mid) > 0.5]; same = np.array([any(i < n_rim for i in s) for s in src]); flat = same[f].all(1)       # a tip with rim on all sides would be as thin as nothing: a point in its middle
    if flat.any(): t = f[flat]; n = len(v) + np.arange(len(t)); v = np.r_[v, v[t].mean(1)]; same = np.r_[same, np.zeros(len(t), bool)]; f = np.r_[f[~flat], np.c_[t[:, 0], t[:, 1], n], np.c_[t[:, 1], t[:, 2], n], np.c_[t[:, 2], t[:, 0], n]]
    return v, f, same


def place(p, a, axis, tall_row):
    """Where a point of the body lands in the picture of a view, and how near it is to us."""
    s, c = math.sin(math.radians(a)), math.cos(math.radians(a)); return np.stack([p[:, 0] * c - p[:, 2] * s + axis, tall_row - p[:, 1]], 1), p[:, 0] * s + p[:, 2] * c


def paint(verts, faces, normal, views, foot):
    """Which view shows a triangle best, and its colour there. Near triangles hide far ones. A view that looks straight at a triangle wins over a slanted one."""
    best = np.full(len(faces), -1.0); from_ = np.zeros(len(faces), int); colour = np.zeros((len(faces), 3))
    for n, v in enumerate(views):
        z = 3.0; p, near = place(verts, v["a"], v["axis"], foot); s, c = math.sin(math.radians(v["a"])), math.cos(math.radians(v["a"])); look = normal @ np.array([s, 0, c]); size = v["mask"].shape; seen = np.zeros((int(size[0] * z), int(size[1] * z)), np.int32); q = np.round(p[faces] * z * 8).astype(np.int32)
        for i in np.argsort(near[faces].mean(1)):
            if look[i] > 0.02: cv2.fillConvexPoly(seen, q[i], int(i) + 1, shift=3)
        im = v["colour"]; k = v["k"]; m = np.array([[z * k, 0, v["pad"] * z], [0, z * k, v["pad"] * z]]); pic = cv2.warpAffine(im, m, (seen.shape[1], seen.shape[0]), flags=cv2.INTER_AREA, borderMode=cv2.BORDER_REPLICATE)
        there = cv2.resize(v["mask"], (seen.shape[1], seen.shape[0]), interpolation=cv2.INTER_NEAREST) > 0; at = seen[there]; many = np.bincount(at, minlength=len(faces) + 1)[1:]; e, g = p[faces[:, 1]] - p[faces[:, 0]], p[faces[:, 2]] - p[faces[:, 0]]; full = np.abs(e[:, 0] * g[:, 1] - e[:, 1] * g[:, 0]) / 2 * z * z
        mean = np.stack([np.bincount(at, weights=pic[there][:, c], minlength=len(faces) + 1)[1:] for c in range(3)], 1) / np.maximum(many, 1)[:, None]
        good = np.where((many > 1) & (v["trust"] > 0) & (many > full * 0.35), look * np.abs(look) * v["trust"], -1); take = good > best; best[take], from_[take], colour[take] = good[take], n, mean[take]
    return from_, colour, best


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); a.add_argument("out"); a.add_argument("views", nargs="+"); a.add_argument("--tall", type=float, default=1.7); a.add_argument("--triangles", type=int, default=2500); a.add_argument("--look", choices=["faces", "picture"], default="picture"); a.add_argument("--kind", choices=["figure", "thing"], default="figure"); a.add_argument("--flat", type=float); a.add_argument("--smooth", action="store_true"); a.add_argument("--lit", action="store_true"); a = a.parse_args(); views = []; a.flat = a.flat if a.flat is not None else 0.075 if a.kind == "figure" else 0
    for w in a.views:
        name, _, path = w.partition("="); v = read(path); v.update(name=name, a=angle(name), trust=1.0, path=os.path.abspath(path)); views.append(v)
    front = next((v for v in views if v["a"] == 0), None)
    if front is None: sys.exit("I need front=...: the view that looks at us")
    front["h"] = swell(front["mask"]); flat = a.flat * ROWS; front["h"] = flat * np.tanh(front["h"] / flat) if flat > 0 else front["h"]; m = front["mask"]; l, r = ends(m); front["axis"] = float(np.nanmedian(((l + r) / 2)[: ROWS // 5 + 6])); foot = ROWS - 1 + front["pad"]
    for v in views: v["axis"] = v.get("axis", v["mask"].shape[1] / 2)
    back = next((v for v in views if abs(v["a"]) == 180), None)
    if back is None:                                                              # nobody drew it: the front, mirrored and washed out, the head in the colour of the hair
        c = front["colour"][:, ::-1].copy(); c = cv2.resize(cv2.resize(c, (max(3, c.shape[1] // 24), max(6, c.shape[0] // 24)), interpolation=cv2.INTER_AREA), (c.shape[1], c.shape[0]), interpolation=cv2.INTER_LINEAR)
        if a.kind == "figure": ys = np.flatnonzero(front["mask"].any(1))[:12]; on = front["mask"][ys] > 0; top = front["colour"][: max(1, int(12 / front["k"]))]; seen = cv2.resize(front["mask"][ys, front["pad"]: -front["pad"]], (top.shape[1], top.shape[0]), interpolation=cv2.INTER_NEAREST) > 0; hair = np.median(top[seen], 0); n = int(c.shape[0] * 0.13); fade = np.clip((n * 1.25 - np.arange(c.shape[0])) / (n * 0.25), 0, 1)[:, None, None]; c = (c * (1 - fade) + hair * fade).astype(np.uint8)
        views.append({**front, "name": "back guessed", "a": 180, "mask": m[:, ::-1], "colour": c, "axis": m.shape[1] - 1 - front["axis"], "guess": True})
    if back is not None:                                                          # the back lies over the mirrored front where it fits best
        flip = back["mask"][:, ::-1]; w = max(m.shape[1], flip.shape[1]) * 2; base = np.zeros((m.shape[0], w)); base[:, w // 4: w // 4 + m.shape[1]] = m; score = [(base[:, s: s + flip.shape[1]] * flip).sum() for s in range(w - flip.shape[1])]; s = int(np.argmax(score)) - w // 4; back["axis"] = flip.shape[1] - 1 - (front["axis"] - s)
    if a.kind == "thing":                                                          # a thing is as deep as it is wide: a disk becomes a ball
        n, part = cv2.connectedComponents(front["mask"]); inner = cv2.distanceTransform(front["mask"], cv2.DIST_L2, 5)
        for i in range(1, n): one = part == i; front["h"][one] *= inner[one].max() / max(float(front["h"][one].max()), 1e-6)
    grow = depth(front, [v for v in views if v is not front and v is not back], a.kind == "figure"); h = front["h"]
    top = np.maximum(h.max(1, keepdims=True), 1e-6); body = np.zeros_like(h)                 # an arm beside the body keeps its own roundness
    for y in range(h.shape[0]):
        cut = np.flatnonzero(np.diff(np.r_[0, m[y] > 0, 0]))
        for i, j in zip(cut[::2], cut[1::2]): body[y, i:j] = (h[y, i:j].max() / top[y, 0]) ** 2
    lift = {side: h * (1 + (grow[side][:, None] - 1) * body) for side in (1, -1)}; soft = cv2.GaussianBlur((m > 0).astype(np.float32), (0, 0), 2.2)
    lift = {side: np.where(m > 0, cv2.GaussianBlur(z.astype(np.float32), (0, 0), 2.2) / np.maximum(soft, 0.2), 0) for side, z in lift.items()}      # no steps from row to row
    share = max(200, a.triangles // 2); gap = math.sqrt((m > 0).sum() / share * 2); verts, faces, base = [], [], 0; rim = {}
    for side, view in ((1, front), (-1, back)):
        edges = lines(view, m, side < 0, max(0.8, gap * 0.16)) if view is not None else []
        if side < 0 and view is not None: d = front["axis"] - (m.shape[1] - 1 - view["axis"]); edges = [e + [d, 0] for e in edges]
        for tries in range(6):                                                    # as many triangles as asked for
            v, f, edge = net(m, edges, share)
            if len(f) < a.triangles * 0.56: break
            share = int(share * max(0.5, a.triangles / 2 / len(f)))
        z = np.where(edge, 0, np.maximum(sample(lift[side], v), 0.7)) * side; p = np.stack([v[:, 0] - front["axis"], foot - v[:, 1], z], 1); idx = []
        for q, e in zip(p, edge):
            key = (round(q[0], 2), round(q[1], 2)) if e else None
            if key and key in rim: idx.append(rim[key]); continue
            if key: rim[key] = len(verts)
            idx.append(len(verts)); verts.append(q)
        f = np.array(idx)[f]; w = np.array(verts); n = np.cross(w[f[:, 1]] - w[f[:, 0]], w[f[:, 2]] - w[f[:, 0]]); wrong = n[:, 2] * side < 0; f[wrong] = f[wrong][:, ::-1]; faces.append(f)
    verts, faces = np.array(verts), np.concatenate(faces); normal = np.cross(verts[faces[:, 1]] - verts[faces[:, 0]], verts[faces[:, 2]] - verts[faces[:, 0]]); size = np.linalg.norm(normal, axis=1); keep = size > 1e-6; faces, normal = faces[keep], normal[keep] / size[keep][:, None]
    extra = []; fit = {}
    for v in views:
        if "guess" in v: continue
        p, _ = place(verts, v["a"], v["axis"], foot); im = np.zeros(v["mask"].shape, np.uint8)
        for t in np.round(p[faces] * 8).astype(np.int32): cv2.fillConvexPoly(im, t, 1, shift=3)
        want = v.get("body", v["mask"]) > 0; fit[v["name"]] = round(float(((im > 0) & want).sum() / ((im > 0) | want).sum()), 3)
    for v in views:                                                               # one side is drawn, the other is its mirror
        if v["a"] in (0, 180): v["trust"] = 4.0; continue
        v["trust"] = 0.0 if fit[v["name"]] < 0.8 else 1.0 if 70 < abs(v["a"]) < 110 else 0.25                       # a half-turned picture never lies exactly on the body
        if not any(abs(o["a"] + v["a"]) < 25 for o in views): extra.append({**v, "a": -v["a"], "mask": v["mask"][:, ::-1], "colour": v["colour"][:, ::-1].copy(), "axis": v["mask"].shape[1] - 1 - v["axis"], "trust": v["trust"] * 0.8, "name": v["name"] + " mirrored"})
    every = views + extra; from_, colour, seen = paint(verts, faces, normal, every, foot); weak = seen < 0.3
    for _ in range(12):                                                           # who is seen in no view takes the colour of the neighbours
        lost = seen < 0
        if not lost.any(): break
        total, many = np.zeros((len(verts), 3)), np.zeros(len(verts))
        for c in range(3): np.add.at(total, faces[~lost][:, c], colour[~lost]); np.add.at(many, faces[~lost][:, c], 1)
        got = many[faces].sum(1) > 0; now = lost & got; colour[now] = total[faces[now]].sum(1) / many[faces[now]].sum(1)[:, None]; seen[now] = 0
        for i in np.flatnonzero(now): near = np.flatnonzero(~lost & np.isin(faces, faces[i]).any(1)); from_[i] = from_[near[0]] if len(near) else 0
    save(a, verts * a.tall / (ROWS - 1), faces, colour, every, from_, foot, fill=weak)
    deep = np.ptp(verts[:, 2]) / (ROWS - 1) * a.tall; json.dump({"tall": a.tall, "triangles": len(faces), "look": a.look, "fit": fit, "views": [{"name": v["name"], "angle": v["a"], "picture": v["path"], "axis": (v["axis"] - v["pad"]) / (ROWS - 1)} for v in views if "guess" not in v]}, open(os.path.splitext(a.out)[0] + ".json", "w"), indent=1)
    print(f"{a.out}: {len(faces)} triangles, {a.tall} m tall, {deep:.2f} m deep. The outline fits: " + ", ".join(f"{k} {v:.0%}" for k, v in fit.items()) + (". For the shape only, because it fits badly: " + ", ".join(k["name"] for k in views if k["trust"] == 0) if any(k["trust"] == 0 for k in views) else "") + (". Nobody drew the back, so it is guessed" if back is None else "") + ". Now LOOK: compare.py")


def save(a, verts, faces, colour, views, from_, foot, fill=None, px=None):
    """fill: triangles that no view shows well get their one colour. px: the same points in the pixels of the views."""
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); mesh = bpy.data.meshes.new("figure"); mesh.from_pydata([(x, -z, y) for x, y, z in verts], [], faces.tolist()); mesh.update(); ob = bpy.data.objects.new("figure", mesh); bpy.context.scene.collection.objects.link(ob)
    uv = mesh.uv_layers.new(name="UVMap"); mat = bpy.data.materials.new("figure"); mat.use_nodes = True; nodes = mat.node_tree.nodes; shade = nodes["Principled BSDF"]; shade.inputs["Roughness"].default_value = 0.9; shade.inputs["Metallic"].default_value = 0.0; at = np.zeros((len(faces), 3, 2))
    if a.look == "faces":                                                        # one small square of colour for each triangle: any engine can show it
        side = math.ceil(math.sqrt(len(faces))); px = 4; pic = np.zeros((side * px, side * px, 3), np.uint8); n = np.arange(len(faces)); x, y = n % side, n // side
        for i in n: pic[y[i] * px:(y[i] + 1) * px, x[i] * px:(x[i] + 1) * px] = colour[i]
        at[:, :, 0] = ((x + 0.5) / side)[:, None]; at[:, :, 1] = 1 - ((y + 0.5) / side)[:, None]
    else:
        sizes = [v["colour"].shape for v in views]; wide = sum(s[1] for s in sizes); flat = np.zeros(len(faces), bool) if fill is None else fill; pal = 256 if flat.any() else 0
        pic = np.zeros((max([s[0] for s in sizes] + [4 * (int(flat.sum()) // 64 + 1)]), wide + pal, 3), np.uint8); x = 0; row = verts * (ROWS - 1) / a.tall if px is None else px
        for n, v in enumerate(views):
            c = v["colour"]; pic[: c.shape[0], x: x + c.shape[1]] = c; p, _ = place(row, v["a"], v["axis"], foot); mine = (from_ == n) & ~flat; q = np.clip((p[faces[mine]] - v["pad"]) / v["k"], 1, [c.shape[1] - 2, c.shape[0] - 2]); at[mine] = np.stack([(q[:, :, 0] + x) / pic.shape[1], 1 - q[:, :, 1] / pic.shape[0]], 2); x += c.shape[1]
        for n, i in enumerate(np.flatnonzero(flat)):                                  # their colours: small squares beside the views
            cx, cy = wide + n % 64 * 4, n // 64 * 4; pic[cy:cy + 4, cx:cx + 4] = colour[i]; at[i] = [(cx + 2) / pic.shape[1], 1 - (cy + 2) / pic.shape[0]]
        big = max(pic.shape); pic = pic if big <= 2048 else cv2.resize(pic, None, fx=2048 / big, fy=2048 / big, interpolation=cv2.INTER_AREA)
    uv.data.foreach_set("uv", at.astype(np.float32).ravel()); im = bpy.data.images.new("figure", pic.shape[1], pic.shape[0]); im.pixels.foreach_set((np.dstack([pic[::-1], np.full(pic.shape[:2], 255, np.uint8)]) / 255).astype(np.float32).ravel()); im.pack(); tex = nodes.new("ShaderNodeTexImage"); tex.image = im
    if a.look == "faces": tex.interpolation = "Closest"
    if getattr(a, "lit", False): mat.node_tree.links.new(tex.outputs["Color"], shade.inputs["Base Color"])
    else: nodes.remove(shade); mat.node_tree.links.new(tex.outputs["Color"], nodes["Material Output"].inputs["Surface"])   # unlit: the drawing has its light already
    mesh.materials.append(mat)
    for p in mesh.polygons: p.use_smooth = a.smooth
    bpy.ops.export_scene.gltf(filepath=os.path.abspath(a.out), export_format="GLB", export_yup=True)


if __name__ == "__main__": main()
