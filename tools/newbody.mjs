// The studio's person, made from the free MakeHuman body, clothes and hair (all CC0), taken as
// GLB from github.com/kblood/CharacterCreator (commit e41b9b4, folder output/).
// Run: clone it to /tmp/mh/k, `npm i --no-save meshoptimizer`, then node tools/newbody_make.mjs
// and blender-python tools/newbody_pictures.py; our own pictures: python3 tools/newbody_scarf.py
// and, for the sweater and the shoes, python3 tools/newbody_surface.py.
// Child shapes are never read: adults only.
import fs from "node:fs";
import { MeshoptSimplifier as simplify } from "meshoptimizer";
import { BONES, PARENTS } from "../site/person-bones.js";

const FROM = "/tmp/mh/k/output/", OUT = "site/assets/people/", RAW = "/tmp/mh/pictures/";
const SIZE = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const WIDE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

function open(name) {
  const file = fs.readFileSync(`${FROM}${name}.glb`), n = file.readUInt32LE(12), doc = JSON.parse(file.subarray(20, 20 + n)), bin = file.subarray(28 + n);
  const view = (i, offset, type, count, wide, stride) => {
    const v = doc.bufferViews[i], Type = SIZE[type], step = stride || v.byteStride || wide * Type.BYTES_PER_ELEMENT, out = new Float32Array(count * wide);
    for (let a = 0; a < count; a += 1) {
      const at = bin.byteOffset + (v.byteOffset || 0) + offset + a * step, one = new Type(bin.buffer.slice(at, at + wide * Type.BYTES_PER_ELEMENT));
      out.set(one, a * wide);
    }
    return out;
  };
  const read = (id) => {
    const a = doc.accessors[id], wide = WIDE[a.type];
    const out = a.bufferView === undefined ? new Float32Array(a.count * wide) : view(a.bufferView, a.byteOffset || 0, a.componentType, a.count, wide);
    if (a.sparse) {
      const s = a.sparse, at = view(s.indices.bufferView, s.indices.byteOffset || 0, s.indices.componentType, s.count, 1), v = view(s.values.bufferView, s.values.byteOffset || 0, a.componentType, s.count, wide);
      at.forEach((i, k) => out.set(v.subarray(k * wide, k * wide + wide), i * wide));
    }
    if (a.normalized) { const most = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[a.componentType]; out.forEach((x, i) => { out[i] = Math.max(x / most, -1); }); }
    return out;
  };
  return { doc, bin, read };
}

const mul = (a, b) => Array.from({ length: 16 }, (_, i) => [0, 1, 2, 3].reduce((s, k) => s + a[k * 4 + (i % 4)] * b[Math.floor(i / 4) * 4 + k], 0));
function local(n) {
  if (n.matrix) return n.matrix;
  const [x, y, z, w] = n.rotation || [0, 0, 0, 1], s = n.scale || [1, 1, 1], t = n.translation || [0, 0, 0];
  const r = [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)];
  return [r[0] * s[0], r[1] * s[0], r[2] * s[0], 0, r[3] * s[1], r[4] * s[1], r[5] * s[1], 0, r[6] * s[2], r[7] * s[2], r[8] * s[2], 0, ...t, 1];
}

/** Their bone name -> ours. */
const ours = (n) => {
  const s = n.endsWith("_r") ? "_r" : "_l", base = n.replace(/_[lr]$/, "").replace(/_0\d$/, ""), seg = +(/_0(\d)/.exec(n)?.[1] || 0);
  const map = { Root: "hips", pelvis: "hips", clavicle: "chest", upperarm: "upperarm", lowerarm: "forearm", hand: "hand", thigh: "thigh", calf: "shin", foot: "foot", ball: "toe", neck: "neck", head: "head" };
  if (base === "spine") return seg === 1 ? "spine" : "chest";
  const finger = { index: "index", middle: "middle", ring: "ring", pinky: "little", thumb: "thumb" }[base];
  const name = finger ? `${finger}${seg > 1 ? "2" : ""}` : map[base];
  return ["hips", "chest", "neck", "head"].includes(name) ? name : `${name}${s}`;
};

