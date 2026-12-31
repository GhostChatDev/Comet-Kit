"""The hand's light net, made once: the formula's own surface -> many QuadriFlow nets -> the best one, laid flat in two pieces.
First `node tools/blender/hand_net.mjs write FOLDER`, then `python hand_net.py 480 FOLDER` and `python hand_net.py 1100 FOLDER` (needs bpy),
then `node tools/blender/hand_net.mjs read FOLDER`, which writes site/smooth/sculpt/hand-net.json."""
import json, sys
import bpy  # first: it brings the others along
import bmesh, numpy as np
from mathutils.bvhtree import BVHTree


def surface(folder):
    """Surface nets: a distance on a grid becomes a smooth four-sided mesh."""
    J = json.load(open(folder + 'hand.json')); n = J['n']; D = np.fromfile(folder + 'hand.bin', np.float32).reshape(n); neg = D < 0
    c = lambda a, x, y, z: a[x:n[0] - 1 + x, y:n[1] - 1 + y, z:n[2] - 1 + z]
    corners = [(x, y, z) for x in (0, 1) for y in (0, 1) for z in (0, 1)]; cnt = sum(c(neg, *k).astype(int) for k in corners); live = (cnt > 0) & (cnt < 8)
    P = np.zeros(live.shape + (3,)); N = np.zeros(live.shape)
    for a in corners:
        for ax in range(3):
            if a[ax]: continue
            b = list(a); b[ax] = 1; da, db = c(D, *a), c(D, *b); hit = (da < 0) != (db < 0); t = np.where(hit, da / np.where(hit, da - db, 1), 0)
            for k in range(3): P[..., k] += hit * (a[k] + (t if k == ax else 0))
            N += hit
    idx = -np.ones(live.shape, int); idx[live] = np.arange(live.sum()); w = np.argwhere(live); V = (w + P[live] / N[live][:, None]) * J['step'] + np.array(J['lo']); F = []
    for ax in range(3):
        u, v = (ax + 1) % 3, (ax + 2) % 3; s0 = [slice(None)] * 3; s1 = [slice(None)] * 3; s0[ax] = slice(0, -1); s1[ax] = slice(1, None); A, B = neg[tuple(s0)], neg[tuple(s1)]
        for flip in (0, 1):
            e = np.argwhere(A & ~B if not flip else ~A & B); e = e[(e[:, u] > 0) & (e[:, v] > 0) & (e[:, u] < n[u] - 1) & (e[:, v] < n[v] - 1)]
            def at(du, dv): q = e.copy(); q[:, u] -= du; q[:, v] -= dv; return idx[q[:, 0], q[:, 1], q[:, 2]]
            q = np.stack([at(1, 1), at(0, 1), at(0, 0), at(1, 0)], 1); F.append(q[:, ::-1] if flip else q)
    F = np.concatenate(F); return J, V, F[(F >= 0).all(1)]


S = sys.argv[2].rstrip('/') + '/'; K = 100.0  # QuadriFlow wants big numbers
bpy.ops.wm.read_factory_settings(use_empty=True); J, V_, F_ = surface(S); me = bpy.data.meshes.new('Hand'); me.from_pydata((V_ * K).tolist(), [], F_.tolist()); o = bpy.data.objects.new('Hand', me); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o; o.select_set(True)
# Open at the wrist, so it goes on in the sleeve.
bm = bmesh.new(); bm.from_mesh(o.data); cut = -0.17 * J['long'] * K; r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(cut, 0, 0), plane_no=(-1, 0, 0), clear_outer=True); bm.to_mesh(o.data); bm.free()
high = o.copy(); high.data = o.data.copy(); bpy.context.collection.objects.link(high); high.name = 'High'
# QuadriFlow pinches a finger off now and then: many nets are tried, and the one nearest to the true form is kept.
goal = int(sys.argv[1]); best = None; pick = [v.co.copy() for v in high.data.vertices][::23]
for target in (goal * .86, goal, goal * 1.14, goal * 1.28):
    for seed in range(1, 6):
        c = high.copy(); c.data = high.data.copy(); bpy.context.collection.objects.link(c); bpy.ops.object.select_all(action='DESELECT'); c.select_set(True); bpy.context.view_layer.objects.active = c
        bpy.ops.object.quadriflow_remesh(target_faces=int(target), use_mesh_symmetry=False, use_preserve_boundary=True, smooth_normals=True, seed=seed)
        if len(c.data.polygons) < 50 or len(c.data.polygons) > goal * 1.25: bpy.data.objects.remove(c); continue
        w = c.modifiers.new('w', 'SHRINKWRAP'); w.target = high; w.wrap_method = 'NEAREST_SURFACEPOINT'; bpy.ops.object.modifier_apply(modifier='w')
        tree = BVHTree.FromPolygons([v.co for v in c.data.vertices], [list(f.vertices) for f in c.data.polygons]); far = np.array([tree.find_nearest(p)[3] for p in pick]) / K * 1000
        score = far.max() + 3 * far.mean() + 5 * sum(len(f.vertices) != 4 for f in c.data.polygons) + len(c.data.polygons) / goal * .5
        if best is None or score < best[0]:
            if best: bpy.data.objects.remove(best[1])
            best = (score, c, far.max(), far.mean(), target, seed)
        else: bpy.data.objects.remove(c)
bpy.data.objects.remove(o); o = best[1]; o.name = 'Hand'; print('faces best: farthest %.2f mm, mean %.2f mm' % best[2:4], best[4:])
me = o.data; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
# Two pieces for the picture: the back and the palm, cut along the sides of the fingers.
bm = bmesh.new(); bm.from_mesh(me); bm.normal_update()
side = {f: f.normal.z + 0.25 * np.mean([(g.normal.z) for e in f.edges for g in e.link_faces]) > 0 for f in bm.faces}
for _ in range(4): side = {f: sum((1 if side[g] else -1) for e in f.edges for g in e.link_faces if g != f) + (1.5 if side[f] else -1.5) > 0 for f in bm.faces}
for e in bm.edges: e.seam = len(e.link_faces) == 2 and side[e.link_faces[0]] != side[e.link_faces[1]]
bm.to_mesh(me); bm.free(); me.uv_layers.new(name='UVMap'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=0.02); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=0.02, rotate=True); bpy.ops.object.mode_set(mode='OBJECT')
uv = me.uv_layers.active.uv; P = [[round(c / K, 6) for c in v.co] for v in me.vertices]; quads = [list(f.vertices) for f in me.polygons]; tex = [[[round(x, 4) for x in uv[i].vector] for i in f.loop_indices] for f in me.polygons]
json.dump({'points': P, 'faces': quads, 'uv': tex}, open(S + f'net{sys.argv[1]}.json', 'w')); print('faces', len(quads), 'four sided', sum(len(q) == 4 for q in quads), 'points', len(P), 'pieces', len(set(tuple(x) for f in tex for x in f)))
