"""The scarf's folds, from real cloth: a loop of cloth that is too long is let down and turned a
little on the shoulders that tools/newbody_make.mjs measured, so it falls into folds of its own.
Kept is how far it stands off the shoulders, round the neck and down: scarf_folds.json beside this.
Only needed when the scarf's cut changes: run newbody_make.mjs, this, then newbody_make.mjs again.
  python scarf_drape.py /tmp/mh/pictures/bed.json ranger [FOLDER for a picture of the cloth]      (needs bpy; courier too)
then tools/newbody_scarf.py for the cloth's pictures."""
import base64, json, os, sys
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

AXIS, LOW, MOST = 0.026, 1.27, 0.016
# How much too long the cloth is (metres), how far it is turned (degrees), how stiff it bends.
CUT = {"ranger": (0.055, 16, 18), "courier": (0.070, -14, 22)}
# The drawn folds in front, where the loop sags: how far down, their sway, how high (mm), how wide.
SAG = {"ranger": [(0.17, 0.05, 7, 0.055), (0.39, -0.07, 8, 0.06), (0.62, 0.06, 6, 0.05)],
       "courier": [(0.15, -0.05, 9, 0.065), (0.40, 0.06, 9, 0.07), (0.68, -0.04, 7, 0.06)]}
TABLE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "scarf_folds.json")
bed = {k: np.array(v) for k, v in json.load(open(sys.argv[1]))[sys.argv[2]].items()}
long, turned, bend = CUT[sys.argv[2]]
N = len(bed["hem"])


def ring(v, t):
    """A value given at every angle round the neck, read at any angle."""
    x = (np.asarray(t) / (2 * np.pi) * N) % N
    i = np.floor(x).astype(int) % N
    f = x - np.floor(x)
    return v[i] * (1 - f) + v[(i + 1) % N] * f


def lies(t, s):
    """On the shoulders: s = 0 at the top fold, 1 at the hem, a little more below it."""
    rows = bed["over"].shape[1] - 1
    k = np.clip(s, 0, 1) * rows
    k0 = np.minimum(np.floor(k).astype(int), rows - 1)
    far = np.array([ring(bed["over"][:, a], b) for a, b in zip(k0, t)]) * (1 - k + k0) + np.array([ring(bed["over"][:, a + 1], b) for a, b in zip(k0, t)]) * (k - k0)
    a = ring(bed["start"], t) + (ring(bed["hem"], t) - ring(bed["start"], t)) * s
    return a, far + np.maximum(0, s - 1) * 0.02


def put(t, a, far):
    return np.stack([far * np.sin(a) * np.sin(t), LOW + far * np.cos(a), AXIS + far * np.sin(a) * np.cos(t)], -1)


def mesh(name, points, across):
    """A tube: rows of `across` corners."""
    down = len(points) // across
    faces = [(r * across + c, (r + 1) * across + c, (r + 1) * across + (c + 1) % across, r * across + (c + 1) % across) for r in range(down - 1) for c in range(across)]
    m = bpy.data.meshes.new(name)
    m.from_pydata(points.tolist(), [], faces)
    o = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(o)
    return o


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.gravity = (0, -9.81, 0)

# What it falls on: the neck above, the shoulders, and a little below the hem.
A = 96
t = np.arange(A) / A * 2 * np.pi
neck = [np.stack([r * np.sin(t), y, AXIS + r * np.cos(t)], -1) for r, y in [(ring(bed["tops"], t) * 0.97, ring(bed["crest"], t) + up) for up in (0.12, 0.05, -0.006)]]
skirt = [put(t, *lies(t, np.full(A, s))) for s in np.linspace(0.06, 1.35, 24)]
under = mesh("under", np.concatenate(neck + skirt), A)
under.modifiers.new("hit", "COLLISION")
under.collision.thickness_outer = 0.002
under.collision.cloth_friction = 12

# The cloth: on the shoulders, but pulled up so that it is too long.
A, R = 96, 26
rng = np.random.default_rng(11)
s = np.repeat(np.linspace(0, 1, R), A)
t = np.tile(np.arange(A) / A * 2 * np.pi, R)
a, far = lies(t, s)
home = put(t, a, far + 0.005)
first = home + np.stack([0 * s, long * (1 - s) ** 1.0, 0 * s], -1)
first += 0.0012 * np.sin(3 * t + 9 * s + 1)[:, None] * np.stack([np.sin(t), 0 * t, np.cos(t)], -1) + rng.normal(0, 0.0002, first.shape)
cloth = mesh("cloth", first, A)
turn = np.radians(turned) * (1 - s)
last = put(t + turn, *lies(t + turn, s)) + 0
last = np.where((s < 0.5)[:, None], put(t + turn, lies(t + turn, s)[0], lies(t + turn, s)[1] + 0.008), home)
cloth.shape_key_add(name="up")
key = cloth.shape_key_add(name="down")
key.data.foreach_set("co", last.astype(np.float32).ravel())
for frame, v in ((1, 0), (45, 1)):
    key.value = v
    key.keyframe_insert("value", frame=frame)
