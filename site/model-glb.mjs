// A hero as a game model: one GLB with its parts on joints, one named material for each colour, and
// its moves inside. One unit is one metre. Runs in a browser and in Node.
import { quaternionOf } from "./rig.js";
import { flatFaces } from "./flat-faces.mjs";

export const CELL = 0.025; // metres to one block cell
const FLOAT = 5126, USHORT = 5123, UINT = 5125;
const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const srgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
/** Linear light [r, g, b] back to "#rrggbb". */
export const hexOf = (rgb) => `#${Array.from(rgb, (c) => Math.round(srgb(c) * 255).toString(16).padStart(2, "0")).join("")}`;

// One indexed mesh from the corners of the listed triangles; equal corners are written once.
function weld({ position, normal }, triangles, pivot, cell) {
  const seen = new Map(), out = { position: [], normal: [], index: [] };
  for (const t of triangles) for (let v = t * 9; v < t * 9 + 9; v += 3) {
    const p = [0, 1, 2].map((i) => Math.fround((position[v + i] - pivot[i]) * cell));
    const n = [0, 1, 2].map((i) => Math.round(normal[v + i] * 1000) / 1000);
    const key = `${p}|${n}`;
    if (!seen.has(key)) {
      seen.set(key, seen.size);
      out.position.push(...p);
      out.normal.push(...n);
    }
    out.index.push(seen.get(key));
  }
  return out;
}

/**
 * `meshes` = [{ name, position, normal, hex, cubes? }] in cells, `hex` one colour for each triangle; `rig` from rigOf().
 * `clips` = [{ id, seconds, frames, loop, pose(t) }]; `paints` names colours; `quarter` turns the hero to look to +x.
 * `cell` is the size of one block cell in metres.
 */
