"""paint.py SHAPE.npz OUT.glb FRONT.png [--view back=BACK.png --view left=SIDE.png] [--tall 1.7] [--triangles 3500]
A raw shape becomes a clean low-poly model coloured from the drawings. What no drawing shows takes the colour of the part it belongs to:
colour walks over the surface from what is seen and does not like to cross a crease, so backs are calm and never get a face."""
import argparse, os, sys, json, re
import numpy as np, cv2, bpy
from scipy.sparse import coo_matrix, diags
from scipy.sparse.linalg import splu
from scipy.sparse.csgraph import connected_components, dijkstra
from scipy.spatial import cKDTree
from mathutils.bvhtree import BVHTree
from PIL import Image
A = argparse.ArgumentParser(); A.add_argument("shape"); A.add_argument("out"); A.add_argument("front"); A.add_argument("--view", action="append", default=[])
A.add_argument("--tall", type=float, default=1.7); A.add_argument("--triangles", type=int, default=3500); A.add_argument("--skin", type=int, default=900, help="dots of colour over the height"); A.add_argument("--colours", type=int, default=20); A.add_argument("--picture-from", type=float, default=0.22)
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
    a = A.parse_args(); d = np.load(a.shape); v, f = crumbs(d["v"].astype(float), d["f"].astype(np.int64)); v = calm(v, f, 6); p, f = fewer(v, f, 60000)
    lo, hi = p.min(0), p.max(0); p = (p - [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]) / (hi[1] - lo[1])
    g3, f3 = fewer(p, f, 6000); given = [("front", a.front)] + [tuple(x.split("=", 1)) for x in a.view]; views = [View(n, q, g3, f3) for n, q in given]
    views += [View(w.name, w.path, g3, f3, w) for w in list(views) if min(abs(w.turn) % 180, 180 - abs(w.turn) % 180) > 8 and not any(abs(o.turn + w.turn) < 30 for o in views)]
    # what each triangle of the fine shape is coloured like, where a drawing shows it
    n, area = norm(p, f); c = p[f].mean(1); best = np.zeros(len(f)); col = np.zeros((len(f), 3)); edge = np.zeros(len(f))
    for w in views:
        s = w.sees(p, f); take = s > best; col[take] = w.colour(w.at(c[take])); edge[take] = w.rim(w.at(c[take])); best[take] = s[take]
    pix = np.concatenate([w.pic[w.mask][::max(1, w.mask.sum() // 30000)] for w in views]); cv2.setRNGSeed(7)
    centre = cv2.kmeans(lab(pix), a.colours, None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 50, .2), 5, cv2.KMEANS_PP_CENTERS)[2]; label = ((lab(col)[:, None] - centre[None]) ** 2).sum(2).argmin(1)
    mat_ = np.arange(len(centre)); many = np.bincount(label[best > .3], weights=area[best > .3], minlength=len(centre)) + 1e-9
    L_, ab = centre[:, 0] / .7, centre[:, 1:] / 1.4 - 128; strong = np.linalg.norm(ab, axis=1)
    free = set(range(len(centre)))
    while free:                                                                                                # the colour that fills most gathers its own shades, never the shades of a shade
        x = max(free, key=lambda k: many[k]); free.discard(x)
        for y in list(free):
            tint = np.linalg.norm(ab[x] - ab[y]); hue = np.degrees(np.arccos(np.clip(ab[x] @ ab[y] / max(1e-6, strong[x] * strong[y]), -1, 1))); dark = abs(L_[x] - L_[y]); full = strong / (L_ + 12)                      # in the shade a colour gets darker and paler together: how full it is stays
            if (min(strong[x], strong[y]) > 9 and min(full[x], full[y]) > .24 and min(full[x], full[y]) > .58 * max(full[x], full[y]) and hue < 17) or (tint < 9 and max(full[x], full[y]) < .24 and dark < (42 if min(L_[x], L_[y]) > 140 else 48)): mat_[y] = x; free.discard(y)
    middle = centre.copy()
    for k in np.unique(mat_):
        own = np.flatnonzero(mat_ == k); good_ = own[L_[own] >= np.average(L_[own], weights=many[own]) - 12]; middle[own] = np.average(centre[good_], axis=0, weights=many[good_])          # its middle light, without the deep shadows
    # the rest: colour walks over the surface; a crease (two parts meet) costs a lot
    i, j = pairs(f); way = np.linalg.norm(c[i] - c[j], axis=1); hollow = np.clip(((c[j] - c[i]) * (n[i] - n[j])).sum(1) * -1 / np.maximum(way, 1e-9), 0, 1); cost = way * (1 + 60 * np.where(hollow > .25, hollow, 0)) + 1e-6
    # each part takes the colour that fills most of what is seen of it (not the thin bright rim beside it): every colour spreads like heat, slowly through creases
    seen = best > .45; wall = np.where(hollow > .15, .004, 1.0); m = area / area.mean(); push = wall / np.maximum(way, way.mean() * .2) ** 2 * way.mean() ** 2; L = coo_matrix((np.r_[push, push], (np.r_[i, j], np.r_[j, i])), (len(f),) * 2).tocsr(); L = diags(np.asarray(L.sum(1)).ravel()) - L
    reach = (.07 / way.mean()) ** 2; inner = (best > .55) & (edge > .008); emit = coo_matrix((m[inner] * best[inner], (np.flatnonzero(inner), mat_[label[inner]])), (len(f), len(centre))).toarray(); heat_ = splu((diags(m * .15 + 1e-6) + reach * L).tocsc()).solve
    # thin parts (legs, arms, a belly that is not deep): from behind, look through to the front of the same part
    bvh = BVHTree.FromPolygons(p.tolist(), f.tolist()); thru = np.full(len(f), -1); w0 = views[0]; to = axes(w0.turn, w0.tilt)[2]; back = np.flatnonzero((n @ to < -.05) & (best < .2) & (c[:, 1] < .76))
    for k in back:
        hit = bvh.ray_cast((c[k] + to * 1e-3).tolist(), to.tolist(), .17)
        if hit[2] is not None and best[hit[2]] > .3 and edge[hit[2]] > .004: thru[k] = hit[2]
    has = np.flatnonzero(thru >= 0); emit2 = coo_matrix((m[has] * .8, (has, mat_[label[thru[has]]])), (len(f), len(centre))).toarray(); heat = heat_(emit + emit2); twin = cKDTree(c).query(c * [-1, 1, 1])[1]; heat = heat + .8 * heat[twin]; label = np.where(seen, label, heat.argmax(1) + len(centre))
    G = coo_matrix((np.ones(2 * len(i)), (np.r_[i, j], np.r_[j, i])), (len(f),) * 2).tocsr()
    for turn in range(60):                                                                                     # calm areas: unseen triangles take what most around them have
        one = coo_matrix((np.where(seen, 1.5, 1.0) * np.sqrt(area), (np.arange(len(f)), label)), (len(f), 2 * len(centre))).tocsr(); vote = (G @ one + one).toarray(); new = np.where(seen, label, vote.argmax(1))
        if (new == label).all(): break
        label = new
    # the light model, more triangles for the head, and its skin: every dot asks the drawings, and where none sees it, the part it lies on
    head = np.clip((p[:, 1] - .74) / .08, 0, 1); q, g = fewer(p, f, a.triangles, .25 + .5 * head); gn, _ = norm(q, g); tree = cKDTree(c); [w.depth(p, f) for w in views]
    under = np.concatenate([middle, middle])[label % (2 * len(centre))]; W = coo_matrix((np.r_[way, way] + 1e-6, (np.r_[i, j], np.r_[j, i])), (len(f),) * 2).tocsr(); flat_ = lab(col)
    own_ = has[(best[has] < .2)]; under[own_] = .75 * flat_[thru[own_]] + .25 * under[own_]
    look_ = np.max([n @ axes(w.turn, w.tilt)[2] for w in views], 0); off, _, src = dijkstra(W, indices=np.flatnonzero((best > .3) & (edge > .006)), min_only=True, return_predecessors=True, limit=.12); beside = (look_ > .2) & (best < .2) & np.isfinite(off) & (src >= 0); under[beside] = flat_[src[beside]]
    for turn in range(3): under = (G @ (under * area[:, None]) + under * area[:, None]) / (G @ area + area)[:, None]
    nf = n.copy()
    for turn in range(4): nf = G @ nf + nf; nf /= np.maximum(np.linalg.norm(nf, axis=1), 1e-9)[:, None]
    long = np.linalg.norm(q[g] - q[np.roll(g, 1, 1)], axis=2).max(1) * a.skin; size = np.select([long <= 10, long <= 22, long <= 46], [12, 24, 48], 96); W_ = 2048; at_x = at_y = 0; row = 0; spot = np.zeros((len(g), 2), int)
    for k in np.argsort(-size, kind="stable"):
        z_ = size[k]
        if at_x + z_ > W_: at_x, at_y, row = 0, at_y + row, 0
        spot[k] = at_x, at_y; at_x += z_; row = max(row, z_)
    H_ = at_y + row; atlas = np.zeros((H_, W_, 3), np.uint8); uv = np.zeros((len(g), 3, 2)); light = np.array([-.35, .65, .68]); light /= np.linalg.norm(light); lit = np.clip(gn @ light, -1, 1); shown = 0
    for z_ in np.unique(size):
        ks = np.flatnonzero(size == z_); y_, x_ = np.mgrid[0:z_, 0:z_]; in_ = z_ - 5.0; u, v_ = (x_ + .5 - 2) / in_, (y_ + .5 - 2) / in_; over = np.maximum(u + v_ - 1, 0) / 2; u, v_ = np.clip(u - over, 0, 1), np.clip(v_ - over, 0, 1); share = np.stack([1 - u - v_, u, v_], -1).reshape(-1, 3)      # the edge is carried on outwards, so no gap shows
        for part in np.array_split(ks, max(1, len(ks) * z_ * z_ // 400000)):
            x = np.einsum("dk,fkc->fdc", share, q[g[part]]).reshape(-1, 3); near = tree.query(x, workers=-1)[1]; nx = nf[near]; base = unlab(under[near]); face_ = np.repeat(lit[part], z_ * z_)[:, None]; base = base * (.95 + .13 * face_) + np.maximum(face_, 0) * 10
            sure_ = np.zeros(len(x)); paint = np.zeros((len(x), 3))
            for w in views: k_, col_ = w.dots(x, nx); t = k_ > sure_; sure_[t], paint[t] = k_[t], col_[t]
            mix = np.clip((sure_ - a.picture_from) / .22, 0, 1)[:, None]; mix = mix * mix * (3 - 2 * mix); done = np.clip(paint * mix + base * (1 - mix), 0, 255).astype(np.uint8).reshape(len(part), z_, z_, 3); shown += mix.sum()
            for k, tile in zip(part, done): atlas[spot[k, 1]:spot[k, 1] + z_, spot[k, 0]:spot[k, 0] + z_] = tile
        uv[ks] = spot[ks][:, None] + np.array([[2, 2], [2 + in_, 2], [2, 2 + in_]])
    uv = uv / [W_, H_]; uv[..., 1] = 1 - uv[..., 1]; sharp = np.array([shown / (size ** 2).sum()])
    q = q * a.tall; bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new("figure"); me.from_pydata([(x, -z, y) for x, y, z in q], [], g.tolist()); me.update(); ob = bpy.data.objects.new("figure", me); bpy.context.scene.collection.objects.link(ob); me.uv_layers.new(name="UVMap").data.foreach_set("uv", uv.astype(np.float32).ravel())
    for x in me.polygons: x.use_smooth = False
    mat = bpy.data.materials.new("figure"); mat.use_nodes = True; no = mat.node_tree.nodes; im = bpy.data.images.new("figure", atlas.shape[1], atlas.shape[0]); im.pixels.foreach_set((np.dstack([atlas[::-1], np.full(atlas.shape[:2], 255, np.uint8)]) / 255).astype(np.float32).ravel()); im.pack()
    tex = no.new("ShaderNodeTexImage"); tex.image = im; no.remove(next(x for x in no if x.type == "BSDF_PRINCIPLED")); mat.node_tree.links.new(tex.outputs["Color"], no["Material Output"].inputs["Surface"]); me.materials.append(mat); bpy.ops.export_scene.gltf(filepath=os.path.abspath(a.out), export_format="GLB", export_yup=True)
    json.dump({"tall": a.tall, "triangles": len(g), "fit": {w.name: round(float(w.fit), 3) for w in views}, "views": [{"name": w.name, "angle": w.turn, "picture": os.path.abspath(w.path)} for w in views if not w.mirror]}, open(os.path.splitext(a.out)[0] + ".json", "w"), indent=1)
    print(f"{a.out}: {len(g)} triangles, {sharp.mean():.0%} from the drawing, fits " + ", ".join(f"{w.name} {w.fit:.0%} (seen from {w.turn:.0f}, {w.tilt:.0f} up, near {w.near:.2f})" for w in views), flush=True)
main()
