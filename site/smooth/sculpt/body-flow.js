// A net grown with no template, for forms none fits: a smooth field of crosses on the surface,
// then a lattice that follows it (the way of instant field aligned meshing, kept small).
const { floor, round, abs } = Math;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const flat = (v, n) => add(v, n, -dot(v, n));

/** Coarser and coarser copies of the graph, pairing neighbours. */
function levels(first) {
  const out = [first];
  while (out[out.length - 1].p.length > 200 && out.length < 9) {
    const fine = out[out.length - 1], up = new Int32Array(fine.p.length).fill(-1);
    const coarse = { p: [], n: [], near: [] };
    for (let i = 0; i < fine.p.length; i += 1) {
      if (up[i] >= 0) continue;
      const j = fine.near[i].find((k) => up[k] < 0 && k !== i);
      const id = coarse.p.length;
      up[i] = id;
      if (j === undefined) { coarse.p.push(fine.p[i]); coarse.n.push(fine.n[i]); } else {
        up[j] = id;
        coarse.p.push(add(fine.p[i], fine.p[j]).map((v) => v / 2));
        coarse.n.push(unit(add(fine.n[i], fine.n[j])));
      }
    }
    const near = coarse.p.map(() => new Set());
    fine.near.forEach((list, i) => { for (const j of list) if (up[i] !== up[j]) near[up[i]].add(up[j]); });
    coarse.near = near.map((s) => [...s]);
    fine.up = up;
    out.push(coarse);
  }
  return out;
}

/** The two arms, one of each cross, that agree best. */
function matched(a, na, b, nb) {
  let best = -1, pair;
  for (const x of [a, cross(na, a)]) {
    for (const y of [b, cross(nb, b)]) {
      const s = abs(dot(x, y));
      if (s > best) { best = s; pair = [x, y]; }
    }
  }
  if (dot(pair[0], pair[1]) < 0) pair[1] = pair[1].map((v) => -v);
  return pair;
}

/** The nearest pair of lattice points of two neighbours, and their places in each lattice. */
export function lattice(g, i, j, s) {
  const p0 = g.p[i], p1 = g.p[j], n0 = g.n[i], n1 = g.n[j];
  const d = dot(n0, n1), k = 1 / (1 - d * d + 1e-4);
  const a = dot(n0, p1) - dot(n0, p0), b = dot(n1, p0) - dot(n1, p1);
  const middle = add(add(add(p0, p1).map((v) => v / 2), n0, -0.5 * (a - d * b) * k), n1, -0.5 * (b - d * a) * k);
  const corners = (m) => {
    const q = g.q[m], t = cross(g.n[m], q), o = g.o[m], r = [middle[0] - o[0], middle[1] - o[1], middle[2] - o[2]];
    const u = floor(dot(q, r) / s), v = floor(dot(t, r) / s);
    return [[u, v], [u + 1, v], [u, v + 1], [u + 1, v + 1]].map(([x, y]) => ({ at: [x, y], p: add(add(o, q, x * s), t, y * s) }));
  };
  let best = 1e9, pair;
  for (const x of corners(i)) {
    for (const y of corners(j)) {
      const e = (x.p[0] - y.p[0]) ** 2 + (x.p[1] - y.p[1]) ** 2 + (x.p[2] - y.p[2]) ** 2;
      if (e < best) { best = e; pair = [x, y]; }
    }
  }
  return { a: pair[0], b: pair[1], error: best };
}

/** Fills g.q (the crosses) and g.o (a lattice point by each corner), coarse to fine. */
export function crossField(graph, s, { turns = 10 } = {}) {
  const all = levels(graph);
  let seed = 7;
  const chance = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const top = all[all.length - 1];
  top.q = top.n.map((n) => unit(flat([chance() - 0.5, chance() - 0.5, chance() - 0.5], n)));
  for (let l = all.length - 1; l >= 0; l -= 1) {
    const g = all[l];
    if (l < all.length - 1) g.q = g.p.map((_, i) => unit(flat(all[l + 1].q[g.up[i]], g.n[i])));
    for (let turn = 0; turn < turns; turn += 1) {
      for (let i = 0; i < g.p.length; i += 1) {
        let sum = g.q[i], w = 0;
        for (const j of g.near[i]) {
          const [x, y] = matched(sum, g.n[i], g.q[j], g.n[j]);
          sum = unit(flat(add(x.map((v) => v * w), y), g.n[i]));
          w += 1;
        }
        g.q[i] = sum;
      }
    }
  }
  const near = (g, i, c) => {
    const q = g.q[i], t = cross(g.n[i], q), r = add(g.p[i], c, -1);
    return add(add(c, q, round(dot(q, r) / s) * s), t, round(dot(t, r) / s) * s);
  };
  top.o = top.p.map((p) => [...p]);
  for (let l = all.length - 1; l >= 0; l -= 1) {
    const g = all[l];
    if (l < all.length - 1) g.o = g.p.map((p, i) => { const c = all[l + 1].o[g.up[i]]; return near(g, i, add(c, g.n[i], -dot(g.n[i], add(c, p, -1)))); });
    for (let turn = 0; turn < turns; turn += 1) {
      for (let i = 0; i < g.p.length; i += 1) {
        let w = 0;
        for (const j of g.near[i]) {
          const { a, b } = lattice(g, i, j, s);
          let c = add(a.p.map((v) => v * w), b.p).map((v) => v / (w + 1));
          c = add(c, g.n[i], -dot(g.n[i], add(c, g.p[i], -1)));
          g.o[i] = near(g, i, c);
          w += 1;
        }
      }
    }
  }
  return graph;
}
