"""paint.py SHAPE.npz OUT.glb FRONT.png [--view back=BACK.png --view left=SIDE.png] [--tall 1.7] [--triangles 3500]
A raw shape becomes a clean low-poly model coloured from the drawings. What no drawing shows takes the colour of the part it belongs to:
colour walks over the surface from what is seen and does not like to cross a crease, so backs are calm and never get a face."""
import argparse, os, sys, json, re, time
import numpy as np, cv2, bpy
from scipy.sparse import coo_matrix, diags
from scipy.sparse.linalg import splu
from scipy.sparse.csgraph import connected_components, dijkstra
from scipy.spatial import cKDTree
from mathutils.bvhtree import BVHTree
from PIL import Image
A = argparse.ArgumentParser(); A.add_argument("shape"); A.add_argument("out"); A.add_argument("front"); A.add_argument("dots", help="colours of every side, from hue.py"); A.add_argument("--view", action="append", default=[])
A.add_argument("--tall", type=float, default=1.7); A.add_argument("--triangles", type=int, default=6000); A.add_argument("--skin", type=int, default=900, help="dots of colour over the height"); A.add_argument("--colours", type=int, default=20); A.add_argument("--picture-from", type=float, default=0.38)
def angle(n):
    m = re.fullmatch(r"(front|back|left|right)(\d+)?", n) or sys.exit(f"I do not know the view {n}"); return {"front": 0, "back": 180}.get(m[1], (1 if m[1] == "left" else -1) * int(m[2] or 90))
def lab(x): return cv2.cvtColor(np.clip(x, 0, 255).astype(np.uint8).reshape(1, -1, 3), cv2.COLOR_RGB2LAB)[0].astype(np.float32) * np.float32([.7, 1.4, 1.4])
def unlab(x): return cv2.cvtColor(np.clip(x / np.float32([.7, 1.4, 1.4]), 0, 255).astype(np.uint8)[None], cv2.COLOR_LAB2RGB)[0].astype(float)
def norm(p, f):
    n = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]); s = np.linalg.norm(n, axis=1); return n / np.maximum(s, 1e-12)[:, None], s / 2
def crumbs(v, f):
    e = np.r_[f[:, :2], f[:, 1:]]; root = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (len(v),) * 2))[1]
    area = np.bincount(root[f[:, 0]], weights=norm(v, f)[1]); f = f[area[root[f[:, 0]]] >= area.max() * .004]; u, i = np.unique(f, return_inverse=True); return v[u], i.reshape(-1, 3)
def calm(v, f, times):
    e = np.unique(np.sort(np.r_[f[:, :2], f[:, 1:], f[:, [2, 0]]], 1), axis=0); W = coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (len(v),) * 2).tocsr(); n = np.asarray(W.sum(1)).ravel()[:, None]
    for s in (.5, -.53) * times: v = v + s * (W @ v / np.maximum(n, 1) - v)
    return v
def fewer(v, f, n, dear=None):
    """Blender takes triangles away; dear (0 to 1 for each point): keep more there"""
    bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new("m"); me.from_pydata(v.tolist(), [], f.tolist()); me.update(); ob = bpy.data.objects.new("m", me); bpy.context.scene.collection.objects.link(ob)
    if len(f) > n:
        m = ob.modifiers.new("less", "DECIMATE"); m.ratio = n / len(f); m.use_collapse_triangulate = True
        if dear is not None:
            g = ob.vertex_groups.new(name="take")
            for k in range(11): g.add(np.flatnonzero(np.round((1 - dear) * 10) == k).tolist(), max(.02, k / 10), "REPLACE")
            m.vertex_group = "take"; m.vertex_group_factor = 1.0
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    me.calc_loop_triangles(); p = np.array([tuple(x.co) for x in me.vertices]); t = np.array([tuple(x.vertices) for x in me.loop_triangles]); return p, t[norm(p, t)[1] > 1e-12]
def axes(turn, tilt=0):
    a, t = np.radians(turn), np.radians(tilt); return np.array([np.cos(a), 0, -np.sin(a)]), np.array([-np.sin(a) * np.sin(t), np.cos(t), -np.cos(a) * np.sin(t)]), np.array([np.sin(a) * np.cos(t), np.sin(t), np.cos(a) * np.cos(t)])
