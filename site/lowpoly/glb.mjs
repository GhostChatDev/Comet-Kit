// A low-poly person as one game file: one skin on bones, a small picture of flat colours, and every move
// of Comet Kit inside. One unit is one metre. The same code in a browser and in Node.
import { SHADES, sub, cross, unit } from "./shapes.mjs";
import { PERSON, clipsOf } from "./make.mjs";
import { TALL } from "./rig.mjs";
import { pngBytes } from "../png.js";
import { quaternionOf } from "../rig.js";
import { travelOf } from "../moves-more.js";

const CELL = PERSON / TALL, SWATCH = 4;
const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/** The picture of colours: one row for each colour, one little square for each of its shades. */
async function palette(colours) {
  const width = SHADES.length * SWATCH, height = Math.max(1, colours.length) * SWATCH, rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    const hex = colours[Math.floor(y / SWATCH)], k = SHADES[Math.floor(x / SWATCH)];
    rgba.set([...[1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))), 255], (y * width + x) * 4);
  }
  return pngBytes({ rgba, width, height });
}

/** { glb, triangles, moves, speed (metres a second) }; `height` in metres to the crown. */
export async function personGlb(model, { height = PERSON } = {}) {
  const cell = (CELL * height) / PERSON, { rig, mesh } = model, joint = Object.fromEntries(rig.joints.map((j, i) => [j.name, i]));
  const colours = [...new Set(mesh.tris.map((t) => t.colour.toLowerCase()))];
  const chunks = [], bufferViews = [], accessors = [];
  let length = 0;
  const view = (bytes) => {
    const pad = (4 - (bytes.length % 4)) % 4;
    bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.length });
    chunks.push(bytes, new Uint8Array(pad));
    length += bytes.length + pad;
    return bufferViews.length - 1;
  };
  const add = (typed, type, componentType, more = {}) => {
    const size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type];
    accessors.push({ bufferView: view(new Uint8Array(typed.buffer, typed.byteOffset, typed.byteLength)), componentType, type, count: typed.length / size, ...more });
    return accessors.length - 1;
  };

  const primitive = (tris, material) => {
    const n = tris.length * 3, position = new Float32Array(n * 3), normal = new Float32Array(n * 3), uv = new Float32Array(n * 2), joints = new Uint8Array(n * 4), weights = new Float32Array(n * 4);
    tris.forEach((tri, t) => {
      const face = unit(cross(sub(tri.p[1], tri.p[0]), sub(tri.p[2], tri.p[0])));
      const at = [(tri.shade + 0.5) / SHADES.length, (colours.indexOf(tri.colour.toLowerCase()) + 0.5) / colours.length];
      tri.p.forEach((p, v) => {
        const i = t * 3 + v;
        position.set(p.map((x) => x * cell), i * 3);
        normal.set(face, i * 3);
        uv.set(at, i * 2);
        tri.weights[v].filter(([, share]) => share > 0).slice(0, 4).forEach(([name, share], k) => { joints[i * 4 + k] = joint[name]; weights[i * 4 + k] = share; });
      });
    });
    const span = (pick) => [0, 1, 2].map((k) => position.reduce((m, v, i) => (i % 3 === k ? pick(m, v) : m), position[k]));
    return {
      attributes: { POSITION: add(position, "VEC3", 5126, { min: span(Math.min), max: span(Math.max) }), NORMAL: add(normal, "VEC3", 5126), TEXCOORD_0: add(uv, "VEC2", 5126), JOINTS_0: add(joints, "VEC4", 5121), WEIGHTS_0: add(weights, "VEC4", 5126) },
      material,
    };
  };
  const picture = view(await palette(colours));
  const paint = { name: "paint", pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.85 } };
  const materials = [paint], primitives = [primitive(mesh.tris.filter((t) => !t.glow && !t.metal), 0)];
  const steel = mesh.tris.filter((t) => t.metal && !t.glow);
  if (steel.length) primitives.push(primitive(steel, materials.push({ name: "steel", pbrMetallicRoughness: { ...paint.pbrMetallicRoughness, metallicFactor: 0.55, roughnessFactor: 0.38 } }) - 1));
  const shining = mesh.tris.filter((t) => t.glow);
  if (shining.length) { primitives.push(primitive(shining, materials.push({ ...paint, name: "glow", emissiveTexture: { index: 0 }, emissiveFactor: [0.6, 0.6, 0.6] }) - 1)); }

  // The bones: each placed from its parent, and the way back to where the skin was made.
  const pivot = Object.fromEntries(rig.joints.map((j) => [j.name, j.pivot]));
  const nodes = rig.joints.map((j) => ({ name: j.name, translation: j.pivot.map((v, i) => (v - (pivot[j.parent]?.[i] ?? 0)) * cell), children: [] }));
  rig.joints.forEach((j, i) => { if (j.parent) nodes[joint[j.parent]].children.push(i); });
  for (const node of nodes) if (!node.children.length) delete node.children;
  const back = new Float32Array(rig.joints.length * 16);
  rig.joints.forEach((j, i) => back.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...j.pivot.map((v) => -v * cell), 1], i * 16));
  const skinNode = nodes.push({ name: model.name, mesh: 0, skin: 0 }) - 1;

  const clips = clipsOf(model).map((c) => ({ ...c, poses: Array.from({ length: c.frames + 1 }, (_, f) => c.pose(f / c.frames)) }));
  const any = clips.flatMap((c) => c.poses);
  const moved = rig.joints.flatMap((j) => [
    ...(any.some((p) => p[j.name]) ? [[j.name, "rotation", "VEC4", (p) => quaternionOf(p[j.name] || {})]] : []),
    ...(any.some((p) => p[j.name]?.dx || p[j.name]?.dy || p[j.name]?.dz) ? [[j.name, "translation", "VEC3", (p) => { const d = p[j.name] || {}; return nodes[joint[j.name]].translation.map((v, i) => v + [d.dx, d.dy, d.dz].map((x) => (x || 0) * cell)[i]); }]] : []),
  ]);
  const clock = new Map();
  const times = (list) => {
    if (!clock.has(`${list}`)) clock.set(`${list}`, add(new Float32Array(list), "SCALAR", 5126, { min: [0], max: [Math.fround(list.at(-1))] }));
    return clock.get(`${list}`);
  };
  const animations = clips.map(({ id, seconds, frames, loop, poses }) => {
    const samplers = [], channels = [];
    for (const [name, path, type, value] of moved) {
      let values = poses.map(value);
      const still = values.every((v) => `${v}` === `${values[0]}`);
      if (still) values = [values[0], values[0]];
      samplers.push({ input: times(still ? [0, seconds] : poses.map((_, f) => (f / frames) * seconds)), output: add(new Float32Array(values.flat()), type, 5126), interpolation: "LINEAR" });
      channels.push({ sampler: samplers.length - 1, target: { node: joint[name], path } });
    }
    return { name: loop ? `${id}-loop` : id, samplers, channels }; // Godot reads "-loop" as "go round"
  });

  const json = {
    asset: { version: "2.0", generator: "Comet Kit", copyright: "Made with Comet Kit, copyright (c) 2026 GhostChat. What you make with it is yours, also to sell." },
    scene: 0, scenes: [{ name: model.name, nodes: [joint.root, skinNode] }], nodes,
    meshes: [{ name: model.name, primitives }],
    skins: [{ joints: rig.joints.map((_, i) => i), inverseBindMatrices: add(back, "MAT4", 5126), skeleton: joint.root }],
    materials, textures: [{ source: 0, sampler: 0 }], samplers: [{ magFilter: 9728, minFilter: 9728 }], images: [{ mimeType: "image/png", bufferView: picture }],
    animations, accessors, bufferViews, buffers: [{ byteLength: length }],
  };
  const encoder = new TextEncoder();
  let text = JSON.stringify(json);
  text += " ".repeat((4 - (encoder.encode(text).length % 4)) % 4);
  const words = encoder.encode(text), glb = new Uint8Array(28 + words.length + length), head = new DataView(glb.buffer);
  [0x46546c67, 2, glb.length, words.length, 0x4e4f534a].forEach((v, i) => head.setUint32(i * 4, v, true));
  glb.set(words, 20);
  head.setUint32(20 + words.length, length, true);
  head.setUint32(24 + words.length, 0x004e4942, true);
  chunks.reduce((at, chunk) => { glb.set(chunk, at); return at + chunk.length; }, 28 + words.length);
  const speed = Object.fromEntries(clipsOf(model).filter((c) => c.id === "walk" || c.id === "run").map((c) => [c.id, +((travelOf(rig, c.id, c.frames, c.pose).reduce((a, b) => a + b, 0) * cell) / c.seconds).toFixed(2)]));
  return { glb, triangles: mesh.tris.length, moves: clips.map((c) => c.id), speed, bones: rig.joints.length };
}
