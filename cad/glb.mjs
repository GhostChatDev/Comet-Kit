// Export parts as one GLB: each part a named node with its own colour.
// rh (after mirror y) -> GLB (x, z, -y) has determinant +1, so keep winding i, i+1, i+2.

import { toRightHanded } from "./stl.mjs";

const WORDS = {
  red: "#b5402f", orange: "#d9822b", yellow: "#e8c547", green: "#5c8f3e", blue: "#3f6fa8",
  purple: "#7d5ba6", pink: "#d98ba0", brown: "#7a5230", white: "#ede6d6", grey: "#8b8f94",
  gray: "#8b8f94", black: "#26262b",
};
const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

export function colourFactor(colour, palette = {}) {
  const hex = (palette[colour] || WORDS[colour] || colour || "#cccccc").replace("#", "");
  const n = parseInt(hex, 16);
  return [16, 8, 0].map((s) => srgbToLinear(((n >> s) & 255) / 255)).concat([1]);
}

function bounds(points) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const p of points) for (let i = 0; i < 3; i += 1) {
    min[i] = Math.min(min[i], p[i]);
    max[i] = Math.max(max[i], p[i]);
  }
  return { min, max };
}

/**
 * Build GLB bytes. heightCm sets total model height (8 cm = 0.08 m in GLB).
 * With `reference` (recipe units), that many units are `heightCm` tall instead.
 * With `groups` [{ label, names }], the parts hang under one named parent node per group.
 */
export function toGlb(parts, { palette = {}, heightCm = 8, mirror = true, reference, groups } = {}) {
  // A part that later parts cover completely has no triangles. An empty mesh is not valid GLB.
  const meshes = parts.filter((part) => !part.solid.isEmpty()).map((part) => {
    const rh = mirror ? toRightHanded(part.solid) : part.solid.translate([0, 0, 0]);
    const m = rh.getMesh();
    rh.delete();
    const pts = [];
    // rh coords: x right, front at low y -> GLB (x, z_height, -y_rh) = (x, z_height, y_recipe)
    for (let v = 0; v < m.vertProperties.length; v += m.numProp) {
      pts.push([m.vertProperties[v], m.vertProperties[v + 2], -m.vertProperties[v + 1]]);
    }
    const idx = [];
    for (let i = 0; i < m.triVerts.length; i += 3) idx.push(m.triVerts[i], m.triVerts[i + 1], m.triVerts[i + 2]);
    return { name: part.name, pts, idx, colour: colourFactor(part.colour, palette) };
  });
  const all = meshes.flatMap((m) => m.pts);
  const bb = bounds(all);
  const scale = (heightCm / 100) / (reference || bb.max[1] - bb.min[1]);

  // Pack positions (float32) and indices (uint32) into one binary buffer, 4-byte aligned.
  const chunks = [];
  let byteLength = 0;
  const push = (typed) => {
    while (byteLength % 4) { chunks.push(new Uint8Array([0])); byteLength += 1; }
    const buf = new Uint8Array(typed.buffer, typed.byteOffset, typed.byteLength);
    const offset = byteLength;
    chunks.push(buf);
    byteLength += buf.length;
    return { offset, length: buf.length };
  };
  const accessors = [];
  const bufferViews = [];
  const primitives = [];
  const nodes = [];

  meshes.forEach((m, i) => {
    const scaled = m.pts.map((p) => p.map((x) => x * scale));
    const b = bounds(scaled);
    const pos = push(new Float32Array(scaled.flat()));
    const ind = push(new Uint32Array(m.idx));
    bufferViews.push({ buffer: 0, byteOffset: pos.offset, byteLength: pos.length }, { buffer: 0, byteOffset: ind.offset, byteLength: ind.length });
    accessors.push({ bufferView: bufferViews.length - 2, componentType: 5126, count: scaled.length, type: "VEC3", min: b.min, max: b.max });
    accessors.push({ bufferView: bufferViews.length - 1, componentType: 5125, count: m.idx.length, type: "SCALAR" });
    primitives.push({ attributes: { POSITION: accessors.length - 2 }, indices: accessors.length - 1, material: i });
    nodes.push({ name: m.name, mesh: i });
  });

  const top = nodes.map((_, i) => i);
  if (groups) {
    top.length = 0;
    for (const { label, names } of groups) {
      const children = meshes.flatMap((m, i) => (names.includes(m.name) ? [i] : []));
      if (!children.length) continue;
      top.push(nodes.length);
      nodes.push({ name: label, children });
    }
  }

  const json = {
    asset: { version: "2.0", generator: "Comet Kit" },
    scene: 0,
    scenes: [{ nodes: top }],
    nodes,
    meshes: primitives.map((p) => ({ primitives: [p] })),
    materials: meshes.map((m) => ({
      name: m.name,
      pbrMetallicRoughness: { baseColorFactor: m.colour, metallicFactor: 0, roughnessFactor: 0.9 },
    })),
    accessors,
    bufferViews,
    buffers: [{ byteLength }],
  };
  let jsonStr = JSON.stringify(json);
  while (jsonStr.length % 4) jsonStr += " ";
  const jsonBuf = new TextEncoder().encode(jsonStr);
  const binLength = chunks.reduce((n, c) => n + c.length, 0);
  const total = 12 + 8 + jsonBuf.length + 8 + binLength;
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint32(0, 0x46546c67, true); // "glTF"
  view.setUint32(4, 2, true);
  view.setUint32(8, total, true);
  view.setUint32(12, jsonBuf.length, true);
  view.setUint32(16, 0x4e4f534a, true); // "JSON"
  out.set(jsonBuf, 20);
  let o = 20 + jsonBuf.length;
  view.setUint32(o, binLength, true);
  view.setUint32(o + 4, 0x004e4942, true); // "BIN\0"
  o += 8;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}

/** Read GLB back: node names, material colours, world bounding size in metres. */
export function readGlb(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const jsonLen = view.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + jsonLen)));
  const binStart = 20 + jsonLen + 8;
  const nodes = json.nodes.filter((node) => node.mesh !== undefined).map((node) => {
    const prim = json.meshes[node.mesh].primitives[0];
    const acc = json.accessors[prim.attributes.POSITION];
    const bv = json.bufferViews[acc.bufferView];
    const start = binStart + (bv.byteOffset || 0);
    const pts = [];
    for (let i = 0; i < acc.count; i += 1) {
      pts.push([0, 1, 2].map((k) => view.getFloat32(start + (i * 3 + k) * 4, true)));
    }
    const colour = json.materials[prim.material].pbrMetallicRoughness.baseColorFactor;
    const ia = json.accessors[prim.indices];
    const ibv = json.bufferViews[ia.bufferView];
    const iStart = binStart + (ibv.byteOffset || 0);
    const indices = [];
    for (let i = 0; i < ia.count; i += 1) indices.push(view.getUint32(iStart + i * 4, true));
    return { name: node.name, colour, bounds: bounds(pts), pts, indices };
  });
  const min = [0, 1, 2].map((i) => Math.min(...nodes.map((n) => n.bounds.min[i])));
  const max = [0, 1, 2].map((i) => Math.max(...nodes.map((n) => n.bounds.max[i])));
  return { nodes, sizeMeters: max.map((v, i) => v - min[i]) };
}
