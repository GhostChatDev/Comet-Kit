// A clay hero as one GLB: a single skin on its bones, its pictures, and its moves. One unit is one metre, it looks to +z.
import { times, turned } from "./turns.js";

const FLOAT = 5126, UINT = 5125, BYTE = 5121, WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const flip = (m) => [0, 1, 2].map((r) => m.map((row) => row[r]));

/** A turn as a quaternion [x, y, z, w]. */
export function spinOf(m) {
  const t = m[0][0] + m[1][1] + m[2][2], q = [0, 0, 0, 0];
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(m[2][1] - m[1][2]) / s, (m[0][2] - m[2][0]) / s, (m[1][0] - m[0][1]) / s, s / 4]; }
  const i = m[0][0] > m[1][1] && m[0][0] > m[2][2] ? 0 : m[1][1] > m[2][2] ? 1 : 2, j = (i + 1) % 3, k = (i + 2) % 3, s = Math.sqrt(1 + m[i][i] - m[j][j] - m[k][k]) * 2;
  q[i] = s / 4; q[j] = (m[j][i] + m[i][j]) / s; q[k] = (m[k][i] + m[i][k]) / s; q[3] = (m[k][j] - m[j][k]) / s;
  return q;
}

/** `skin` = { pos, nrm, tan, uv, joints, weights, idx }; `moves` = [{ id, loop, times, poses }]; `pngs` = colour, relief, shade; `cell` = metres to a cell. */
export function clayGlb(name, skin, bones, moves, pngs, { cell, middle }) {
  const chunks = [], bufferViews = [], accessors = [];
  let length = 0;
  const put = (bytes, more = {}) => {
    const pad = (4 - (bytes.length % 4)) % 4;
    bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.length, ...more });
    chunks.push(bytes, new Uint8Array(pad)); length += bytes.length + pad;
    return bufferViews.length - 1;
  };
  const add = (typed, type, componentType, more = {}, view = {}) => accessors.push({ bufferView: put(new Uint8Array(typed.buffer, typed.byteOffset, typed.byteLength), view), componentType, type, count: typed.length / WIDTH[type], ...more }) - 1;

  const spot = (p) => [(p[0] - middle[0]) * cell, p[1] * cell, (p[2] - middle[1]) * cell], place = Object.fromEntries(bones.map((b, i) => [b.name, i]));
  const pivots = Object.fromEntries(bones.map((b) => [b.name, spot(b.pivot)]));
  const nodes = bones.map((b) => ({ name: b.name, translation: pivots[b.name].map((v, i) => v - (pivots[b.parent]?.[i] ?? 0)) }));
  bones.forEach((b, i) => { if (b.parent) (nodes[place[b.parent]].children ||= []).push(i); });
  const undo = new Float32Array(bones.flatMap((b) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...pivots[b.name].map((v) => -v), 1]));

  const pos = new Float32Array(skin.pos.length);
  for (let i = 0; i < pos.length; i += 3) pos.set(spot([skin.pos[i], skin.pos[i + 1], skin.pos[i + 2]]), i);
  const span = (pick) => [0, 1, 2].map((c) => { let m = pos[c]; for (let i = c; i < pos.length; i += 3) m = pick(m, pos[i]); return m; });
  const attributes = {
    POSITION: add(pos, "VEC3", FLOAT, { min: span(Math.min), max: span(Math.max) }, { target: 34962 }), NORMAL: add(new Float32Array(skin.nrm), "VEC3", FLOAT, {}, { target: 34962 }),
    TANGENT: add(new Float32Array(skin.tan), "VEC4", FLOAT, {}, { target: 34962 }), TEXCOORD_0: add(new Float32Array(skin.uv), "VEC2", FLOAT, {}, { target: 34962 }),
    JOINTS_0: add(new Uint8Array(skin.joints), "VEC4", BYTE, {}, { target: 34962 }), WEIGHTS_0: add(new Float32Array(skin.weights), "VEC4", FLOAT, {}, { target: 34962 }),
  };
  const indices = add(new Uint32Array(skin.idx), "SCALAR", UINT, {}, { target: 34963 });
  const images = ["base", "normal", "orm"].map((k, i) => ({ name: `clay_${k}`, mimeType: "image/png", bufferView: put(pngs[i]) }));

  const animations = moves.map(({ id, loop, times: clock, poses }) => {
    const input = add(new Float32Array(clock), "SCALAR", FLOAT, { min: [0], max: [Math.fround(clock.at(-1))] }), still = add(new Float32Array([0, clock.at(-1)]), "SCALAR", FLOAT, { min: [0], max: [Math.fround(clock.at(-1))] }), samplers = [], channels = [];
    const track = (node, path, type, list) => {
      const same = list.every((v) => v.every((n, i) => Math.abs(n - list[0][i]) < 1e-5)), values = same ? [list[0], list[0]] : list;
      channels.push({ sampler: samplers.push({ input: same ? still : input, output: add(new Float32Array(values.flat()), type, FLOAT), interpolation: "LINEAR" }) - 1, target: { node, path } });
    };
    bones.forEach((b, i) => {
      const up = poses.map((pose) => (b.parent ? pose[b.parent] : { m: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], p: [middle[0], 0, middle[1]] }));
      let last = null; // the same turn has two quaternions: keep to the near one
      track(i, "rotation", "VEC4", poses.map((pose, f) => { let q = spinOf(times(flip(up[f].m), pose[b.name].m)); if (last && q.reduce((s, v, k) => s + v * last[k], 0) < 0) q = q.map((v) => -v); last = q; return q; }));
      const ways = poses.map((pose, f) => turned(flip(up[f].m), pose[b.name].p.map((v, k) => v - up[f].p[k])).map((v) => v * cell));
      if (ways.some((v) => v.some((n, k) => Math.abs(n - nodes[i].translation[k]) > 1e-4)) || b.name === "root") track(i, "translation", "VEC3", ways);
    });
    return { name: loop ? `${id}-loop` : id, samplers, channels }; // Godot reads "-loop" as "go round"
  });

  const mesh = nodes.push({ name, mesh: 0, skin: 0 }) - 1;
  const json = {
    asset: { version: "2.0", generator: "Comet Kit", copyright: "Made with Comet Kit, copyright (c) 2026 GhostChat. What you make with it is yours, also to sell." },
    scene: 0, scenes: [{ name, nodes: [0, mesh] }], nodes, animations, accessors, bufferViews, images,
    skins: [{ name: "bones", skeleton: 0, joints: bones.map((_, i) => i), inverseBindMatrices: add(undo, "MAT4", FLOAT) }],
    meshes: [{ name, primitives: [{ attributes, indices, material: 0 }] }],
    samplers: [{ magFilter: 9729, minFilter: 9987 }], textures: images.map((_, source) => ({ source, sampler: 0 })),
    materials: [{ name: "clay", pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, metallicRoughnessTexture: { index: 2 } }, normalTexture: { index: 1 }, occlusionTexture: { index: 2, strength: 0.7 } }],
    buffers: [{ byteLength: length }],
  };
  const encoder = new TextEncoder();
  let text = JSON.stringify(json);
  text += " ".repeat((4 - (encoder.encode(text).length % 4)) % 4);
  const words = encoder.encode(text), glb = new Uint8Array(28 + words.length + length), head = new DataView(glb.buffer);
  [0x46546c67, 2, glb.length, words.length, 0x4e4f534a].forEach((v, i) => head.setUint32(i * 4, v, true));
  glb.set(words, 20);
  head.setUint32(20 + words.length, length, true); head.setUint32(24 + words.length, 0x004e4942, true);
  chunks.reduce((at, chunk) => { glb.set(chunk, at); return at + chunk.length; }, 28 + words.length);
  return glb;
}
