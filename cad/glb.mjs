// Export parts as one GLB: each part a named node with its own colour.
// Recipe coordinates are z-up; glTF is y-up and metres. (x, y, z) -> (x, z, -y) is a true
// rotation (det = +1), so triangle winding stays outward.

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

/** Build GLB bytes. heightCm sets total model height (8 cm = 0.08 m in GLB). */
export function toGlb(parts, { palette = {}, heightCm = 8 } = {}) {
  const meshes = parts.map((part) => {
    const m = part.solid.getMesh();
    const pts = [];
    for (let v = 0; v < m.vertProperties.length; v += m.numProp) {
      pts.push([m.vertProperties[v], m.vertProperties[v + 2], -m.vertProperties[v + 1]]);
    }
    return { name: part.name, pts, idx: Array.from(m.triVerts), colour: colourFactor(part.colour, palette) };
  });
  const all = meshes.flatMap((m) => m.pts);
  const bb = bounds(all);
  const scale = (heightCm / 100) / (bb.max[1] - bb.min[1]);

  // Pack positions (float32) and indices (uint32) into one binary buffer, 4-byte aligned.
  const chunks = [];
  let byteLength = 0;
  const push = (typed) => {
    while (byteLength % 4) { chunks.push(Buffer.from([0])); byteLength += 1; }
    const buf = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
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

  const json = {
    asset: { version: "2.0", generator: "ghost-budget-sprite-kit" },
    scene: 0,
    scenes: [{ nodes: nodes.map((_, i) => i) }],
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
  const jsonBuf = Buffer.from(jsonStr, "utf8");
  const binBuf = Buffer.concat(chunks);
  const total = 12 + 8 + jsonBuf.length + 8 + binBuf.length;
  const out = Buffer.alloc(total);
  out.writeUInt32LE(0x46546c67, 0); // "glTF"
  out.writeUInt32LE(2, 4);
  out.writeUInt32LE(total, 8);
  out.writeUInt32LE(jsonBuf.length, 12);
  out.writeUInt32LE(0x4e4f534a, 16); // "JSON"
  jsonBuf.copy(out, 20);
  out.writeUInt32LE(binBuf.length, 20 + jsonBuf.length);
  out.writeUInt32LE(0x004e4942, 24 + jsonBuf.length); // "BIN\0"
  binBuf.copy(out, 28 + jsonBuf.length);
  return new Uint8Array(out);
}

/** Read GLB back: node names, material colours, world bounding size in metres. */
export function readGlb(bytes) {
  const buf = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.toString("utf8", 20, 20 + jsonLen));
  const binStart = 20 + jsonLen + 8;
  const nodes = json.nodes.map((node) => {
    const prim = json.meshes[node.mesh].primitives[0];
    const acc = json.accessors[prim.attributes.POSITION];
    const bv = json.bufferViews[acc.bufferView];
    const start = binStart + (bv.byteOffset || 0);
    const pts = [];
    for (let i = 0; i < acc.count; i += 1) {
      pts.push([0, 1, 2].map((k) => buf.readFloatLE(start + (i * 3 + k) * 4)));
    }
    const colour = json.materials[prim.material].pbrMetallicRoughness.baseColorFactor;
    return { name: node.name, colour, bounds: bounds(pts) };
  });
  const min = [0, 1, 2].map((i) => Math.min(...nodes.map((n) => n.bounds.min[i])));
  const max = [0, 1, 2].map((i) => Math.max(...nodes.map((n) => n.bounds.max[i])));
  return { nodes, sizeMeters: max.map((v, i) => v - min[i]) };
}
