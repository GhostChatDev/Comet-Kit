// Laying the net on the formula: each corner walks out from its guide point to the true
// surface, then slides along the surface until the faces are even.
import { slope } from "./body-field.js";
import { featurePoint, earPoint } from "./body-net-head.js";

const { abs, min, max } = Math;

/** Puts a new corner of an eye or mouth loop on its curve. */
export function placer(field) {
  const { centre: c, H, marks } = field;
  const skull = (x, y, z) => field.head(c[0] + x * H, c[1] + y * H, c[2] + z * H) / H;
  // `shares` are the weights of the old corners in the new one.
  return (out, ends, shares) => {
    const kind = ends[0].par[0];
    const level = ends.reduce((s, v, i) => s + v.par[1] * shares[i], 0);
    // Round a loop 540 and 225 are neighbours: take the short way.
    const turn = (v) => (kind === "mouth" ? 0 : Math.round((ends[0].par[2] - v.par[2]) / 360) * 360);
    const s = ends.reduce((sum, v, i) => sum + (v.par[2] + turn(v)) * shares[i], 0);
    out.par = [kind, level, s];
    const q = kind === "ear" ? earPoint(marks, level, s) : featurePoint(marks, skull, kind, level, s);
    out.p = [c[0] + (out.right ? -1 : 1) * q[0] * H, c[1] + q[1] * H, c[2] + q[2] * H];
    if (abs(q[0]) < 1e-9) out.p[0] = 0;
  };
}

function walk(f, p, o) {
  const d = [p[0] - o[0], p[1] - o[1], p[2] - o[2]], len = Math.hypot(...d);
  if (len < 1e-6) return null;
  const at = (t) => [p[0] + (d[0] / len) * t, p[1] + (d[1] / len) * t, p[2] + (d[2] / len) * t];
  const inside = f(...p) < 0, way = inside ? 1 : -1;
  let t = 0, v = f(...p);
  for (let i = 0; i < 80; i += 1) {
    const next = t + way * min(0.006, max(0.0006, abs(v) * 0.8));
    // Never back past the guide, nor farther than a hand's width.
    if (next < -len * 0.92 || next > 0.07) return null;
    v = f(...at(next));
    if ((v < 0) !== inside) {
      let a = t, b = next;
      for (let k = 0; k < 9; k += 1) { const m = (a + b) / 2; if ((f(...at(m)) < 0) === inside) a = m; else b = m; }
      return at((a + b) / 2);
    }
    t = next;
  }
  return null;
}

export function newton(f, p, steps = 3, most = 0.008) {
  for (let i = 0; i < steps; i += 1) {
    const d = f(...p);
    if (abs(d) < 2e-5) break;
    const n = slope(f, ...p, 0.0008), k = max(-most, min(most, d));
    p = [p[0] - n[0] * k, p[1] - n[1] * k, p[2] - n[2] * k];
  }
  return p;
}

export function fit({ verts, faces }, field, rounds = 10) {
  const f = field.skin;
  const near = verts.map(() => new Set());
  for (const face of faces) face.v.forEach((a, k) => { const b = face.v[(k + 1) % 4]; near[a].add(b); near[b].add(a); });
  const fixed = verts.map((v) => v.free || !!v.par);
  verts.forEach((v, i) => {
    if (fixed[i]) return;
    // A finger's corner keeps to its own finger, never its neighbour's.
    v.p = walk(v.on || f, v.p, v.o) || newton(v.on || f, v.p, 6);
  });
  for (let round = 0; round < rounds; round += 1) {
    const moved = verts.map((v, i) => {
      if (fixed[i] || near[i].size < 2) return v.p;
      const avg = [0, 0, 0];
      for (const j of near[i]) for (let k = 0; k < 3; k += 1) avg[k] += verts[j].p[k] / near[i].size;
      const g = v.on || f, n = slope(g, ...v.p, 0.001), step = [0, 1, 2].map((k) => avg[k] - v.p[k]);
      const off = step[0] * n[0] + step[1] * n[1] + step[2] * n[2];
      const q = newton(g, v.p.map((x, k) => x + 0.55 * (v.calm ?? 1) * (step[k] - off * n[k])), 2, 0.004);
      if (abs(v.p[0]) < 1e-9) q[0] = 0;
      return q;
    });
    moved.forEach((p, i) => { verts[i].p = p; });
  }
  return verts;
}