def flat(p, turn, tilt=0, near=0):
    x, y, z = axes(turn, tilt); d = p @ z; m = p - [0, .5, 0]; big = 1 / (1 - near * (m @ z)); return np.stack([m @ x * big, -(m @ y) * big], 1), d
def aim(mask, p, f, turn, wide):
    """From where was it drawn? The AI turns every figure to the front, however it stood in the drawing: the outline tells"""
    h, w = mask.shape; k = 120 / h; T = cv2.resize(mask.astype(np.uint8), (max(8, round(w * k)), 120)) > 0; H, W = T.shape; got = []
    for tilt in (-10, 0, 10, 20, 30):
        for off in range(-wide, wide + 1, 10):
            xy, _ = flat(p, turn + off, tilt); lo, hi = xy.min(0), xy.max(0); sc = H / (hi[1] - lo[1]); o = outline((xy - (lo + hi) / 2) * sc + [W / 2 + 40, H / 2], f, (H, W + 80)); t = np.pad(T, ((0, 0), (40, 40)))
            got.append(((o & t).sum() / (o | t).sum() - .0004 * abs(off) - .001 * abs(tilt), off, tilt))
    return max(got)[1:]
def outline(xy, f, shape):
    im = np.zeros(shape, np.uint8)
    for t in np.round(xy[f] * 8).astype(np.int32): cv2.fillConvexPoly(im, t, 1, shift=3)
    return im > 0
