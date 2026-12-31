#!/usr/bin/env python3
"""Makes a heavy model from an AI or a scan light enough for a game, and faceted if you like.
  python3.13 clean_model.py IN.glb OUT.glb [--triangles 2500] [--tall 1.7] [--turn 90] [--look faces] [--keep-loose]
It joins the parts, welds double points, throws away crumbs that float about, takes triangles away, puts the feet at zero and the height right.
--turn        degrees round the upright axis, until he looks along +Z (compare.py shows the front)
--look faces  one colour for each triangle, taken from the picture or the point colours of the model: the low-poly look. Else the texture stays
Then: blender-model-check finds what is left (holes, inside out, flicker). Needs Blender as a Python module (skill blender-python-models, step 1), opencv-python-headless, numpy."""
import argparse, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_model import save                              # also finds Blender
import bpy, numpy as np


def picture_of(mat):
    """The colour picture of a material, or its one colour"""
    if mat is None or not mat.node_tree: return None, (0.8, 0.8, 0.8)
    shade = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if shade is None: return None, (0.8, 0.8, 0.8)
    slot, todo = shade.inputs["Base Color"], []; todo = [l.from_node for l in slot.links]
    while todo:
        n = todo.pop()
        if n.type == "TEX_IMAGE" and n.image: w, h = n.image.size; return np.array(n.image.pixels[:], np.float32).reshape(h, w, n.image.channels)[:, :, :3], None
        todo += [l.from_node for i in n.inputs for l in i.links]
    return None, tuple(slot.default_value)[:3]


def srgb(c): c = np.clip(c, 0, 1); return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def colours(mesh):
    """The colour of each triangle: the middle value of seven spots on it"""
    mesh.calc_loop_triangles(); tri = np.array([t.loops[:] for t in mesh.loop_triangles]); mats = np.array([t.material_index for t in mesh.loop_triangles]); spots = np.array([[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4], [2, 2, 1], [1, 2, 2], [2, 1, 2]], float); spots /= spots.sum(1, keepdims=True); out = np.full((len(tri), 3), 0.8)
    uv = np.array([tuple(d.uv) for d in mesh.uv_layers.active.data]) if mesh.uv_layers.active else None; paint = mesh.color_attributes.active_color
    if paint is not None: p = np.array([tuple(d.color)[:3] for d in paint.data]); p = p[np.array([l.vertex_index for l in mesh.loops])] if paint.domain == "POINT" else p
    for i in range(max(1, len(mesh.materials))):
        mine = mats == i; pic, plain = picture_of(mesh.materials[i] if len(mesh.materials) else None)
        if not mine.any(): continue
        if pic is not None and uv is not None: at = np.einsum("sk,tkc->tsc", spots, uv[tri[mine]]); h, w = pic.shape[:2]; x, y = (np.floor(at[:, :, 0] % 1 * w).astype(int) % w, np.floor(at[:, :, 1] % 1 * h).astype(int) % h); out[mine] = np.median(pic[y, x], 1)
        elif paint is not None: out[mine] = srgb(p[tri[mine]].mean(1))
        else: out[mine] = srgb(np.array(plain))
    return np.array([[mesh.loops[l].vertex_index for l in t] for t in tri]), (np.clip(out, 0, 1) * 255).astype(np.uint8)


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); a.add_argument("model"); a.add_argument("out"); a.add_argument("--triangles", type=int, default=2500); a.add_argument("--tall", type=float, default=1.7); a.add_argument("--turn", type=float, default=0); a.add_argument("--look", choices=["faces", "picture"], default="picture"); a.add_argument("--keep-loose", action="store_true"); a = a.parse_args()
    if not os.path.exists(a.model): sys.exit(f"There is no file {a.model}")
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=os.path.abspath(a.model)); obs = [o for o in bpy.context.view_layer.objects if o.type == "MESH"]
    if not obs: sys.exit("There is no surface in this file")
    if any(o.find_armature() or o.data.shape_keys for o in obs): sys.exit("This model has bones or shape keys: taking triangles away would break its moves. Clean it before it gets bones")
    for o in bpy.context.view_layer.objects: o.select_set(o in obs)
    bpy.context.view_layer.objects.active = ob = obs[0]; bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    if len(obs) > 1: bpy.ops.object.join()
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); mesh = ob.data; size = max(ob.dimensions); had = sum(len(p.vertices) - 2 for p in mesh.polygons)
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.mesh.remove_doubles(threshold=size * 1e-5); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.object.mode_set(mode="OBJECT"); crumbs = 0
    if not a.keep_loose:                                      # parts that hang together, by surface: what is under 0.2 % of the biggest is a crumb
        root = np.arange(len(mesh.vertices)); e = np.array([x.vertices[:] for x in mesh.edges])
        while True:
            low = np.minimum(root[e[:, 0]], root[e[:, 1]]); new = root.copy(); np.minimum.at(new, e[:, 0], low); np.minimum.at(new, e[:, 1], low); new = new[new]
            if (new == root).all(): break
            root = new
        part = root[np.array([p.vertices[0] for p in mesh.polygons])]; area = np.bincount(part, weights=[p.area for p in mesh.polygons], minlength=len(root)); small = np.flatnonzero((area > 0) & (area < area.max() * 0.002)); crumbs = len(small)
        if crumbs:                                            # in the data itself: what is selected in Blender plays no part
            import bmesh; gone = np.isin(root, small); bm = bmesh.new(); bm.from_mesh(mesh); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[v for v in bm.verts if gone[v.index]], context="VERTS"); bm.to_mesh(mesh); bm.free()
    if len(mesh.polygons) > a.triangles: m = ob.modifiers.new("less", "DECIMATE"); m.ratio = a.triangles / len(mesh.polygons); m.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier="less")
    p = np.array([tuple(v.co) for v in mesh.vertices]); t = math.radians(a.turn); p = p @ np.array([[math.cos(t), math.sin(t), 0], [-math.sin(t), math.cos(t), 0], [0, 0, 1]]); lo, hi = p.min(0), p.max(0); p = (p - [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]]) * (a.tall / (hi[2] - lo[2]))
    for v, q in zip(mesh.vertices, p): v.co = q
    mesh.update()
    if a.look == "faces": f, c = colours(mesh); q = p[:, [0, 2, 1]] * [1, 1, -1]; a.smooth = False; a.lit = True; save(a, q, f, c, [], None, 0); left = len(f)
    else: left = len(mesh.polygons); bpy.ops.export_scene.gltf(filepath=os.path.abspath(a.out), export_format="GLB", export_yup=True, use_selection=True)
    print(f"{a.out}: {had} triangles became {left}, {crumbs} crumbs thrown away, {a.tall} m tall. Now LOOK: compare.py {a.out} OUT.png front=YOUR_PICTURE.png")


if __name__ == "__main__": main()
