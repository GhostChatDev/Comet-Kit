"""The New face page's head, made from the MakeHuman base model (CC0).

Run: blender-python tools/newface.py, with the MakeHuman repository cloned to /tmp/mh/m.
"""
import json
import math
import struct

import bpy
from mathutils import Vector, noise

ROOT = '/tmp/mh/m/makehuman/data/'


def read_obj(path):
    verts, uvs, faces, group = [], [], [], ''
    for line in open(path):
        part = line.split()
        if not part:
            continue
        if part[0] == 'v':
            verts.append(Vector(map(float, part[1:4])))
        elif part[0] == 'vt':
            uvs.append(tuple(map(float, part[1:3])))
        elif part[0] == 'g':
            group = part[1]
        elif part[0] == 'f':
            refs = [p.split('/') for p in part[1:]]
            faces.append((group, [int(r[0]) - 1 for r in refs],
                          [int(r[1]) - 1 if len(r) > 1 and r[1] else 0 for r in refs]))
    return verts, uvs, faces


verts, uvs, faces = read_obj(ROOT + '3dobjs/base.obj')
for name, weight in (('caucasian-female-young', 1.0),
                     ('universal-female-young-averagemuscle-averageweight', 1.0)):
    for line in open(ROOT + f'targets/macrodetails/{name}.target'):
        if line[0].isdigit():
            i, x, y, z = line.split()[:4]
            verts[int(i)] += Vector((float(x), float(y), float(z))) * weight


def up(v):  # Y up (MakeHuman) to Z up (Blender), facing -Y
    return Vector((v.x, -v.z, v.y))


def middle(group):
    ids = {i for g, f, _ in faces if g == group for i in f}
    return up(sum((verts[i] for i in ids), Vector()) / len(ids))


eyes = [middle('joint-l-eye'), middle('joint-r-eye')]
eye_z = eyes[0].z
teeth = (middle('helper-upper-teeth') + middle('helper-lower-teeth')) / 2


def mesh(name, points, polys, uv_polys=None, uv=None):
    used = sorted({i for f in polys for i in f})
    index = {old: new for new, old in enumerate(used)}
    data = bpy.data.meshes.new(name)
    data.from_pydata([points[i] for i in used], [], [[index[i] for i in f] for f in polys])
    if uv:
        layer = data.uv_layers.new()
        loops = [t for f in uv_polys for t in f]
        for loop, t in zip(layer.data, loops):
            loop.uv = uv[t]
    for p in data.polygons:
        p.use_smooth = True
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    return obj


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
body = mesh('body', [up(v) for v in verts], [f for g, f, _ in faces if g == 'body'])
sub = body.modifiers.new('sub', 'SUBSURF')
sub.levels = sub.render_levels = 1
bpy.context.view_layer.objects.active = body
bpy.ops.object.modifier_apply(modifier='sub')


def soft(d):
    return max(0.0, min(1.0, 1.5 - d * 1.5))


def mix(a, b, t):
    return [x + (y - x) * t for x, y in zip(a, b)]


skin, lip, blush, brow = (0.55, 0.30, 0.21), (0.42, 0.075, 0.085), (0.52, 0.19, 0.15), (0.05, 0.025, 0.015)
# the lips sit in front of the teeth
front = min(v.co.y for v in body.data.vertices if abs(v.co.x) < 0.05 and abs(v.co.z - teeth.z) < 0.15)
color = body.data.color_attributes.new('tone', 'FLOAT_COLOR', 'POINT')
for i, v in enumerate(body.data.vertices):
    p = v.co
    c = mix(skin, (skin[0] * 0.85, skin[1] * 0.8, skin[2] * 0.8), max(0, noise.noise(p * 9)) * 0.5)
    if p.y < front + 0.45:
        bow = 0.022 * math.cos(p.x * 24) if p.z > teeth.z else 0
        lips = math.hypot(p.x / 0.235, (p.z - teeth.z + 0.028 - bow) / 0.105)
        c = mix(c, lip, soft(lips) * 0.95)
    for e in eyes:
        side = 1 if e.x > 0 else -1
        c = mix(c, blush, soft(math.hypot((p.x - e.x * 1.3) / 0.26, (p.z - (eye_z - 0.34)) / 0.2)) * 0.3)
        u = (p.x - e.x) * side  # 0 at the eye, growing outward
        if -0.19 < u < 0.27 and p.y < e.y + 0.05:
            arch = eye_z + 0.19 + 0.045 * math.sin((u + 0.19) / 0.46 * math.pi * 0.85)
            thick = 0.042 * (1 - 0.6 * (u + 0.19) / 0.46)
            grain = 0.75 + 0.25 * noise.noise(Vector((u * 90, p.z * 30, 0)))
            c = mix(c, brow, soft(abs(p.z - arch) / thick) * grain)
    color.data[i].color = (*c, 1)


