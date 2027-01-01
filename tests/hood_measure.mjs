// Measures for tests/people_looks.test.mjs: where the edge of the sweater's hood is, and how far it stands off the sweater.
const { hypot } = Math;
const AXIS = 0.026, NECK = 0.085; // metres: nearer the neck the scarf covers it

const sub = (a, b) => a.map((v, k) => v - b[k]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** The nearest point of a triangle, as shares of its three corners. */
function nearest(p, a, b, c) {
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap);
  if (d1 <= 0 && d2 <= 0) return [1, 0, 0];
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp);
  if (d3 >= 0 && d4 <= d3) return [0, 1, 0];
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return [1 - d1 / (d1 - d3), d1 / (d1 - d3), 0];
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp);
  if (d6 >= 0 && d5 <= d6) return [0, 0, 1];
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return [1 - d2 / (d2 - d6), 0, d2 / (d2 - d6)];
  const va = d3 * d6 - d5 * d4, e = (d4 - d3) / (d4 - d3 + (d5 - d6));
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return [0, 1 - e, e];
  const sum = va + vb + vc;
  return [va / sum, vb / sum, vc / sum];
}

/** Which corners are the hood's: it has its own piece of the sweater's picture. */
export const isHood = (uv, i) => uv[i * 2] < 0.72 && uv[i * 2 + 1] > 0.45;
/** Pairs of corners along the hood's open outer edge: [corner, corner, face]. */
function openSides({ pos, uv, tris }) {
  const key = (i) => [0, 1, 2].map((k) => pos[i * 3 + k].toFixed(4)).join(), sides = new Map();
  for (let t = 0; t < tris.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
    const pair = [tris[t + a], tris[t + b], t];
    if (isHood(uv, pair[0]) && isHood(uv, pair[1])) { const id = [key(pair[0]), key(pair[1])].sort().join("|"); sides.set(id, [...(sides.get(id) || []), pair]); }
  }
  return [...sides.values()].filter((s) => s.length === 1).map(([s]) => s).filter((s) => s.slice(0, 2).every((i) => hypot(pos[i * 3], pos[i * 3 + 2] - AXIS) > NECK));
}
/** Corners on the hood's open outer edge. */
export const hoodEdge = (part) => [...new Set(openSides(part).flatMap(([a, b]) => [a, b]))];

/** The place on the sweater itself nearest to p: { corners, shares, at, out (which way it faces), off (how far p stands off) }. */
export function below({ pos, nor, uv, tris }, p) {
  let best = { far: 9 };
  const at = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
  for (let t = 0; t < tris.length; t += 3) {
    const corners = [tris[t], tris[t + 1], tris[t + 2]];
    if (corners.some((i) => isHood(uv, i)) || hypot(...sub(at(corners[0]), p)) > 0.15) continue;
    const [a, b, c] = corners.map(at), shares = nearest(p, a, b, c), on = [0, 1, 2].map((k) => a[k] * shares[0] + b[k] * shares[1] + c[k] * shares[2]), far = hypot(...sub(p, on));
    if (far < best.far) best = { far, corners, shares, at: on };
  }
  if (!best.corners) return { far: 9, off: 9 }; // nothing within 15 cm
  const out = [0, 1, 2].map((k) => best.corners.reduce((s, i, n) => s + nor[i * 3 + k] * best.shares[n], 0)), long = hypot(...out);
  return { ...best, out: out.map((v) => v / long), off: dot(sub(p, best.at), out) / long };
}
