import { colourHex } from "./recipe-voxels.js";

// Page geometry for one part: recipe (x, y, z) -> three (x, z, y).
// Swapping y and z has determinant -1, so flip triangle order to i, i+2, i+1 (outward faces).
export function partGeometry(THREE, part) {
  if (part.faces) { // cubes: the faces are ready, each cube in its own shade
    const g = new THREE.BufferGeometry();
    for (const [name, array] of Object.entries(part.faces)) g.setAttribute(name, new THREE.BufferAttribute(array.slice(), 3));
    g.computeBoundingBox();
    return g;
  }
  const m = part.solid.getMesh();
  const pos = new Float32Array((m.vertProperties.length / m.numProp) * 3);
  for (let v = 0, o = 0; v < m.vertProperties.length; v += m.numProp, o += 3) {
    pos[o] = m.vertProperties[v];
    pos[o + 1] = m.vertProperties[v + 2];
    pos[o + 2] = m.vertProperties[v + 1];
  }
  const idx = [];
  for (let i = 0; i < m.triVerts.length; i += 3) idx.push(m.triVerts[i], m.triVerts[i + 2], m.triVerts[i + 1]);
  const p = pos;
  const faces = idx.length / 3;
  const fnx = new Float32Array(faces), fny = new Float32Array(faces), fnz = new Float32Array(faces);
  const cornerKey = (i) => `${Math.round(p[idx[i] * 3] * 1e4)},${Math.round(p[idx[i] * 3 + 1] * 1e4)},${Math.round(p[idx[i] * 3 + 2] * 1e4)}`;
  const groups = new Map();
  for (let f = 0; f < faces; f += 1) {
    const a = idx[f * 3] * 3, b = idx[f * 3 + 1] * 3, c = idx[f * 3 + 2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    fnx[f] = nx / len; fny[f] = ny / len; fnz[f] = nz / len;
    for (let k = 0; k < 3; k += 1) {
      const key = cornerKey(f * 3 + k);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(f);
    }
  }
  const same = part.flat ? 0.9999 : 0.766; // a low poly part keeps every plane
  const out = new Float32Array(faces * 9), normals = new Float32Array(faces * 9);
  for (let f = 0; f < faces; f += 1) {
    for (let k = 0; k < 3; k += 1) {
      const vi = idx[f * 3 + k] * 3, o = f * 9 + k * 3;
      out[o] = p[vi]; out[o + 1] = p[vi + 1]; out[o + 2] = p[vi + 2];
      let ax = 0, ay = 0, az = 0;
      for (const other of groups.get(cornerKey(f * 3 + k))) {
        if (fnx[f] * fnx[other] + fny[f] * fny[other] + fnz[f] * fnz[other] < same) continue;
        ax += fnx[other]; ay += fny[other]; az += fnz[other];
      }
      const len = Math.hypot(ax, ay, az) || 1;
      normals[o] = ax / len; normals[o + 1] = ay / len; normals[o + 2] = az / len;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(out, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  g.computeBoundingBox();
  return g;
}

/** One geometry for several solids of one part, each corner in its own colour. */
export function mergeGeometry(THREE, shapes, palette) {
  const all = shapes.map((shape) => ({ geometry: partGeometry(THREE, shape), colour: new THREE.Color(colourHex(shape.colour, palette)) }));
  const length = all.reduce((n, s) => n + s.geometry.getAttribute("position").array.length, 0);
  const [position, normal, color] = [0, 1, 2].map(() => new Float32Array(length));
  let at = 0;
  for (const { geometry, colour } of all) {
    const own = geometry.getAttribute("position").array;
    position.set(own, at);
    normal.set(geometry.getAttribute("normal").array, at);
    for (let v = 0; v < own.length; v += 3) color.set([colour.r, colour.g, colour.b], at + v);
    at += own.length;
    geometry.dispose();
  }
  const g = new THREE.BufferGeometry();
  for (const [name, array] of Object.entries({ position, normal, color })) g.setAttribute(name, new THREE.BufferAttribute(array, 3));
  return g;
}
