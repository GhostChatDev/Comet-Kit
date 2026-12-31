// Flat layout for the pieces that fold over themselves when seen from one side: nose, lids
// and ears. The edge is laid on a circle and the inside settles between its neighbours
// (mean value weights), so no triangle lies on another.
import { sub, unit, cross, dot } from "./body-loft.js";

const { atan2, PI, cos, sin, hypot, sqrt, max, min, abs, acos, tan } = Math;

const area2 = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

/** Groups of triangles that share a corner. */
function groups(count, tris) {
  const up = Array.from({ length: count }, (_, i) => i);
  const find = (i) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
  for (const [a, b, c] of tris) { up[find(a)] = find(b); up[find(b)] = find(c); }
  const out = new Map();
  for (const t of tris) { const k = find(t[0]); if (!out.has(k)) out.set(k, []); out.get(k).push(t); }
  return [...out.values()];
}

/** The open edges, chained into loops. */
function loops(tris) {
  const edges = new Map();
  for (const t of tris) for (let k = 0; k < 3; k += 1) edges.set(`${t[k]},${t[(k + 1) % 3]}`, [t[k], t[(k + 1) % 3]]);
  const next = new Map();
  for (const [a, b] of edges.values()) if (!edges.has(`${b},${a}`)) next.set(a, b);
  const out = [];
  while (next.size) {
    let at = next.keys().next().value;
    const loop = [];
    while (next.has(at)) { loop.push(at); const to = next.get(at); next.delete(at); at = to; }
    out.push(loop);
  }
  return out;
}

function settle(P, tris, x, y) {
  const lengthOf = (l) => l.reduce((s, v, i) => s + hypot(...sub(P[v], P[l[(i + 1) % l.length]])), 0);
  const rims = loops(tris).map((l) => ({ l, long: lengthOf(l) })).sort((a, b) => b.long - a.long);
  const uv = new Map(), fixed = new Set();
  rims.forEach(({ l, long }, n) => {
    const mid = [0, 1, 2].map((k) => l.reduce((s, v) => s + P[v][k] / l.length, 0));
    const seen = l.map((v) => [dot(sub(P[v], mid), x), dot(sub(P[v], mid), y)]);
    // Walk every rim the same way round, from the corner that lies furthest to the right.
    const turn = seen.reduce((s, a, i) => s + area2([0, 0], a, seen[(i + 1) % seen.length]), 0) < 0 ? -1 : 1;
    let first = 0;
    seen.forEach((a, i) => { if (abs(atan2(a[1], a[0])) < abs(atan2(seen[first][1], seen[first][0]))) first = i; });
    const from = atan2(seen[first][1], seen[first][0]), radius = n === 0 ? 1 : min(0.7, max(0.15, long / rims[0].long));
    let run = 0;
    for (let i = 0; i < l.length; i += 1) {
      const at = (((first + turn * i) % l.length) + l.length) % l.length, v = l[at], then = l[(((at + turn) % l.length) + l.length) % l.length];
      const a = from + (2 * PI * run) / long;
      uv.set(v, [radius * cos(a), radius * sin(a)]);
      fixed.add(v);
      run += hypot(...sub(P[v], P[then]));
    }
  });
  const near = new Map();
  const tie = (a, b, w) => { if (!near.has(a)) near.set(a, new Map()); near.get(a).set(b, (near.get(a).get(b) || 0) + w); };
  for (const t of tris) {
    for (let k = 0; k < 3; k += 1) {
      const v = t[k], a = t[(k + 1) % 3], b = t[(k + 2) % 3], p = sub(P[a], P[v]), q = sub(P[b], P[v]);
      const lp = hypot(...p) || 1e-9, lq = hypot(...q) || 1e-9, half = tan(acos(max(-0.999, min(0.999, dot(p, q) / lp / lq))) / 2);
      tie(v, a, half / lp);
      tie(v, b, half / lq);
    }
  }
  const inside = [...near.keys()].filter((v) => !fixed.has(v));
  for (const v of inside) uv.set(v, [0, 0]);
  for (let turn = 0; turn < 500; turn += 1) {
    for (const v of inside) {
      let u = 0, w = 0, all = 0;
      for (const [j, k] of near.get(v)) { const q = uv.get(j); u += q[0] * k; w += q[1] * k; all += k; }
      const old = uv.get(v);
      uv.set(v, [old[0] + 1.5 * (u / all - old[0]), old[1] + 1.5 * (w / all - old[1])]);
    }
  }
  return uv;
}

/** A layout in metres for points `P` joined by `tris`, seen along `axis`; groups side by side. */
export function flatten(P, tris, axis) {
  const x = unit(cross(abs(axis[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0], axis)), y = cross(axis, x);
  const out = P.map(() => [0, 0]);
  let right = 0;
  for (const part of groups(P.length, tris)) {
    const uv = settle(P, part, x, y);
    const real = part.reduce((s, t) => s + hypot(...cross(sub(P[t[1]], P[t[0]]), sub(P[t[2]], P[t[0]]))), 0);
    const flat = part.reduce((s, t) => s + abs(area2(uv.get(t[0]), uv.get(t[1]), uv.get(t[2]))), 0);
    const size = sqrt(real / (flat || 1));
    for (const [v, q] of uv) out[v] = [right + (q[0] + 1) * size, (q[1] + 1) * size];
    right += 2.1 * size;
  }
  return out;
}
