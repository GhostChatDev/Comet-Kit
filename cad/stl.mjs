// One closed solid from all parts -> binary STL in millimetres for a chosen height in cm.

// Union all part solids into one solid. Caller must .delete() the result.
export function unionSolid(M, parts) {
  const list = parts.map((p) => p.solid).filter((s) => s && !s.isEmpty());
  if (!list.length) throw new Error("nothing to export: the model is empty");
  let acc = list[0].clone();
  for (const s of list.slice(1)) {
    const next = acc.add(s);
    acc.delete();
    acc = next;
  }
  if (acc.status() !== "NoError") throw new Error(`union failed: ${acc.status()}`);
  return acc;
}

// Recipe coords (x right, y front, z up) are left-handed; STL and GLB are right-handed.
// Shared fix: mirror in y before writing (Manifold mirror keeps face winding outward).
// In exported right-handed coords, front (high recipe y) is now at low y.
export function toRightHanded(solid) {
  return solid.mirror([0, 1, 0]);
}

function meshData(manifold) {
  const mesh = manifold.getMesh();
  const out = [];
  for (let i = 0; i < mesh.triVerts.length; i += 3) {
    const tri = [];
    for (const vi of [mesh.triVerts[i], mesh.triVerts[i + 1], mesh.triVerts[i + 2]]) {
      const o = vi * mesh.numProp;
      tri.push([mesh.vertProperties[o], mesh.vertProperties[o + 1], mesh.vertProperties[o + 2]]);
    }
    out.push(tri);
  }
  return out;
}

/**
 * Export parts as ONE closed binary STL in mm.
 * Uniform scale so the model's total height (z) is `heightCm` centimetres.
 * With `reference` (recipe units), that many units are `heightCm` tall instead, so one part
 * of a model keeps the size it has on the whole.
 * Returns { bytes, scale, sizeMm } (sizeMm = [width, length, height] in mm).
 */
export function toStl(M, parts, { heightCm = 8, mirror = true, reference } = {}) {
  if (!(heightCm > 0)) throw new Error("heightCm must be above 0");
  const rawUnion = unionSolid(M, parts);
  // Sprite recipes are left-handed and get mirrored; machine parts (mech/) are written as they are.
  const union = mirror ? toRightHanded(rawUnion) : rawUnion.clone();
  rawUnion.delete();
  const bb = union.boundingBox();
  const span = bb.max.map((v, i) => v - bb.min[i]);
  const scale = (heightCm * 10) / (reference || span[2]);
  const mm = (p) => p.map((v) => v * scale);
  const tris = meshData(union);
  union.delete();

  const buffer = new ArrayBuffer(84 + tris.length * 50);
  const view = new DataView(buffer);
  const label = `Ghost recipe STL, height ${heightCm} cm`;
  for (let i = 0; i < label.length && i < 79; i += 1) view.setUint8(i, label.charCodeAt(i));
  view.setUint32(80, tris.length, true);
  let o = 84;
  for (const [a, b, c] of tris) {
    const [pa, pb, pc] = [mm(a), mm(b), mm(c)];
    const u = pb.map((v, i) => v - pa[i]);
    const v = pc.map((w, i) => w - pa[i]);
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const len = Math.hypot(...n) || 1;
    n = n.map((x) => x / len);
    for (const x of [...n, ...pa, ...pb, ...pc]) { view.setFloat32(o, x, true); o += 4; }
    view.setUint16(o, 0, true);
    o += 2;
  }
  return { bytes: new Uint8Array(buffer), scale, sizeMm: span.map((s) => s * scale) };
}

// Read a binary STL back into triangles (used by tests to verify exported files).
export function readStl(bytes) {
  const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const view = new DataView(buf);
  const count = view.getUint32(80, true);
  const tris = [];
  let o = 84;
  for (let t = 0; t < count; t += 1) {
    o += 12; // skip stored normal, recompute from vertices
    const tri = [];
    for (let k = 0; k < 3; k += 1) {
      tri.push([view.getFloat32(o, true), view.getFloat32(o + 4, true), view.getFloat32(o + 8, true)]);
      o += 12;
    }
    o += 2;
    tris.push(tri);
  }
  return tris;
}
