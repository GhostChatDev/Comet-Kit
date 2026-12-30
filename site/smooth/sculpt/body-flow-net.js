// From the lattice to faces: corners that share a lattice point become one, steps of one become
// edges, and the faces are walked round. One split then makes every face four sided.
import { surfaceNets } from "../nets.js";
import { slope } from "./body-field.js";
import { newton } from "./body-fit.js";
import { crossField } from "./body-flow.js";

const { atan2 } = Math;

function graphOf(f, box, h) {
  const fine = surfaceNets(f, box, h, 0, { slack: 2.2 });
  const p = [], n = [], near = [];
  for (let i = 0; i < fine.positions.length; i += 3) {
    p.push(fine.positions.slice(i, i + 3));
    n.push(slope(f, ...p[p.length - 1], h * 0.5));
    near.push(new Set());
  }
  const t = fine.indices;
  for (let i = 0; i < t.length; i += 3) for (let k = 0; k < 3; k += 1) { const a = t[i + k], b = t[i + ((k + 1) % 3)]; near[a].add(b); near[b].add(a); }
  return { p, n, near: near.map((s) => [...s]) };
}

function walkFaces(P, N, near) {
  const order = near.map((set, i) => {
    const n = N[i], ref = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const u = ref.map((v, k) => v - n[k] * (ref[0] * n[0] + ref[1] * n[1] + ref[2] * n[2]));
    const l = Math.hypot(...u), x = u.map((v) => v / l), y = [n[1] * x[2] - n[2] * x[1], n[2] * x[0] - n[0] * x[2], n[0] * x[1] - n[1] * x[0]];
    const angle = (j) => { const d = P[j].map((v, k) => v - P[i][k]); return atan2(d[0] * y[0] + d[1] * y[1] + d[2] * y[2], d[0] * x[0] + d[1] * x[1] + d[2] * x[2]); };
    return [...set].sort((a, b) => angle(a) - angle(b));
  });
  const used = new Set(), faces = [];
  order.forEach((list, start) => {
    for (const second of list) {
      if (used.has(`${start},${second}`)) continue;
      let a = start, b = second;
      const face = [];
      while (!used.has(`${a},${b}`) && face.length < 40) {
        used.add(`${a},${b}`);
        face.push(a);
        const around = order[b];
        const next = around[(around.indexOf(a) - 1 + around.length) % around.length];
        a = b;
        b = next;
      }
      if (face.length >= 3 && face.length <= 8 && new Set(face).size === face.length) faces.push(face);
    }
  });
  return faces;
}

/** A net with no template. `edge` is the wanted side of a final face. */
export function flowNet(field, { edge = 0.0128 } = {}) {
  const s = edge * 2, f = field.skin;
  const g = crossField(graphOf(f, field.box, edge * 0.7), s);
  // Same lattice point: one corner. One step apart: an edge.
  const parent = g.p.map((_, i) => i);
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const links = [];
  g.near.forEach((list, i) => {
    for (const j of list) {
      if (j <= i) continue;
      const apart = Math.hypot(...g.o[i].map((v, k) => v - g.o[j][k]));
      links.push({ i, j, apart, same: apart < s * 0.45, one: apart >= s * 0.55 && apart < s * 1.3 });
    }
  });
  for (const l of links.filter((x) => x.same).sort((a, b) => a.apart - b.apart)) parent[find(l.i)] = find(l.j);
  const ids = new Map(), P = [], N = [], count = [];
  const id = (i) => {
    const r = find(i);
    if (!ids.has(r)) { ids.set(r, P.length); P.push([0, 0, 0]); N.push([0, 0, 0]); count.push(0); }
    return ids.get(r);
  };
  g.p.forEach((_, i) => { const c = id(i); count[c] += 1; for (let k = 0; k < 3; k += 1) { P[c][k] += g.o[i][k]; N[c][k] += g.n[i][k]; } });
  P.forEach((p, c) => { for (let k = 0; k < 3; k += 1) p[k] /= count[c]; const l = Math.hypot(...N[c]) || 1; N[c] = N[c].map((v) => v / l); });
  const near = P.map(() => new Set());
  for (const l of links.filter((x) => x.one)) { const a = id(l.i), b = id(l.j); if (a !== b) { near[a].add(b); near[b].add(a); } }
  // A diagonal that slipped in: both ends share two other corners and it is the longest way.
  const long = (a, b) => Math.hypot(...P[a].map((v, k) => v - P[b][k]));
  near.forEach((set, a) => {
    for (const b of [...set]) {
      const both = [...set].filter((c) => near[b].has(c));
      if (both.length >= 2 && long(a, b) > s * 1.15) { set.delete(b); near[b].delete(a); }
    }
  });
  for (let again = true; again;) {
    again = false;
    near.forEach((set, a) => { if (set.size === 1) { const [b] = set; set.clear(); near[b].delete(a); again = true; } });
  }
  return { P, faces: walkFaces(P, N, near) };
}

/** Splits every face round its middle into four sided ones and lays them on the surface. */
export function splitAll({ P, faces }, f) {
  const points = P.map((p) => [...p]), edge = new Map(), quads = [];
  const half = (a, b) => {
    const key = a < b ? `${a},${b}` : `${b},${a}`;
    if (!edge.has(key)) edge.set(key, points.push(P[a].map((v, k) => (v + P[b][k]) / 2)) - 1);
    return edge.get(key);
  };
  for (const face of faces) {
    const mid = points.push(face.reduce((s, v) => s.map((x, k) => x + P[v][k] / face.length), [0, 0, 0])) - 1;
    face.forEach((v, i) => quads.push([v, half(v, face[(i + 1) % face.length]), mid, half(face[(i + face.length - 1) % face.length], v)]));
  }
  const positions = new Float32Array(points.length * 3);
  points.forEach((p, i) => positions.set(newton(f, p, 8, 0.006), i * 3));
  return { positions, quads, free: points.map(() => false) };
}
