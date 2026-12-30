// Takes triangles away where they are not needed: flat places give them up first, bends and
// colour edges keep them. Edges are folded one at a time, so a closed mesh stays closed.
import { heap } from "./heap.js";

const { hypot } = Math;

const cross = (p, a, b, c) => {
  const u = [p[b * 3] - p[a * 3], p[b * 3 + 1] - p[a * 3 + 1], p[b * 3 + 2] - p[a * 3 + 2]];
  const v = [p[c * 3] - p[a * 3], p[c * 3 + 1] - p[a * 3 + 1], p[c * 3 + 2] - p[a * 3 + 2]];
  return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
};

/** How far a point is from the planes a quadric remembers (squared). */
const off = (q, o, [x, y, z]) => q[o] * x * x + 2 * q[o + 1] * x * y + 2 * q[o + 2] * x * z + 2 * q[o + 3] * x
  + q[o + 4] * y * y + 2 * q[o + 5] * y * z + 2 * q[o + 6] * y + q[o + 7] * z * z + 2 * q[o + 8] * z + q[o + 9];

/**
 * `positions`, `indices` (changed in place), `colours` and `care` (how much a point matters).
 * Returns the indices that are left, at most `target` triangles when the form allows it.
 */
export function thinOut({ positions: p, indices: t, colours, care }, target) {
  const count = p.length / 3;
  const faces = Array.from({ length: count }, () => []);
  const quadric = new Float64Array(count * 10), version = new Int32Array(count), gone = new Uint8Array(t.length / 3);
  for (let f = 0; f < t.length / 3; f += 1) {
    const n = cross(p, t[f * 3], t[f * 3 + 1], t[f * 3 + 2]), area = hypot(...n) || 1e-12;
    const [x, y, z] = n.map((v) => v / area);
    const d = -(x * p[t[f * 3] * 3] + y * p[t[f * 3] * 3 + 1] + z * p[t[f * 3] * 3 + 2]);
    const q = [x * x, x * y, x * z, x * d, y * y, y * z, y * d, z * z, z * d, d * d];
    for (let k = 0; k < 3; k += 1) {
      const v = t[f * 3 + k];
      faces[v].push(f);
      for (let i = 0; i < 10; i += 1) quadric[v * 10 + i] += q[i] / 6;
    }
  }
  const at = (v) => [p[v * 3], p[v * 3 + 1], p[v * 3 + 2]];
  const near = (v) => {
    const set = new Set();
    for (const f of faces[v]) for (let k = 0; k < 3; k += 1) if (t[f * 3 + k] !== v) set.add(t[f * 3 + k]);
    return set;
  };

  const queue = heap();
  const offer = (a, b) => {
    const pa = at(a), pb = at(b);
    const spots = [pa, pb, pa.map((v, i) => (v + pb[i]) / 2)];
    const errors = spots.map((s) => off(quadric, a * 10, s) + off(quadric, b * 10, s));
    const best = errors.indexOf(Math.min(...errors));
    const long = (pa[0] - pb[0]) ** 2 + (pa[1] - pb[1]) ** 2 + (pa[2] - pb[2]) ** 2;
    const tint = [0, 1, 2].reduce((s, i) => s + (colours[a * 3 + i] - colours[b * 3 + i]) ** 2, 0);
    // Long edges cost more, so that flat places keep triangles of an even size.
    const fine = care[a] ** 2;
    const cost = fine * (Math.max(0, errors[best]) + fine * long * long * (0.02 + 0.6 * tint));
    queue.push(cost, { a, b, spot: spots[best], stamp: version[a] + version[b] });
  };
  for (let f = 0; f < t.length / 3; f += 1) {
    for (let k = 0; k < 3; k += 1) {
      const a = t[f * 3 + k], b = t[f * 3 + ((k + 1) % 3)];
      if (a < b) offer(a, b);
    }
  }

  /** No triangle round `v` may turn over or become a needle when `v` moves to `spot`. */
  const holds = (v, other, spot) => faces[v].every((f) => {
    const c = [t[f * 3], t[f * 3 + 1], t[f * 3 + 2]];
    if (c.includes(other)) return true;
    const before = cross(p, ...c);
    const kept = at(v);
    p.set(spot, v * 3);
    const after = cross(p, ...c);
    const sides = [0, 1, 2].reduce((s, k) => s + [0, 1, 2].reduce((sum, i) => sum + (p[c[k] * 3 + i] - p[c[(k + 1) % 3] * 3 + i]) ** 2, 0), 0);
    p.set(kept, v * 3);
    const dot = before[0] * after[0] + before[1] * after[1] + before[2] * after[2];
    return dot > 0.3 * hypot(...before) * hypot(...after) && hypot(...after) > 0.12 * sides;
  });

  // Each loose piece keeps enough triangles to hold its form and not turn into a crumb.
  const link = Int32Array.from({ length: count }, (_, i) => i);
  const root = (i) => { while (link[i] !== i) i = link[i] = link[link[i]]; return i; };
  for (let f = 0; f < t.length; f += 3) {
    link[root(t[f + 1])] = root(t[f]);
    link[root(t[f + 2])] = root(t[f]);
  }
  const size = new Map();
  for (let f = 0; f < t.length; f += 3) size.set(root(t[f]), (size.get(root(t[f])) || 0) + 1);

  let left = t.length / 3;
  while (left > target && queue.size()) {
    const { a, b, spot, stamp } = queue.pop();
    if (stamp !== version[a] + version[b] || !faces[a].length || !faces[b].length || size.get(root(a)) <= 32) continue;
    const na = near(a), nb = near(b);
    const shared = [...na].filter((v) => nb.has(v));
    if (shared.length !== 2 || shared.some((v) => faces[v].length <= 3) || !holds(a, b, spot) || !holds(b, a, spot)) continue;
    size.set(root(a), size.get(root(a)) - 2);
    p.set(spot, a * 3);
    for (let i = 0; i < 10; i += 1) quadric[a * 10 + i] += quadric[b * 10 + i];
    for (const f of faces[b]) {
      const c = [t[f * 3], t[f * 3 + 1], t[f * 3 + 2]];
      if (c.includes(a)) {
        gone[f] = 1;
        left -= 1;
        for (const v of c) if (v !== b) faces[v].splice(faces[v].indexOf(f), 1);
      } else {
        t[f * 3 + c.indexOf(b)] = a;
        faces[a].push(f);
      }
    }
    faces[b] = [];
    version[a] += 1;
    version[b] += 1;
    for (const v of near(a)) offer(a, v);
  }
  return [...gone.keys()].filter((f) => !gone[f]);
}
