// Binary STL writer (pure JS, works in browser and Node). Units = recipe voxels.

export function toSTL(manifold, name = "model") {
  if (manifold.status() !== "NoError") throw new Error(`cannot export: ${manifold.status()}`);
  const mesh = manifold.getMesh();
  const verts = mesh.vertProperties;
  const tris = mesh.triVerts;
  const numProp = mesh.numProp || 3;
  const count = tris.length / 3;
  const buffer = new ArrayBuffer(84 + count * 50);
  const view = new DataView(buffer);
  const head = new Uint8Array(buffer, 0, 80);
  const label = `Ghost recipe STL: ${name}`.slice(0, 79);
  for (let i = 0; i < label.length; i += 1) head[i] = label.charCodeAt(i);
  view.setUint32(80, count, true);

  const p = (vi, axis) => verts[vi * numProp + axis];
  let o = 84;
  for (let t = 0; t < count; t += 1) {
    const ia = tris[t * 3], ib = tris[t * 3 + 1], ic = tris[t * 3 + 2];
    const ux = p(ib, 0) - p(ia, 0), uy = p(ib, 1) - p(ia, 1), uz = p(ib, 2) - p(ia, 2);
    const vx = p(ic, 0) - p(ia, 0), vy = p(ic, 1) - p(ia, 1), vz = p(ic, 2) - p(ia, 2);
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    for (const n of [nx, ny, nz]) { view.setFloat32(o, n, true); o += 4; }
    for (const vi of [ia, ib, ic]) {
      for (let a = 0; a < 3; a += 1) { view.setFloat32(o, p(vi, a), true); o += 4; }
    }
    view.setUint16(o, 0, true);
    o += 2;
  }
  return new Uint8Array(buffer);
}
