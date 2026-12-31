"""blender -b --factory-startup -P round.py -- OUT.png MODEL.glb PICTURE.png [MODEL PICTURE ...]: the drawing, then the model from six sides, one row each"""
import bpy, sys, math, os, tempfile, numpy as np
a = sys.argv[sys.argv.index("--") + 1:]; out, jobs = a[0], list(zip(a[1::2], a[2::2])); S = 480; W = S * 3 // 4; T = tempfile.mkdtemp(); rows = []
for g, (glb, pic) in enumerate(jobs):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=glb); sc = bpy.context.scene
    o = [o for o in sc.objects if o.type == "MESH"]; p = np.array([tuple(x.matrix_world @ v.co) for x in o for v in x.data.vertices]); lo, hi = p.min(0), p.max(0); mid = (lo + hi) / 2; r = np.linalg.norm(p[:, :2] - mid[:2], axis=1).max() * 2
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = "ORTHO"; cam.data.ortho_scale = max(hi[2] - lo[2], r * S / W) * 1.04; cam.data.sensor_fit = "VERTICAL"
    sc.render.engine = "BLENDER_WORKBENCH"; sc.render.resolution_x, sc.render.resolution_y = W, S; sh = sc.display.shading; sh.light = "FLAT"; sh.color_type = "TEXTURE"; sc.view_settings.view_transform = "Standard"; sc.world = bpy.data.worlds.new("w"); sh.background_type = "VIEWPORT"; sh.background_color = (.09, .105, .14); sc.render.film_transparent = True
    im = bpy.data.images.load(pic); w, h = im.size; q = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(q); q = q.reshape(h, w, 4); ys, xs = np.nonzero(q[..., 3] > .5); q = q[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; k = min(S * .96 / q.shape[0], W * .98 / q.shape[1]); H2, W2 = int(q.shape[0] * k), int(q.shape[1] * k); q = q[(np.arange(H2) / k).astype(int)][:, (np.arange(W2) / k).astype(int)]
    bg = np.array([.33, .36, .42, 1], np.float32); tile = np.tile(bg, (S, W, 1)); y0, x0 = int(S * .02), (W - W2) // 2; al = q[..., 3:]; tile[y0:y0 + H2, x0:x0 + W2] = q * al + tile[y0:y0 + H2, x0:x0 + W2] * (1 - al); row = [tile]
    for deg in (0, 45, 90, 180, -90, -45):
        t = math.radians(deg); cam.location = (mid[0] + 9 * math.sin(t), mid[1] - 9 * math.cos(t), mid[2]); cam.rotation_euler = (math.pi / 2, 0, t); f = f"{T}/{g}_{deg}.png"; sc.render.filepath = f; sc.render.image_settings.color_mode = "RGBA"; bpy.ops.render.render(write_still=True)
        i = bpy.data.images.load(f); b = np.empty(S * W * 4, np.float32); i.pixels.foreach_get(b); b = b.reshape(S, W, 4); row.append(b * b[..., 3:] + bg * (1 - b[..., 3:]))
    rows.append(np.concatenate(row, 1))
big = np.concatenate(rows[::-1], 0); big[..., 3] = 1; g = bpy.data.images.new("g", big.shape[1], big.shape[0]); g.pixels.foreach_set(big.ravel()); g.filepath_raw = out; g.file_format = "PNG"; g.save(); print("INFO saved", big.shape)
