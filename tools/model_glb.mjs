// A block or voxel hero as a game model: one GLB with its parts on joints, colours in the
// corners, and the idle, walk and strike moves inside. One unit is one metre.
import { MOVES, poseAt, quaternionOf } from "../site/rig.js";

export const CELL = 0.025; // metres to one block cell
const FLOAT = 5126, USHORT = 5123, UINT = 5125;
// glTF wants corner colours as linear light; two bytes each keep the dark ones true.
const short_ = (v) => Math.round(Math.min(1, Math.max(0, v)) * 65535);

// One indexed mesh from corner lists; equal corners are written once.
function weld({ position, normal, color }, pivot) {
  const seen = new Map(), out = { position: [], normal: [], color: [], index: [] };
  for (let v = 0; v < position.length; v += 3) {
    const p = [0, 1, 2].map((i) => Math.fround((position[v + i] - pivot[i]) * CELL));
    const n = normal ? [0, 1, 2].map((i) => Math.round(normal[v + i] * 1000) / 1000) : null;
    const c = [short_(color[v]), short_(color[v + 1]), short_(color[v + 2]), 65535];
    const key = `${p}|${n}|${c}`;
    if (!seen.has(key)) {
      seen.set(key, seen.size);
      out.position.push(...p);
      if (n) out.normal.push(...n);
      out.color.push(...c);
    }
    out.index.push(seen.get(key));
  }
  return out;
}

/** `meshes` = [{ name, position, normal?, color }] in cells; `rig` from rigOf(). */
export function glbOf(name, meshes, rig) {
  const chunks = [], bufferViews = [], accessors = [];
  let length = 0;
  const add = (typed, type, componentType, more = {}) => {
    const bytes = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
    const pad = (4 - (bytes.length % 4)) % 4;
    bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.length });
    chunks.push(bytes, Buffer.alloc(pad));
    length += bytes.length + pad;
    accessors.push({ bufferView: bufferViews.length - 1, componentType, type, count: typed.length / { SCALAR: 1, VEC3: 3, VEC4: 4 }[type], ...more });
    return accessors.length - 1;
  };

  // Joint nodes first, each placed from its parent; then one mesh node under its joint.
  const pivots = Object.fromEntries(rig.joints.map((j) => [j.name, j.pivot]));
  const nodes = rig.joints.map((j) => ({ name: `${j.name} joint`, translation: j.pivot.map((v, i) => (v - (pivots[j.parent]?.[i] ?? (i === 1 ? 0 : v))) * CELL), children: [] }));
  const joint = Object.fromEntries(rig.joints.map((j, i) => [j.name, i]));
  rig.joints.forEach((j, i) => { if (j.parent) nodes[joint[j.parent]].children.push(i); });

  let triangles = 0;
  const out = meshes.map((mesh) => {
    const at = rig.of[mesh.name], made = weld(mesh, pivots[at]);
    const position = new Float32Array(made.position);
    const span = (pick) => [0, 1, 2].map((i) => position.reduce((m, v, k) => (k % 3 === i ? pick(m, v) : m), position[i]));
    const attributes = { POSITION: add(position, "VEC3", FLOAT, { min: span(Math.min), max: span(Math.max) }) };
    // A mesh without normals is drawn flat, side by side: right for cubes, and much smaller.
    if (made.normal.length) attributes.NORMAL = add(new Float32Array(made.normal), "VEC3", FLOAT);
    attributes.COLOR_0 = add(new Uint16Array(made.color), "VEC4", USHORT, { normalized: true });
    const short = made.color.length / 4 < 65536;
    const indices = add(short ? new Uint16Array(made.index) : new Uint32Array(made.index), "SCALAR", short ? USHORT : UINT);
    triangles += made.index.length / 3;
    nodes[joint[at]].children.push(nodes.length);
    nodes.push({ name: mesh.name, mesh: nodes.length - rig.joints.length });
    return { name: mesh.name, primitives: [{ attributes, indices, material: 0 }] };
  });
  for (const node of nodes) if (node.children && !node.children.length) delete node.children;

  const animations = MOVES.map((move) => {
    const times = new Float32Array(Array.from({ length: move.frames + 1 }, (_, f) => (f / move.frames) * move.seconds));
    const input = add(times, "SCALAR", FLOAT, { min: [0], max: [times.at(-1)] });
    const poses = [...times].map((_, f) => poseAt(rig, move.id, f / move.frames));
    const samplers = [], channels = [];
    const track = (node, path, values, type) => {
      samplers.push({ input, output: add(new Float32Array(values), type, FLOAT), interpolation: "LINEAR" });
      channels.push({ sampler: samplers.length - 1, target: { node, path } });
    };
    for (const j of rig.joints) {
      if (poses.some((p) => p[j.name])) track(joint[j.name], "rotation", poses.flatMap((p) => quaternionOf(p[j.name] || {})), "VEC4");
      if (poses.some((p) => p[j.name]?.dy)) {
        const [x, y, z] = nodes[joint[j.name]].translation;
        track(joint[j.name], "translation", poses.flatMap((p) => [x, y + (p[j.name]?.dy || 0) * CELL, z]), "VEC3");
      }
    }
    return { name: move.id, samplers, channels };
  });

  const json = {
    asset: { version: "2.0", generator: "Comet Kit", copyright: "Copyright (c) 2026 Ghost Code Dev, MIT licence" },
    scene: 0, scenes: [{ name, nodes: [joint.root] }], nodes, meshes: out, animations,
    materials: [{ name: "paint", pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.7 } }],
    accessors, bufferViews, buffers: [{ byteLength: length }],
  };
  let text = JSON.stringify(json);
  text += " ".repeat((4 - (Buffer.byteLength(text) % 4)) % 4);
  const head = Buffer.alloc(20), mid = Buffer.alloc(8), body = Buffer.concat(chunks);
  [0x46546c67, 2, 28 + Buffer.byteLength(text) + body.length, Buffer.byteLength(text), 0x4e4f534a].forEach((v, i) => head.writeUInt32LE(v, i * 4));
  mid.writeUInt32LE(body.length, 0);
  mid.writeUInt32LE(0x004e4942, 4);
  return { glb: Buffer.concat([head, Buffer.from(text), mid, body]), triangles };
}