def material(name, roughness, image=None, attribute=None, sss=0.0, plain=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes = m.node_tree.nodes
    bsdf = nodes['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = roughness
    if plain:
        bsdf.inputs['Base Color'].default_value = (*plain, 1)
    if sss:
        bsdf.inputs['Subsurface Weight'].default_value = sss
        bsdf.inputs['Subsurface Scale'].default_value = 0.12
    source = None
    if image:
        source = nodes.new('ShaderNodeTexImage')
        source.image = bpy.data.images.load(image)
    if attribute:
        source = nodes.new('ShaderNodeAttribute')
        source.attribute_name = attribute
    if source:
        m.node_tree.links.new(source.outputs['Color'], bsdf.inputs['Base Color'])
    return m


body.data.materials.append(material('skin', 0.5, attribute='tone', sss=0.35))

ev, euv, ef = read_obj(ROOT + 'eyes/high-poly/high-poly.obj')
ev = [up(v) for v in ev]
for e in eyes:
    side = [i for i, v in enumerate(ev) if (v.x > 0) == (e.x > 0)]
    lo = Vector(map(min, zip(*(ev[i] for i in side))))
    hi = Vector(map(max, zip(*(ev[i] for i in side))))
    shift = e - (lo + hi) / 2
    for i in side:
        ev[i] = ev[i] + shift
for e, g in zip(eyes, ('helper-l-eye', 'helper-r-eye')):
    want = [up(verts[i]) for gg, f, _ in faces if gg == g for i in f]
    side = [i for i, v in enumerate(ev) if (v.x > 0) == (e.x > 0)]
    if want:
        c = (Vector(map(min, zip(*want))) + Vector(map(max, zip(*want)))) / 2
        k = (max(v.x for v in want) - min(v.x for v in want)) / (max(ev[i].x for i in side) - min(ev[i].x for i in side))
        for i in side:
            ev[i] = c + (ev[i] - e) * k
ball = mesh('eyes', ev, [f for _, f, _ in ef], [t for _, _, t in ef], euv)
iris = material('iris', 0.08, image=ROOT + 'eyes/materials/brown_eye.png')
tex = next(n for n in iris.node_tree.nodes if n.type == 'TEX_IMAGE')
iris.node_tree.links.new(tex.outputs['Alpha'], iris.node_tree.nodes['Principled BSDF'].inputs['Alpha'])
ball.data.materials.append(iris)

# hair: a shell over the skull, grown out of the head, with strands
top = max(v.co.z for v in body.data.vertices)
bm_v = [v.co.copy() for v in body.data.vertices]
normals = [v.normal.copy() for v in body.data.vertices]


def scalp(p):
    x, deep = abs(p.x), p.y - eyes[0].y  # deep: how far behind the eyes
    if x > 0.62 and eye_z - 0.55 < p.z < eye_z + 0.12 and 0.6 < deep < 1.35:
        return False  # the ears stay free
    front = eye_z + 0.6 - 0.5 * max(0, x - 0.35) + 0.035 * noise.noise(Vector((x * 9, 3, 0))) + (0.07 if p.x > 0.2 else 0)
    side = max(0.0, min(1.0, (deep - 0.05) / 0.35))
    back = max(0.0, min(1.0, (deep - 1.1) / 0.4))
    line = front + (eye_z + 0.05 - front) * side
    return p.z > line + (eye_z - 0.6 - line) * back


keep = [list(f.vertices) for f in body.data.polygons if all(scalp(bm_v[i]) for i in f.vertices)]
grown = [p + n * (0.05 + 0.025 * noise.noise(Vector((math.atan2(p.x, p.y - 0.2) * 14, p.z * 2, 0))))
         for p, n in zip(bm_v, normals)]
hair = mesh('hair', grown, keep)
hair.data.materials.append(material('hair', 0.4, plain=(0.045, 0.018, 0.008)))

# keep head and shoulders, and write them for the web page: metres, Y up
OUT = 'site/assets/newface/'
low = eye_z - 1.75


def linear_to_byte(c):
    return round(255 * (12.92 * c if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055))


def part(obj, tone=None, uv=False):
    data = obj.data
    data.calc_loop_triangles()
    seen, pos, nor, col, tex, index = {}, [], [], [], [], []
    normals = [v.normal for v in data.vertices]
    for tri in data.loop_triangles:
        if max(data.vertices[i].co.z for i in tri.vertices) < low:
            continue
        for i, loop in zip(tri.vertices, tri.loops):
            t = tuple(round(x, 4) for x in data.uv_layers[0].data[loop].uv) if uv else None
            if (i, t) not in seen:
                seen[(i, t)] = len(seen)
                p, n = data.vertices[i].co, normals[i]
                pos.extend(round(x * 1000) for x in (p.x / 10, (p.z - eye_z) / 10, -p.y / 10 - 0.1))
                nor.extend(round(x * 100) for x in (n.x, n.z, -n.y))
                if tone:
                    col.extend(linear_to_byte(c) for c in tone.data[i].color[:3])
                if uv:
                    tex.extend(t)
            index.append(seen[(i, t)])
    return {'pos': pos, 'nor': nor, 'col': col, 'uv': tex, 'index': index}


head = {'skin': part(body, tone=body.data.color_attributes['tone']), 'hair': part(hair), 'eyes': part(ball, uv=True)}


def write_glb(path, parts):
    blob, views, accessors, meshes = bytearray(), [], [], []

    def add(values, kind, size, code):
        views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(values) * 4})
        blob.extend(struct.pack(f'<{len(values)}{code}', *values))
        item = {'bufferView': len(views) - 1, 'componentType': 5126 if code == 'f' else 5125,
                'count': len(values) // size, 'type': kind}
        if size == 3:
            item['min'] = [min(values[i::3]) for i in range(3)]
            item['max'] = [max(values[i::3]) for i in range(3)]
        accessors.append(item)
        return len(accessors) - 1

    for name, m in parts.items():
        attrs = {'POSITION': add([v / 1000 for v in m['pos']], 'VEC3', 3, 'f'),
                 'NORMAL': add([v / 100 for v in m['nor']], 'VEC3', 3, 'f')}
        if m['col']:  # glTF wants linear colour
            flat = [c / 255 for c in m['col']]
            attrs['COLOR_0'] = add([c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in flat], 'VEC3', 3, 'f')
        if m['uv']:  # glTF counts v from the top
            attrs['TEXCOORD_0'] = add([v if i % 2 == 0 else 1 - v for i, v in enumerate(m['uv'])], 'VEC2', 2, 'f')
        meshes.append({'name': name, 'primitives': [{'attributes': attrs, 'indices': add(m['index'], 'SCALAR', 1, 'I')}]})
    doc = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(meshes)))}],
           'nodes': [{'mesh': i, 'name': m['name']} for i, m in enumerate(meshes)], 'meshes': meshes,
           'accessors': accessors, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
    text = json.dumps(doc, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as out:
        out.write(struct.pack('<III', 0x46546C67, 2, 28 + len(text) + len(blob)))
        out.write(struct.pack('<II', len(text), 0x4E4F534A) + text)
        out.write(struct.pack('<II', len(blob), 0x004E4942) + blob)


write_glb(OUT + 'head.glb', head)
img = bpy.data.images.load(ROOT + 'eyes/materials/brown_eye.png')
img.scale(512, 512)
img.filepath_raw, img.file_format = OUT + 'eye.png', 'PNG'
img.save()
print('triangles', {k: len(v['index']) // 3 for k, v in head.items()})
