// A built person as one GLB: skin, bones, live shape sliders and moods, the three moves and a
// blink. Pictures go in as the files they are. Same person, same bytes.
import { buildPerson, lookOf, LIVE } from "./person-kit.js";
import { rigOf, moveOf, MOVES } from "./person-moves.js";

const linear = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const KIND = { 5126: Float32Array, 5123: Uint16Array, 5121: Uint8Array };
const BLINKS = [[0, 0], [1.6, 0], [1.68, 1], [1.76, 1], [1.88, 0], [3.9, 0], [3.98, 1], [4.04, 1], [4.16, 0]];

/** `read(file)` gives the bytes of a picture (Uint8Array), on the page by fetch, in Node from disk. */
export async function personGlb(kit, person, read, { name = "Hero" } = {}) {
  const built = buildPerson(kit, person, { morphs: [...LIVE, ...Object.keys(kit.moods)] }), parts = [], bufferViews = [], accessors = [];
  let long = 0;
  const view = (bytes, target) => {
    const pad = (4 - (bytes.length % 4)) % 4;
    bufferViews.push({ buffer: 0, byteOffset: long, byteLength: bytes.length, ...(target ? { target } : {}) });
    parts.push(bytes, new Uint8Array(pad)); long += bytes.length + pad;
    return bufferViews.length - 1;
  };
  const put = (list, type, componentType = 5126, { target, bounds, normalized } = {}) => {
    const arr = KIND[componentType].from(list), wide = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type], a = { bufferView: view(new Uint8Array(arr.buffer), target), componentType, count: arr.length / wide, type };
    if (normalized) a.normalized = true;
    if (bounds) { a.min = Array(wide).fill(Infinity); a.max = Array(wide).fill(-Infinity); arr.forEach((v, i) => { a.min[i % wide] = Math.min(a.min[i % wide], v); a.max[i % wide] = Math.max(a.max[i % wide], v); }); }
    accessors.push(a);
    return accessors.length - 1;
  };
  // Shape changes touch few corners: only those are written.
  const sparse = (values, bounds) => {
    const ids = [], got = [], count = values.length / 3, lo = [0, 0, 0], hi = [0, 0, 0];
    for (let i = 0; i < count; i += 1) if (Math.abs(values[i * 3]) + Math.abs(values[i * 3 + 1]) + Math.abs(values[i * 3 + 2]) > 5e-5) { ids.push(i); for (let k = 0; k < 3; k += 1) { const v = Math.fround(values[i * 3 + k]); got.push(v); lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); } }
    if (!ids.length) { ids.push(0); got.push(0, 0, 0); }
    const a = { componentType: 5126, count, type: "VEC3", sparse: { count: ids.length, indices: { bufferView: view(new Uint8Array(Uint16Array.from(ids).buffer)), componentType: 5123 }, values: { bufferView: view(new Uint8Array(Float32Array.from(got).buffer)) } } };
    if (bounds) { a.min = lo; a.max = hi; }
    accessors.push(a);
    return accessors.length - 1;
  };
  const images = [], textures = [], known = new Map();
  const texture = async (file) => {
    if (!known.has(file)) { known.set(file, textures.length); textures.push({ source: images.length, sampler: 0 }); images.push({ name: file.split("/").pop(), mimeType: file.endsWith("png") ? "image/png" : "image/jpeg", bufferView: view(await read(file)) }); }
    return { index: known.get(file) };
  };

  const { bones, parents, joints } = built, nodes = bones.map((b, i) => {
    const p = parents[i], t = p < 0 ? joints[i] : joints[i].map((v, k) => v - joints[p][k]), children = bones.map((_, j) => j).filter((j) => parents[j] === i);
    return { name: b, translation: t.map(Math.fround), ...(children.length ? { children } : {}) };
  });
  const inverse = put(joints.flatMap(([x, y, z]) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x, -y, -z, 1]), "MAT4"), meshes = [], materials = [], shown = [], blinking = [];
  for (const m of built.meshes) {
    const look = lookOf(built.person, m.mat), pbr = { baseColorFactor: [...(look.tint ? look.tint.map(linear) : [1, 1, 1]), 1], metallicFactor: look.metal, roughnessFactor: look.rough };
    if (look.colour) pbr.baseColorTexture = await texture(look.colour);
    if (look.orm) pbr.metallicRoughnessTexture = await texture(look.orm);
    const material = { name: m.name, pbrMetallicRoughness: pbr };
    if (look.normal) material.normalTexture = await texture(look.normal);
    if (look.cut) Object.assign(material, { alphaMode: "MASK", alphaCutoff: m.cut ?? look.cut });
    if (look.soft) material.alphaMode = "BLEND";
    if (m.both) material.doubleSided = true;
    materials.push(material);
    const names = Object.keys(m.morphs), attributes = {
      POSITION: put(m.positions, "VEC3", 5126, { target: 34962, bounds: true }), NORMAL: put(m.normals, "VEC3", 5126, { target: 34962 }), TEXCOORD_0: put(m.uv, "VEC2", 5126, { target: 34962 }),
      JOINTS_0: put(m.joints, "VEC4", 5121, { target: 34962 }), WEIGHTS_0: put(m.weights, "VEC4", 5121, { target: 34962, normalized: true }),
    };
    const primitive = { attributes, indices: put(m.indices, "SCALAR", 5123, { target: 34963 }), material: materials.length - 1 }, mesh = { name: m.name, primitives: [primitive] };
    if (names.length) {
      const face = ["head", "brow", "lash"].includes(m.mat);
      primitive.targets = names.map((n) => ({ POSITION: sparse(m.morphs[n].positions, true), ...(face ? { NORMAL: sparse(m.morphs[n].normals) } : {}) }));
      mesh.weights = names.map((n) => (n === built.person.mood ? 1 : 0)); mesh.extras = { targetNames: names };
      if (names.includes("blink")) blinking.push([nodes.length, names, mesh.weights]);
    }
    meshes.push(mesh); shown.push(nodes.length);
    nodes.push({ name: m.name, mesh: meshes.length - 1, skin: 0 });
  }
  const root = nodes.length;
  nodes.push({ name, children: [0, ...shown], extras: { person: built.person } });

  const rig = rigOf(built), animations = MOVES.map((id) => {
    const move = moveOf(rig, id), n = move.frames.length, time = put(move.frames.map((_, i) => (i * move.seconds) / (n - 1)), "SCALAR", 5126, { bounds: true }), channels = [], samplers = [];
    const track = (node, path, input, output, interpolation = "LINEAR") => { channels.push({ sampler: samplers.length, target: { node, path } }); samplers.push({ input, output, interpolation }); };
    track(0, "translation", time, put(move.frames.flatMap((f) => f.hips.map((v, k) => v + joints[0][k])), "VEC3"));
    bones.forEach((_, b) => {
      let last = null;
      const q = move.frames.flatMap((f) => { let v = f.local[b]; if (last && v.reduce((s, x, k) => s + x * last[k], 0) < 0) v = v.map((x) => -x); last = v; return v; });
      // A bone that does nothing needs no track of many frames.
      const still = q.every((v, i) => Math.abs(v - q[i % 4]) < 1e-5);
      track(b, "rotation", still ? put([0, move.seconds], "SCALAR", 5126, { bounds: true }) : time, put(still ? [...q.slice(0, 4), ...q.slice(0, 4)] : q, "VEC4"));
    });
    if (id === "idle") {
      const keys = [...BLINKS, [move.seconds, 0]], input = put(keys.map(([t]) => t), "SCALAR", 5126, { bounds: true });
      for (const [node, names, rest] of blinking) track(node, "weights", input, put(keys.flatMap(([, k]) => names.map((nm, i) => (nm === "blink" ? k : rest[i] * (1 - k)))), "SCALAR"));
    }
    // Godot reads "-loop" as "goes round" and takes it off the name.
    return { name: move.loop ? `${id}-loop` : id, channels, samplers };
  });
  const json = {
    asset: { version: "2.0", generator: "Comet Kit People" }, scene: 0, scenes: [{ name, nodes: [root] }], nodes, meshes, materials, accessors, bufferViews, animations,
    skins: [{ name: "bones", joints: bones.map((_, i) => i), skeleton: 0, inverseBindMatrices: inverse }],
    images, textures, samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }], buffers: [{ byteLength: long }],
  };
  let text = new TextEncoder().encode(JSON.stringify(json));
  if (text.length % 4) { const more = new Uint8Array(text.length + 4 - (text.length % 4)).fill(32); more.set(text); text = more; }
  const out = new Uint8Array(28 + text.length + long), at = new DataView(out.buffer);
  [0x46546c67, 2, out.length, text.length, 0x4e4f534a].forEach((v, i) => at.setUint32(i * 4, v, true));
  out.set(text, 20); at.setUint32(20 + text.length, long, true); at.setUint32(24 + text.length, 0x004e4942, true);
  let place = 28 + text.length;
  for (const p of parts) { out.set(p, place); place += p.length; }
  return { glb: out, triangles: built.triangles, built };
}