held = cloth.vertex_groups.new(name="held")
held.add([int(i) for i in np.nonzero((s == 0) | (s == 1))[0]], 1.0, "REPLACE")
mod = cloth.modifiers.new("cloth", "CLOTH")
c, hit = mod.settings, mod.collision_settings
c.quality, c.mass, c.air_damping = 6, 0.25, 2
c.tension_stiffness = c.compression_stiffness = 20
c.shear_stiffness, c.bending_stiffness = 6, bend
c.vertex_group_mass, c.pin_stiffness = "held", 20
hit.collision_quality, hit.distance_min, hit.use_self_collision, hit.self_distance_min = 2, 0.002, True, 0.003
mod.point_cache.frame_start, mod.point_cache.frame_end = 1, 110
for frame in range(1, 111):
    scene.frame_set(frame)
done = cloth.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
P = np.array([v.co for v in done.vertices])
assert np.isfinite(P).all() and np.abs(P - home).max() < 0.2, "the cloth flew away"
tree = BVHTree.FromPolygons(P.tolist(), [tuple(f.vertices) for f in done.polygons])

# How far its outside stands off the shoulders, seen from inside the chest.
across, down = 192, 48
stand = np.zeros((down, across))
for r in range(down):
    t = np.arange(across) / across * 2 * np.pi
    a, far = lies(t, np.full(across, r / (down - 1)))
    for i in range(across):
        d = Vector((np.sin(a[i]) * np.sin(t[i]), np.cos(a[i]), np.sin(a[i]) * np.cos(t[i])))
        o = Vector((0, LOW, AXIS))
        seen = tree.ray_cast(o + d * 0.3, -d, 0.27)[3]
        stand[r, i] = 0.3 - seen - far[i] if seen is not None else 0.004
print(sys.argv[2], "stands off, mm: least %.1f middle %.1f most %.1f" % tuple(1000 * np.percentile(stand, (1, 50, 99))))
table = json.load(open(TABLE)) if os.path.exists(TABLE) else {}


def soft(v, n):
    """Evened out over n steps, round the neck and down."""
    for _ in range(n):
        v = (np.roll(v, 1, 1) + 2 * v + np.roll(v, -1, 1)) / 4
        e = np.pad(v, ((1, 1), (0, 0)), "edge")
        v = (e[:-2] + 2 * v + e[2:]) / 4
    return v


# The fall's own folds stay whole, the bag under the chin is pressed in, the drawn sags are laid on.
stand = soft(np.maximum(stand - 0.004, 0), 2)
bag = soft(stand, 60)
folds = (stand - bag) * 1.2 + 0.005 * (1 - np.exp(-bag / 0.01))
t, s = np.meshgrid(np.arange(across) / across * 2 * np.pi, np.linspace(0, 1, down))
for at, sway, high, wide in SAG[sys.argv[2]]:
    line = at + sway * np.sin(t) + 0.03 * np.sin(2 * t + at * 9)
    near = np.exp(-(((np.cos(t) - 1) / 0.75) ** 2)) * (0.8 + 0.2 * np.sin(5 * t + at * 20))
    d = (s - line) / wide  # steep above, soft below: cloth hangs over its own fold
    folds += high / 1000 * near * np.exp(-np.where(d < 0, (d / 0.7) ** 2, (d / 1.35) ** 2))
folds *= np.clip((1 - s) / 0.1, 0.15, 1)
b = np.round(np.clip((folds + 0.002) / MOST, 0, 1) * 255).astype(np.uint8)
table[sys.argv[2]] = {"across": across, "down": down, "most": MOST, "data": base64.b64encode(b.tobytes()).decode()}
json.dump(table, open(TABLE, "w"), separators=(",", ":"))
if len(sys.argv) > 3:
    from PIL import Image
    Image.fromarray(b).resize((1152, 384)).save(f"{sys.argv[3]}/folds-{sys.argv[2]}.png")