/** A mesh of a file in metres: corners, faces, four bones a corner, and every shape as deltas. */
export function load(file, mesh, primitives) {
  const { doc, read } = open(file), world = new Array(doc.nodes.length), parent = new Map();
  doc.nodes.forEach((n, i) => (n.children || []).forEach((c) => parent.set(c, i)));
  const place = (i) => (world[i] ||= parent.has(i) ? mul(place(parent.get(i)), local(doc.nodes[i])) : local(doc.nodes[i]));
  const node = doc.nodes.find((n) => n.mesh !== undefined && doc.meshes[n.mesh].name === mesh), skin = doc.skins[node.skin], M = mul(place(skin.joints[0]), [...read(skin.inverseBindMatrices).subarray(0, 16)]);
  const turn = (v, t) => [0, 1, 2].map((k) => M[k] * v[0] + M[4 + k] * v[1] + M[8 + k] * v[2] + (t ? M[12 + k] : 0));
  const names = doc.meshes[node.mesh].extras?.targetNames || [], out = [];
  doc.meshes[node.mesh].primitives.forEach((p, n) => {
    if (primitives && !primitives.includes(n)) return;
    const P = read(p.attributes.POSITION), N = read(p.attributes.NORMAL), uv = read(p.attributes.TEXCOORD_0), J = read(p.attributes.JOINTS_0), W = read(p.attributes.WEIGHTS_0), count = P.length / 3;
    const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), weight = [];
    for (let i = 0; i < count; i += 1) {
      pos.set(turn(P.subarray(i * 3), true), i * 3);
      const v = turn(N.subarray(i * 3)), l = Math.hypot(...v) || 1;
      nor.set(v.map((x) => x / l), i * 3);
      const sum = {};
      for (let k = 0; k < 4; k += 1) if (W[i * 4 + k] > 0) { const b = ours(doc.nodes[skin.joints[J[i * 4 + k]]].name); sum[b] = (sum[b] || 0) + W[i * 4 + k]; }
      weight.push(sum);
    }
    const shapes = Object.fromEntries((p.targets || []).map((t, k) => { const d = read(t.POSITION), to = new Float32Array(count * 3); for (let i = 0; i < count; i += 1) to.set(turn(d.subarray(i * 3)), i * 3); return [names[k] || String(k), to]; }));
    out.push({ pos, nor, uv, weight, shapes, tris: Uint32Array.from(read(p.indices)), material: p.material });
  });
  return out.length === 1 ? out[0] : join(out);
}

function join(parts) {
  let first = 0;
  const tris = [], cat = (k) => Float32Array.from(parts.flatMap((p) => [...p[k]]));
  for (const p of parts) { tris.push(...[...p.tris].map((v) => v + first)); first += p.pos.length / 3; }
  return { pos: cat("pos"), nor: cat("nor"), uv: cat("uv"), weight: parts.flatMap((p) => p.weight), tris: Uint32Array.from(tris), shapes: Object.fromEntries(Object.keys(parts[0].shapes).map((k) => [k, Float32Array.from(parts.flatMap((p) => [...p.shapes[k]]))])) };
}

/** Only the faces asked for, at most `most` of them, and only the corners those use. Corners that
 * `hold` names are never thinned out, and the rest keeps its shading. */
export async function fit(part, most, keep, hold) {
  await simplify.ready;
  let tris = part.tris;
  if (keep) { const list = []; for (let i = 0; i < tris.length; i += 3) if (keep(tris[i], tris[i + 1], tris[i + 2])) list.push(tris[i], tris[i + 1], tris[i + 2]); tris = Uint32Array.from(list); }
  const count = part.pos.length / 3, held = hold && Uint8Array.from({ length: count }, (_, i) => (hold(i) ? 1 : 0));
  if (tris.length / 3 > most) tris = (held ? simplify.simplifyWithAttributes(tris, part.pos, 3, part.nor, 3, [0.01, 0.01, 0.01], held, most * 3, 0.05, ["LockBorder"]) : simplify.simplify(tris, part.pos, 3, most * 3, 0.05, ["LockBorder"]))[0];
  if (!held && tris.length / 3 > most * 1.05) tris = simplify.simplifySloppy(tris, part.pos, 3, null, most * 3, 0.01)[0];
  const at = new Map(), ids = [];
  const index = Array.from(tris, (v) => { if (!at.has(v)) { at.set(v, ids.length); ids.push(v); } return at.get(v); });
  const pick = (a, wide) => Float32Array.from(ids.flatMap((v) => [...a.subarray(v * wide, v * wide + wide)]));
  return { ball: part.ball, pos: pick(part.pos, 3), nor: pick(part.nor, 3), uv: pick(part.uv, 2), weight: ids.map((v) => part.weight[v]), tris: Uint32Array.from(index), shapes: Object.fromEntries(Object.entries(part.shapes).map(([k, d]) => [k, pick(d, 3)])) };
}
export { open, simplify, FROM, OUT, RAW, BONES, PARENTS };
