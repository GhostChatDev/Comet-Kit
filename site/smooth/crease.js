// Sharp paint pulls the mesh's points onto both sides of its edges, so it comes out clean.
// A paint with "dent" also presses its place in: a groove, a crease, a nostril.
import { settle, slope } from "./tidy.js";
import { boxSquared } from "./shapes.js";
import { normalsOf } from "./normals.js";

const { max, min, abs, hypot } = Math;

/** Splits the edges that `choose(a, b)` answers with a share (0 to 1); triangles stay joined up. */
function split(positions, indices, choose, far) {
  const made = new Map();
  const middle = (a, b) => {
    const key = a < b ? a * 1e6 + b : b * 1e6 + a;
    let v = made.get(key);
    if (v === undefined) {
      const [low, high] = a < b ? [a, b] : [b, a];
      const t = choose(low, high);
      v = -1;
      if (t !== null) {
        v = positions.length / 3;
        for (let i = 0; i < 3; i += 1) positions.push(positions[low * 3 + i] + (positions[high * 3 + i] - positions[low * 3 + i]) * t);
      }
      made.set(key, v);
    }
    return v;
  };
  const long = (a, b) => (positions[a * 3] - positions[b * 3]) ** 2 + (positions[a * 3 + 1] - positions[b * 3 + 1]) ** 2 + (positions[a * 3 + 2] - positions[b * 3 + 2]) ** 2;
  const out = [];
  for (let f = 0; f < indices.length; f += 3) {
    let c = [indices[f], indices[f + 1], indices[f + 2]];
    // A triangle well away from the paint is left as it is, without looking at its edges.
    if (far && far(c[0], 0.2) && far(c[1], 0.2) && far(c[2], 0.2)) { out.push(...c); continue; }
    let m = [0, 1, 2].map((k) => middle(c[k], c[(k + 1) % 3]));
    const many = m.filter((v) => v >= 0).length;
    if (!many) { out.push(...c); continue; }
    // Turn the triangle so that the split edges come first.
    const turn = many === 1 ? m.findIndex((v) => v >= 0) : many === 2 ? (m.findIndex((v) => v < 0) + 1) % 3 : 0;
    c = [0, 1, 2].map((k) => c[(k + turn) % 3]);
    m = [0, 1, 2].map((k) => m[(k + turn) % 3]);
    const [a, b, d] = c, [ab, bd, da] = m;
    if (many === 1) out.push(a, ab, d, ab, b, d);
    else if (many === 3) out.push(a, ab, da, ab, b, bd, da, bd, d, ab, bd, da);
    else {
      out.push(ab, b, bd);
      if (long(a, bd) <= long(ab, d)) out.push(a, ab, bd, a, bd, d);
      else out.push(a, ab, d, ab, bd, d);
    }
  }
  return out;
}

/** Moves each point near the paint's edge onto one side of it or the other. No triangle is added. */
function snap(positions, indices, paint, soft, distance, far) {
  const count = positions.length / 3;
  const reach = new Float64Array(count), many = new Int32Array(count);
  for (let f = 0; f < indices.length; f += 3) {
    for (let k = 0; k < 3; k += 1) {
      const a = indices[f + k], b = indices[f + ((k + 1) % 3)];
      const length = hypot(positions[a * 3] - positions[b * 3], positions[a * 3 + 1] - positions[b * 3 + 1], positions[a * 3 + 2] - positions[b * 3 + 2]);
      reach[a] += length;
      many[a] += 1;
    }
  }
  for (let v = 0; v < count; v += 1) {
    if (far(v, (0.7 * reach[v]) / (many[v] || 1))) continue;
    const p = [positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2]];
    const d = paint.distance(...p);
    const near = (0.7 * reach[v]) / (many[v] || 1);
    if (abs(d) > near) continue;
    // Along the surface only: the part of the paint's slope that leaves it is taken away.
    const g = slope(paint.distance, ...p, 1e-3), out = slope(distance, ...p);
    const size = hypot(...out) || 1;
    const lean = (g[0] * out[0] + g[1] * out[1] + g[2] * out[2]) / (size * size);
    const along = g.map((c, i) => c - out[i] * lean);
    const steep = along[0] ** 2 + along[1] ** 2 + along[2] ** 2;
    if (steep < 0.04) continue;
    const step = ((d >= 0 ? soft : -soft) - d) / steep;
    for (let i = 0; i < 3; i += 1) positions[v * 3 + i] += along[i] * step;
  }
}

/** `paints` are { distance, soft, dent }. Returns new { positions, normals, indices }. */
export function crease(mesh, distance, paints, h) {
  const positions = Array.from(mesh.positions);
  let indices = Array.from(mesh.indices);
  const at = (p, v) => p.distance(positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2]);
  for (const paint of paints) {
    const far = (v, room) => boxSquared(paint.box, positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2]) > room * room;
    const soft = max(0.003, paint.soft);
    const want = min(0.034, max(0.016, paint.thin * 0.4));
    // First make the triangles near the edge small enough to see it.
    for (let pass = 0; pass < (paint.thin < 0.07 ? 3 : 1); pass += 1) {
      indices = split(positions, indices, (a, b) => {
        const length = hypot(positions[a * 3] - positions[b * 3], positions[a * 3 + 1] - positions[b * 3 + 1], positions[a * 3 + 2] - positions[b * 3 + 2]);
        if (length <= want || far(a, length)) return null;
        const mid = paint.distance(...[0, 1, 2].map((i) => (positions[a * 3 + i] + positions[b * 3 + i]) / 2));
        return abs(mid) < length * 0.6 ? 0.5 : null;
      }, far);
    }
    snap(positions, indices, paint, soft, distance, far);
  }
  const settled = settle(distance, positions, h);
  const { normals } = settled, points = settled.positions;
  const dents = paints.filter((p) => p.dent);
  if (dents.length) {
    const flat = normalsOf(points, indices);
    for (let v = 0; v < points.length; v += 3) {
      let deep = 0;
      for (const p of dents) {
        const t = max(0, min(1, 0.5 - p.distance(points[v], points[v + 1], points[v + 2]) / (2 * max(0.012, p.thin * 0.5))));
        deep = max(deep, p.dent * t * t * (3 - 2 * t));
      }
      for (let i = 0; i < 3; i += 1) points[v + i] -= normals[v + i] * deep;
    }
    // The light follows the groove: add how much the triangles have turned.
    const after = normalsOf(points, indices);
    for (let v = 0; v < points.length; v += 3) {
      const n = [0, 1, 2].map((i) => normals[v + i] + after[v + i] - flat[v + i]);
      const long = hypot(...n) || 1;
      for (let i = 0; i < 3; i += 1) normals[v + i] = n[i] / long;
    }
  }
  return { positions: points, normals, indices };
}
