"""blender -b --factory-startup -P views.py -- OUT.png TRIS SHAPE.npz: draws front, 45 degrees, side, back; top row full, bottom row low-poly."""
import bpy, sys, math, os, tempfile, numpy as np
out, tris, src = sys.argv[sys.argv.index("--") + 1:][:3]; tris = int(tris)
bpy.ops.wm.read_factory_settings(use_empty=True)
d = np.load(src); v, f = d["v"], d["f"]
v = np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1)  # y up -> z up, front looks to -y
m = bpy.data.meshes.new("s"); m.from_pydata(v.tolist(), [], f.tolist()); m.update()
o = bpy.data.objects.new("s", m); sc = bpy.context.scene; sc.collection.objects.link(o)
bpy.context.view_layer.objects.active = o; o.select_set(True)
import bmesh
b = bmesh.new(); b.from_mesh(m); bmesh.ops.recalc_face_normals(b, faces=b.faces)
seen, isl, parts = set(), [], []
for x in b.verts:
    if x.index in seen: continue
    st, n, ids = [x], 0, []; seen.add(x.index)
    while st:
        y = st.pop(); n += 1; ids.append(y)
        for e in y.link_edges:
            z = e.other_vert(y)
            if z.index not in seen: seen.add(z.index); st.append(z)
    isl.append(n); parts.append(ids)
print("INFO loose parts", len(isl), sorted(isl, reverse=True)[:6], "open edges", sum(e.is_boundary for e in b.edges)); 
bmesh.ops.delete(b, geom=[x for p in parts if len(p) < .002 * len(v) for x in p], context="VERTS"); print("INFO kept parts", sum(len(p) >= .002 * len(v) for p in parts)); b.to_mesh(m); b.free()
cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = "ORTHO"; cam.data.ortho_scale = 2.1
sc.render.engine = "BLENDER_WORKBENCH"; sc.render.resolution_x = sc.render.resolution_y = 520
sh = sc.display.shading; sh.light = "STUDIO"; sh.color_type = "SINGLE"; sh.single_color = (.75, .72, .68); sh.show_cavity = True
sc.render.film_transparent = False; sc.world = bpy.data.worlds.new("w"); sc.view_settings.view_transform = "Standard"
T = tempfile.mkdtemp(); S = []
def row(tag):
    for a in (0, 45, 90, 180):
        r = math.radians(a); cam.location = (5 * math.sin(r), -5 * math.cos(r), 0); cam.rotation_euler = (math.pi / 2, 0, r)
        p = f"{T}/{tag}{a}.png"; sc.render.filepath = p; bpy.ops.render.render(write_still=True); S.append(p)
row("full")
mod = o.modifiers.new("d", "DECIMATE"); mod.ratio = min(1, tris / len(f)); bpy.ops.object.modifier_apply(modifier="d")
print("INFO triangles", len(f), "->", len(m.polygons)); row("low")
W = 520; big = np.ones((2 * W, 4 * W, 4), np.float32)
for i, p in enumerate(S):
    im = bpy.data.images.load(p); a = np.empty(W * W * 4, np.float32); im.pixels.foreach_get(a)
    y = (1 - i // 4) * W; big[y:y + W, i % 4 * W:(i % 4 + 1) * W] = a.reshape(W, W, 4)
g = bpy.data.images.new("g", 4 * W, 2 * W); g.pixels.foreach_set(big.ravel()); g.filepath_raw = out; g.file_format = "PNG"; g.save()
