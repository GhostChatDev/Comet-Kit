// The free sweater's hood lies on the shoulders with an open edge that stands off them: one looked
// in under it. Its outer edge is laid into the sweater here, the cloth beside it bends down to
// it, and there it moves as the sweater below does, so no slider and no arm can open it again.
const { max, min, hypot } = Math;
const smooth = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const AXIS = 0.026, NECK = 0.085, UNDER = 0.003, BEND = 0.035, OVER = 0.003; // metres: nearer the neck the scarf covers it; how deep the edge goes; how wide the bend; how far the rest stays above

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

/** The edge gets a corner every `step` metres at least: it follows the shoulder, and only there are faces added. */
function finer(part, step) {
  const grow = (list, wide, a, b, f) => { const out = new list.constructor(list.length + wide); out.set(list); for (let k = 0; k < wide; k += 1) out[list.length + k] = list[a * wide + k] * (1 - f) + list[b * wide + k] * f; return out; };
  for (let round = 0; round < 4; round += 1) {
    const long = openSides(part).filter(([a, b]) => hypot(...[0, 1, 2].map((k) => part.pos[a * 3 + k] - part.pos[b * 3 + k])) > step), done = new Set(), tris = [...part.tris];
    if (!long.length) return;
    for (const [a, b, t] of long) {
      if (done.has(t)) continue; // one cut a face each time round
      done.add(t);
      const c = [0, 1, 2].map((k) => part.tris[t + k]).find((v) => v !== a && v !== b), m = part.pos.length / 3, bones = {};
      for (const [i, half] of [[a, 0.5], [b, 0.5]]) for (const [n, v] of Object.entries(part.weight[i])) bones[n] = (bones[n] || 0) + v * half;
      for (const [k, wide] of [["pos", 3], ["nor", 3], ["uv", 2]]) part[k] = grow(part[k], wide, a, b, 0.5);
      for (const k of Object.keys(part.shapes)) part.shapes[k] = grow(part.shapes[k], 3, a, b, 0.5);
      part.weight.push(bones);
      tris.splice(t, 3, a, m, c); tris.push(m, b, c);
    }
    part.tris = Uint32Array.from(tris);
  }
}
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

export function layHood(part) {
  finer(part, 0.014);
  const { pos } = part, count = pos.length / 3, at = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], edge = hoodEdge(part);
  const from = edge.map(at), to = from.map((p) => { const on = below(part, p); return { ...on, way: sub(on.at.map((v, k) => v - on.out[k] * UNDER), p) }; });
  const moved = [];
  for (let i = 0; i < count; i += 1) {
    if (!isHood(part.uv, i)) continue;
    const p = at(i), far = from.map((q) => hypot(...sub(p, q))), least = min(...far), much = 1 - smooth(0, BEND, least);
    if (!much) continue;
    // It goes the way the nearest stretch of edge goes.
    const near = far.map((d) => Math.exp(-(((d - least) / 0.012) ** 2))), sum = near.reduce((a, b) => a + b, 0), one = least < 1e-6 ? far.indexOf(least) : -1;
    const way = one >= 0 ? to[one].way : [0, 1, 2].map((k) => to.reduce((s, t, n) => s + t.way[k] * near[n], 0) / sum);
    moved.push([i, p.map((v, k) => v + way[k] * much), much]);
  }
  for (const [i, p, much] of moved) {
    const on = below(part, p), lift = max(0, OVER * smooth(1, 0.6, much) - on.off) * (much > 0.97 ? 0 : 1);
    p.forEach((v, k) => { pos[i * 3 + k] = v + on.out[k] * lift; });
    // Bones and sliders: as the sweater right below it, less and less away from the edge.
    const bones = {};
    for (const [n, v] of Object.entries(part.weight[i])) bones[n] = v * (1 - much);
    on.corners.forEach((c, n) => { for (const [b, v] of Object.entries(part.weight[c])) bones[b] = (bones[b] || 0) + v * on.shares[n] * much; });
    part.weight[i] = bones;
    for (const d of Object.values(part.shapes)) for (let k = 0; k < 3; k += 1) d[i * 3 + k] = d[i * 3 + k] * (1 - much) + on.corners.reduce((s, c, n) => s + d[c * 3 + k] * on.shares[n], 0) * much;
  }
  return edge.length;
}