export function glbOf(name, meshes, rig, { clips, paints = {}, quarter = false, cell = CELL }) {
  const chunks = [], bufferViews = [], accessors = [];
  let length = 0;
  const add = (typed, type, componentType, more = {}) => {
    const bytes = new Uint8Array(typed.buffer, typed.byteOffset, typed.byteLength);
    const pad = (4 - (bytes.length % 4)) % 4;
    bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.length });
    chunks.push(bytes, new Uint8Array(pad));
    length += bytes.length + pad;
    accessors.push({ bufferView: bufferViews.length - 1, componentType, type, count: typed.length / { SCALAR: 1, VEC3: 3, VEC4: 4 }[type], ...more });
    return accessors.length - 1;
  };

  // Joint nodes first, each placed from its parent; then one mesh node under its joint.
  const pivots = Object.fromEntries(rig.joints.map((j) => [j.name, j.pivot]));
  const nodes = rig.joints.map((j) => ({ name: `${j.name} joint`, translation: j.pivot.map((v, i) => (v - (pivots[j.parent]?.[i] ?? (i === 1 ? 0 : v))) * cell), children: [] }));
  const joint = Object.fromEntries(rig.joints.map((j, i) => [j.name, i]));
  rig.joints.forEach((j, i) => { if (j.parent) nodes[joint[j.parent]].children.push(i); });

  let triangles = 0;
  const materials = [], paintOf = new Map();
  // A colour of the hero keeps the recipe's name for it ("main", "skin"). Its lighter and darker
  // shades are materials of their own, named colour_rrggbb, so repainting a name leaves those.
  const material = (hex) => {
    if (!paintOf.has(hex)) {
      const named = Object.keys(paints).find((k) => String(paints[k]).toLowerCase() === hex) || `colour_${hex.slice(1)}`;
      paintOf.set(hex, materials.push({ name: named, pbrMetallicRoughness: { baseColorFactor: [...channels(hex).map(linear), 1], metallicFactor: 0, roughnessFactor: 0.7 } }) - 1);
    }
    return paintOf.get(hex);
  };
  const out = meshes.map((mesh) => {
    const at = rig.of[mesh.name], colours = new Map();
    mesh.hex.forEach((hex, t) => { if (colours.has(hex)) colours.get(hex).push(t); else colours.set(hex, [t]); });
    const primitives = [...colours].map(([hex, list]) => {
      const soup = mesh.cubes ? flatFaces(mesh, list) : mesh;
      const made = weld(soup, mesh.cubes ? [...Array(soup.position.length / 9).keys()] : list, pivots[at], cell);
      const position = new Float32Array(made.position);
      const span = (pick) => [0, 1, 2].map((i) => position.reduce((m, v, k) => (k % 3 === i ? pick(m, v) : m), position[i]));
      const attributes = { POSITION: add(position, "VEC3", FLOAT, { min: span(Math.min), max: span(Math.max) }) };
      attributes.NORMAL = add(new Float32Array(made.normal), "VEC3", FLOAT);
      const short = position.length / 3 < 65536;
      const indices = add(short ? new Uint16Array(made.index) : new Uint32Array(made.index), "SCALAR", short ? USHORT : UINT);
      triangles += made.index.length / 3;
      return { attributes, indices, material: material(hex) };
    });
    nodes[joint[at]].children.push(nodes.length);
    nodes.push({ name: mesh.name, mesh: nodes.length - rig.joints.length });
    return { name: mesh.name, primitives };
  });
  const posed = clips.map((clip) => ({ ...clip, poses: Array.from({ length: clip.frames + 1 }, (_, f) => clip.pose(f / clip.frames)) }));
  for (const node of nodes) if (node.children && !node.children.length) delete node.children;

  // Every clip sets every joint that any clip moves: a game keeps what a clip leaves out.
  const any = posed.flatMap((c) => c.poses);
  const moved = rig.joints.flatMap((j) => [
    ...(any.some((p) => p[j.name]) ? [[j.name, "rotation", "VEC4", (p) => quaternionOf(p[j.name] || {})]] : []),
    ...(any.some((p) => p[j.name]?.dy || p[j.name]?.dx || p[j.name]?.dz) ? [[j.name, "translation", "VEC3", (p) => {
      const [x, y, z] = nodes[joint[j.name]].translation;
      const { dx = 0, dy = 0, dz = 0 } = p[j.name] || {};
      return [x + dx * cell, y + dy * cell, z + dz * cell];
    }]] : []),
  ]);
  const clock = new Map(); // the same moments are written once
  const times = (list) => {
    if (!clock.has(`${list}`)) clock.set(`${list}`, add(new Float32Array(list), "SCALAR", FLOAT, { min: [0], max: [Math.fround(list.at(-1))] }));
    return clock.get(`${list}`);
  };
  const animations = posed.map(({ id, seconds, frames, loop, poses }) => {
    const all = poses.map((_, f) => (f / frames) * seconds), samplers = [], channels_ = [];
    for (const [who, path, type, value] of moved) {
      let values = poses.map(value);
      const still = values.every((v) => `${v}` === `${values[0]}`);
      if (still) values = [values[0], values[0]];
      samplers.push({ input: times(still ? [0, seconds] : all), output: add(new Float32Array(values.flat()), type, FLOAT), interpolation: "LINEAR" });
      channels_.push({ sampler: samplers.length - 1, target: { node: joint[who], path } });
    }
    // Godot reads "-loop" as "go round" and names the clip without it.
    return { name: loop ? `${id}-loop` : id, samplers, channels: channels_ };
  });

  // The whole hero turned a quarter, so no move has to know which way it looks.
  const top = quarter ? nodes.push({ name: "facing", rotation: [0, Math.SQRT1_2, 0, Math.SQRT1_2], children: [joint.root] }) - 1 : joint.root;

  const json = {
    asset: { version: "2.0", generator: "Comet Kit", copyright: "Made with Comet Kit, copyright (c) 2026 GhostChat. What you make with it is yours, also to sell." },
    scene: 0, scenes: [{ name, nodes: [top] }], nodes, meshes: out, animations,
    materials,
    accessors, bufferViews, buffers: [{ byteLength: length }],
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
  return { glb, triangles };
}