class View:
    """One drawing, laid on the shape as well as its outline allows"""
    def __init__(s, name, path, p, f, mirror=None):
        rgba = np.array(Image.open(path).convert("RGBA")); ys, xs = np.nonzero(rgba[..., 3] > 127); rgba = rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        k = min(1, 1000 / max(rgba.shape[:2])); rgba = cv2.resize(rgba, None, fx=k, fy=k, interpolation=cv2.INTER_AREA) if k < 1 else rgba
        if mirror: rgba = rgba[:, ::-1].copy()
        s.name, s.path, s.turn, s.mirror = name, path, angle(name), mirror
        s.mask = rgba[..., 3] > 127; h, w = s.mask.shape; s.size = (w, h); s.turn, s.tilt = (-mirror.turn, mirror.tilt) if mirror else [x + y for x, y in zip(aim(s.mask, p, f, s.turn, 60 if name == "front" else 20), (s.turn, 0))]; s.near = 0; r = max(2, h // 250)
        solid = cv2.erode((rgba[..., 3] > 245).astype(np.uint8), np.ones((2 * r + 1,) * 2)) > 0                 # the very edge is mixed with the paper: never take its colour
        near = cv2.distanceTransformWithLabels((~solid).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)[1]; at = np.zeros(near.max() + 1, np.int64); at[near[solid]] = np.flatnonzero(solid.ravel()); s.pic = rgba[..., :3].reshape(-1, 3)[at[near]].reshape(h, w, 3); s.deep = cv2.distanceTransform(cv2.copyMakeBorder(s.mask.astype(np.uint8), 1, 1, 1, 1, cv2.BORDER_CONSTANT), cv2.DIST_L2, 5)[1:-1, 1:-1] / h
        xy, _ = flat(p, s.turn, s.tilt, s.near); lo, hi = xy.min(0), xy.max(0); s.k = np.array([w, h]) / (hi - lo); s.k[0] = np.clip(s.k[0], s.k[1] * .85, s.k[1] * 1.15); s.m = np.array([w, h]) / 2 - (lo + hi) / 2 * s.k
        # lie down as well as possible: the outline, and the lines inside (chin, arms, belt) where the shape has a step
        small = 300 / h; target = cv2.resize(s.mask.astype(np.uint8), None, fx=small, fy=small, interpolation=cv2.INTER_AREA) > 0; th, tw = target.shape
        soft = cv2.bilateralFilter(cv2.resize(s.pic, (tw, th), interpolation=cv2.INTER_AREA), 7, 40, 5); lines = np.max([cv2.Canny(ch, 40, 110) for ch in cv2.split(cv2.cvtColor(soft, cv2.COLOR_RGB2LAB))], 0); far = np.minimum(cv2.distanceTransform((lines == 0).astype(np.uint8), cv2.DIST_L2, 5), 14) / 14; inside = cv2.erode(target.astype(np.uint8), np.ones((9, 9))) > 0; nf = norm(p, f)[0]
        def score(turn, tilt, near, kx, ky, mx, my):
            xy, z = flat(p, turn, tilt, near); xy = (xy * [kx, ky] + [mx, my]) * small; look = nf @ axes(turn, tilt)[2]; zf = z[f].mean(1); deep = np.full((th, tw), -9, np.float32); q = np.round(xy[f] * 8).astype(np.int32)
            for i in np.argsort(zf):
                if look[i] > 0: cv2.fillConvexPoly(deep, q[i], float(zf[i]), shift=3)
            got = deep > -8; iou = (got & target).sum() / (got | target).sum(); step = np.maximum(np.abs(np.diff(deep, axis=0, prepend=deep[:1])), np.abs(np.diff(deep, axis=1, prepend=deep[:, :1]))); e = (step > .035) & inside & got
            return iou + .35 * (1 - far[e].mean() if e.sum() > 30 else .5), iou
        now = [s.turn, s.tilt, 0, s.k[0], s.k[1], s.m[0], s.m[1]]
        if mirror: o = mirror; now = [-o.turn, o.tilt, o.near, o.k[0], o.k[1], w - o.m[0], o.m[1]]; best = o.fit
        else:
            xy, _ = flat(p, s.turn, s.tilt); lo, hi = xy.min(0), xy.max(0); now[5], now[6] = np.array([w, h]) / 2 - (lo + hi) / 2 * s.k; top = score(*now)
            for step in (1, .5, .25, .12):
                for turn in range(4):
                    old = top[0]
                    for k, by in ((5, .03 * h), (6, .03 * h), (4, .05 * s.k[1]), (3, .05 * s.k[1]), (2, .16), (1, 6), (0, 6)):
                        for way in (-1, 1):
                            new = list(now); new[k] += way * by * step
                            if new[2] < 0 or new[2] > .5 or abs(new[1]) > 35 or not .85 < new[3] / new[4] < 1.18: continue
                            got = score(*new)
                            if got[0] > top[0] + 1e-5: top, now = got, new
                    if top[0] < old + 5e-4: break
            best = top[1]
        s.turn, s.tilt, s.near = now[:3]; s.k = np.array(now[3:5]); s.m = np.array(now[5:7])
        s.fit = best
    def at(s, p): return flat(p, s.turn, s.tilt, s.near)[0] * s.k + s.m
    def colour(s, xy): w, h = s.size; return s.pic[np.clip(xy[:, 1].astype(int), 0, h - 1), np.clip(xy[:, 0].astype(int), 0, w - 1)].astype(float)
    def depth(s, p, f):
        w, h = s.size; xy, z = s.at(p), flat(p, s.turn, s.tilt, s.near)[1]; look = norm(p, f)[0] @ axes(s.turn, s.tilt)[2]; first = np.zeros((h, w), np.int32); q = np.round(xy[f] * 8).astype(np.int32); zc = z[f].mean(1)
        for i in np.argsort(zc):
            if look[i] > 0: cv2.fillConvexPoly(first, q[i], int(i) + 1, shift=3)
        s.z = np.where(first > 0, zc[first - 1], -9.0)
    def dots(s, x, n):
        """How well each dot x (surface direction n) is seen, and the drawing's colour there"""
        w, h = s.size; xy, z = flat(x, s.turn, s.tilt, s.near); xy = xy * s.k + s.m; i, j = np.clip(xy[:, 0].astype(int), 0, w - 1), np.clip(xy[:, 1].astype(int), 0, h - 1); free = z > s.z[j, i] - .022; look = np.clip(n @ axes(s.turn, s.tilt)[2], 0, 1)
        mapx, mapy = np.float32(xy[:, 0] - .5), np.float32(xy[:, 1] - .5); c = np.concatenate([cv2.remap(s.pic, mapx[k:k + 30000, None], mapy[k:k + 30000, None], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)[:, 0] for k in range(0, len(x), 30000)]).astype(float)
        return np.where(free, look, 0) * (.8 if s.mirror else 1), c
    def rim(s, xy): w, h = s.size; return s.deep[np.clip(xy[:, 1].astype(int), 0, h - 1), np.clip(xy[:, 0].astype(int), 0, w - 1)]
    def sees(s, p, f, part=False):
        """For each triangle: how straight the drawing looks at it, 0 when something stands before it"""
        w, h = s.size; xy, z = s.at(p), flat(p, s.turn, s.tilt, s.near)[1]; n = norm(p, f)[0]; look = n @ axes(s.turn, s.tilt)[2]; first = np.zeros((h, w), np.int32); q = np.round(xy[f] * 8).astype(np.int32)
        for i in np.argsort(z[f].mean(1)):
            if look[i] > 0: cv2.fillConvexPoly(first, q[i], int(i) + 1, shift=3)
        if part:                                                                                               # large triangles: how much of it can be seen
            big = np.bincount(first.ravel(), minlength=len(f) + 1)[1:]; e1, e2 = xy[f[:, 1]] - xy[f[:, 0]], xy[f[:, 2]] - xy[f[:, 0]]; full = np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]) / 2
            return np.where(big > np.maximum(1, full * .3), np.clip(look, 0, 1), 0) * (.62 if s.mirror else 1)
        c = np.round(xy[f].mean(1)).astype(int); inside = (c[:, 0] >= 0) & (c[:, 0] < w) & (c[:, 1] >= 0) & (c[:, 1] < h); top = np.zeros(len(f), int); top[inside] = first[c[inside, 1], c[inside, 0]] - 1; zc = z[f].mean(1); deep = (z.max() - z.min()) * .012
        free = inside & (top >= 0) & (zc > zc[top] - deep); return np.where(free, np.clip(look, 0, 1), 0) * (.62 if s.mirror else 1)
def pairs(f):
    e = np.sort(np.stack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]], 1).reshape(-1, 2), 1); who = np.repeat(np.arange(len(f)), 3); o = np.lexsort((e[:, 1], e[:, 0])); e, who = e[o], who[o]; same = (e[1:] == e[:-1]).all(1); return who[:-1][same], who[1:][same]
def main():
    T0 = time.time(); a = A.parse_args(); d = np.load(a.shape); v, f = crumbs(d["v"].astype(float), d["f"].astype(np.int64)); v = calm(v, f, 6); p, f = fewer(v, f, 60000)
    lo, hi = p.min(0), p.max(0); p = (p - [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]) / (hi[1] - lo[1])
    d = np.load(a.dots); k = d["w"] > .3; hue, dot, much = (d["p"][k] - [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]) / (hi[1] - lo[1]), d["c"][k].astype(float) * 255, d["w"][k]; near_ = cKDTree(hue); cell = np.ptp(p, 0).max() / 64
    def painted(x, n):
        """The painter's colour at the places x, asked a hair outside, so that dots inside the body do not count"""
        far, i = near_.query(x + n * cell * .25, k=12, workers=-1); w = much[i] * np.exp(-((far - far[:, :1]) / (cell * .22)) ** 2); return (dot[i] * w[..., None]).sum(1) / np.maximum(w.sum(1), 1e-9)[:, None]
    g3, f3 = fewer(p, f, 6000); given = [("front", a.front)] + [tuple(x.split("=", 1)) for x in a.view]; views = [View(n, q, g3, f3) for n, q in given]
    views += [View(w.name, w.path, g3, f3, w) for w in list(views) if min(abs(w.turn) % 180, 180 - abs(w.turn) % 180) > 8 and not any(abs(o.turn + w.turn) < 30 for o in views)]
    n, area = norm(p, f); c = p[f].mean(1); i, j = pairs(f)
    G = coo_matrix((np.ones(2 * len(i)), (np.r_[i, j], np.r_[j, i])), (len(f),) * 2).tocsr()
    nf = n.copy()
    for turn in range(4): nf = G @ nf + nf; nf /= np.maximum(np.linalg.norm(nf, axis=1), 1e-9)[:, None]
    # the painter's colours are a little off: learn from what both show how to bring them to the drawing's
    print(f"laid on {time.time() - T0:.0f} s", flush=True); [w.depth(p, f) for w in views]; mine = painted(c, nf); seen, real = views[0].dots(c, nf); ok = seen > .6; X = lambda q: np.c_[q, np.ones(len(q))]; A_, B_ = lab(mine[ok]), lab(real[ok]); fit = np.ones(len(A_), bool)
    for turn in range(6): M = np.linalg.solve(X(A_[fit]).T @ X(A_[fit]) + np.diag([200., 200, 200, 0]), X(A_[fit]).T @ B_[fit] + np.r_[np.eye(3) * 200., np.zeros((1, 3))]); off = np.linalg.norm(X(A_) @ M - B_, axis=1); fit = off < max(12, np.median(off) * 1.8)
    print(f"colours: off by {np.median(np.linalg.norm(A_ - B_, axis=1)):.0f} before, {np.median(off):.0f} after", flush=True)
    # where the drawing may be believed: about the colour the painter gives, judged over small areas, so an eye stays whole and a chin that lies a little beside is left out
    ours = unlab(X(lab(mine)) @ M); ours = lab(ours)
    for w in views:
        k_, _ = w.dots(c, nf); xy_ = w.at(c); same = np.full(len(c), 1e9)
        for ox in (-1, 0, 1):
            for oy in (-1, 0, 1): same = np.minimum(same, np.linalg.norm(lab(w.colour(xy_ + np.array([ox, oy]) * w.size[1] * .010)) - ours, axis=1))
        good = np.where(k_ > .2, np.clip((85 - same) / 40, 0, 1), 0.) * area; all_ = np.where(k_ > .2, area, 0.)
        for turn in range(25): good, all_ = G @ good / 3 + good, G @ all_ / 3 + all_
        w.trust = np.clip((good / np.maximum(all_, 1e-12) - .45) / .3, 0, 1)
    # the light model, more triangles for the head, and its skin: every dot asks the drawings, and where none sees it, the part it lies on
    head = np.clip((p[:, 1] - .74) / .08, 0, 1); q, g = fewer(p, f, a.triangles, .25 + .5 * head); gn, _ = norm(q, g); tree = cKDTree(c)
    long = np.linalg.norm(q[g] - q[np.roll(g, 1, 1)], axis=2).max(1) * a.skin; size = np.select([long <= 10, long <= 22, long <= 46], [12, 24, 48], 96); W_ = 2048; at_x = at_y = 0; row = 0; spot = np.zeros((len(g), 2), int)
    for k in np.argsort(-size, kind="stable"):
        z_ = size[k]
        if at_x + z_ > W_: at_x, at_y, row = 0, at_y + row, 0
        spot[k] = at_x, at_y; at_x += z_; row = max(row, z_)
    H_ = at_y + row; atlas = np.zeros((H_, W_, 3), np.uint8); uv = np.zeros((len(g), 3, 2)); light = np.array([-.35, .65, .68]); light /= np.linalg.norm(light); lit = np.clip(gn @ light, -1, 1); shown = 0
    for z_ in np.unique(size):
        ks = np.flatnonzero(size == z_); y_, x_ = np.mgrid[0:z_, 0:z_]; in_ = z_ - 5.0; u, v_ = (x_ + .5 - 2) / in_, (y_ + .5 - 2) / in_; over = np.maximum(u + v_ - 1, 0) / 2; u, v_ = np.clip(u - over, 0, 1), np.clip(v_ - over, 0, 1); share = np.stack([1 - u - v_, u, v_], -1).reshape(-1, 3)      # the edge is carried on outwards, so no gap shows
        for part in np.array_split(ks, max(1, len(ks) * z_ * z_ // 400000)):
            x = np.einsum("dk,fkc->fdc", share, q[g[part]]).reshape(-1, 3); near = tree.query(x, workers=-1)[1]; nx = nf[near]; half = z_ // 2; y2, x2 = np.mgrid[0:half, 0:half] * 2 + 1.0; u2, v2 = (x2 - 2) / in_, (y2 - 2) / in_; o2 = np.maximum(u2 + v2 - 1, 0) / 2; u2, v2 = np.clip(u2 - o2, 0, 1), np.clip(v2 - o2, 0, 1); s2 = np.stack([1 - u2 - v2, u2, v2], -1).reshape(-1, 3)
            xs = np.einsum("dk,fkc->fdc", s2, q[g[part]]).reshape(-1, 3); own = (X(lab(painted(xs, nf[tree.query(xs, workers=-1)[1]]))) @ M).reshape(len(part), half, half, 3).astype(np.float32)          # soft colours: every second dot is enough
            own = np.stack([cv2.resize(o, (z_, z_), interpolation=cv2.INTER_LINEAR) for o in own]).reshape(-1, 3); base = unlab(own)
            sure_ = np.zeros(len(x)); paint = np.zeros((len(x), 3))
            for w in views:
                k_, col_ = w.dots(x, nx); k_ = k_ * w.trust[near]; t = k_ > sure_; sure_[t], paint[t] = k_[t], col_[t]
            mix = np.clip((sure_ - a.picture_from) / .22, 0, 1)[:, None]; mix = mix * mix * (3 - 2 * mix); done = np.clip(paint * mix + base * (1 - mix), 0, 255).astype(np.uint8).reshape(len(part), z_, z_, 3); shown += mix.sum()
            for k, tile in zip(part, done): atlas[spot[k, 1]:spot[k, 1] + z_, spot[k, 0]:spot[k, 0] + z_] = tile
        uv[ks] = spot[ks][:, None] + np.array([[2, 2], [2 + in_, 2], [2, 2 + in_]])
    uv = uv / [W_, H_]; uv[..., 1] = 1 - uv[..., 1]; sharp = np.array([shown / (size ** 2).sum()])
    print(f"time {time.time() - T0:.0f} s", flush=True); q = q * a.tall; bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new("figure"); me.from_pydata([(x, -z, y) for x, y, z in q], [], g.tolist()); me.update(); ob = bpy.data.objects.new("figure", me); bpy.context.scene.collection.objects.link(ob); me.uv_layers.new(name="UVMap").data.foreach_set("uv", uv.astype(np.float32).ravel())
    for x in me.polygons: x.use_smooth = False
    mat = bpy.data.materials.new("figure"); mat.use_nodes = True; no = mat.node_tree.nodes; im = bpy.data.images.new("figure", atlas.shape[1], atlas.shape[0]); im.pixels.foreach_set((np.dstack([atlas[::-1], np.full(atlas.shape[:2], 255, np.uint8)]) / 255).astype(np.float32).ravel()); im.pack()
    tex = no.new("ShaderNodeTexImage"); tex.image = im; no.remove(next(x for x in no if x.type == "BSDF_PRINCIPLED")); mat.node_tree.links.new(tex.outputs["Color"], no["Material Output"].inputs["Surface"]); me.materials.append(mat); bpy.ops.export_scene.gltf(filepath=os.path.abspath(a.out), export_format="GLB", export_yup=True)
    json.dump({"tall": a.tall, "triangles": len(g), "fit": {w.name: round(float(w.fit), 3) for w in views}, "views": [{"name": w.name, "angle": w.turn, "picture": os.path.abspath(w.path)} for w in views if not w.mirror]}, open(os.path.splitext(a.out)[0] + ".json", "w"), indent=1)
    print(f"{a.out}: {len(g)} triangles, {sharp.mean():.0%} from the drawing, fits " + ", ".join(f"{w.name} {w.fit:.0%} (seen from {w.turn:.0f}, {w.tilt:.0f} up, near {w.near:.2f})" for w in views), flush=True)
main()
