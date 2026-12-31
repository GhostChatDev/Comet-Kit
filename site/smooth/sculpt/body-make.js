// From measures and a face to the game model: a net of four sided faces on the true form.
import { measure } from "./body-measure.js";
import { makeBodyField, slope } from "./body-field.js";
import { cutOf } from "./cut-table.js";
import { templateCage } from "./body-net.js";
import { refine } from "./body-cage.js";
import { fit, placer, newton } from "./body-fit.js";

// Where the net should be finer than the rest: the face most, then the hands and ears.
function finer(m, { nose: tip }) {
  const c = m.y.head, at = c + tip.y * m.H;
  return ({ a, b }) => {
    const share = (bones) => [a, b].every((v) => bones.test(Object.keys(v.w).join()));
    // The nose sticks out furthest and turns hardest: its strips are cut finest.
    const nose = [a, b].every((v) => Math.abs(v.p[0]) < 0.085 * m.H && Math.abs(v.p[1] - at) < 0.065 * m.H);
    // An ear cut coarse has a saw for an outline.
    if (a.par?.[0] === "ear" && b.par?.[0] === "ear") return a.par[1] === b.par[1] ? 0.19 : 0.5;
    if (share(/head/) && nose && a.p[2] > 0.25 * m.H) return 0.19;
    if (share(/head/) && a.p[2] > 0.1 * m.H && a.p[1] < c + 0.22 * m.H) return 0.3;
    if (share(/head/)) return 0.85;
    if (share(/index|middle|ring|little|thumb/)) return 0.62;
    return 1;
  };
}

export function makePerson({ body = {}, face = {}, look } = {}, { triangles = 20000, rounds = 8 } = {}) {
  const m = { ...measure(body), cut: cutOf(look) }, field = makeBodyField(m, face);
  const net = refine(templateCage(m, field), { quads: Math.floor(triangles / 2), fine: finer(m, field.marks), place: placer(field) });
  fit(net, field, rounds);
  soothe(net, field, 12);
  untangle(net, field);
  return { measure: m, field, ...meshOf(net, field) };
}

// A face that came out turned over is mended: its corners go to the middle of their neighbours,
// back on the form, until every face looks the way the form does.
function untangle({ verts, faces }, field, rounds = 30) {
  const near = new Map();
  const join = (a, b) => { if (!near.has(a)) near.set(a, new Set()); near.get(a).add(b); };
  for (const { v } of faces) v.forEach((a, k) => { const b = v[(k + 1) % 4]; join(a, b); join(b, a); });
  const loose = (i) => !verts[i].free && !verts[i].par;
  for (let r = 0; r < rounds; r += 1) {
    const bad = new Set();
    for (const { v } of faces) {
      if (!v.some(loose)) continue;
      const n = slope(verts[v[0]].on || field.skin, ...verts[v[0]].p, 0.002);
      // Both ways of cutting the face in two: all four corners must turn the same way as the form.
      for (let k = 0; k < 4; k += 1) {
        const [a, b, c] = [verts[v[(k + 3) % 4]].p, verts[v[k]].p, verts[v[(k + 1) % 4]].p];
        const u = b.map((x, i) => x - a[i]), w = c.map((x, i) => x - b[i]);
        const turn = (u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2];
        if (turn < 0.03 * Math.hypot(...u) * Math.hypot(...w)) v.filter(loose).forEach((i) => bad.add(i));
      }
    }
    if (!bad.size) return;
    const moved = [...bad].map((i) => {
      const list = [...near.get(i)], mean = [0, 1, 2].map((k) => list.reduce((s, j) => s + verts[j].p[k] / list.length, 0));
      const q = newton(verts[i].on || field.skin, verts[i].p.map((x, k) => x + 0.5 * (mean[k] - x)), 3, 0.003);
      if (Math.abs(verts[i].p[0]) < 1e-9) q[0] = 0;
      return [i, q];
    });
    for (const [i, q] of moved) verts[i].p = q;
  }
}

// The nose's fine faces can fold over one another when fitted: they are evened on the form.
function soothe({ verts, faces }, field, rounds) {
  const { marks, centre: c, H } = field, tip = c[1] + marks.nose.y * H;
  const near = verts.map(() => new Set());
  for (const face of faces) face.v.forEach((a, k) => { const b = face.v[(k + 1) % 4]; near[a].add(b); near[b].add(a); });
  const on = verts.map((v, i) => near[i].size > 1 && !v.par && !v.free && Math.abs(v.p[0]) < 0.1 * H && Math.abs(v.p[1] - tip) < 0.09 * H && v.p[2] > c[2] + 0.3 * H);
  for (let r = 0; r < rounds; r += 1) {
    const moved = verts.map((v, i) => {
      if (!on[i]) return v.p;
      const mean = [0, 1, 2].map((k) => [...near[i]].reduce((s, j) => s + verts[j].p[k] / near[i].size, 0));
      const q = newton(field.skin, v.p.map((x, k) => x + 0.6 * (mean[k] - x)), 3, 0.003);
      if (Math.abs(v.p[0]) < 1e-9) q[0] = 0;
      return q;
    });
    moved.forEach((p, i) => { verts[i].p = p; });
  }
}

/** Positions, normals, quads and triangles; corners no face uses are dropped. */
export function meshOf(net, field) {
  const neck = field.centre[1] - 0.66 * field.H;
  const seen = new Map(), list = [];
  const id = (i) => { if (!seen.has(i)) { seen.set(i, list.length); list.push(net.verts[i]); } return seen.get(i); };
  const quads = net.faces.map((f) => f.v.map(id));
  const positions = new Float32Array(list.length * 3), normals = new Float32Array(list.length * 3), flat = new Float32Array(list.length * 3);
  list.forEach((v, i) => positions.set(v.p, i * 3));
  const indices = [];
  for (const q of quads) {
    // Cut each quad along its shorter diagonal.
    const d = (a, b) => (list[a].p[0] - list[b].p[0]) ** 2 + (list[a].p[1] - list[b].p[1]) ** 2 + (list[a].p[2] - list[b].p[2]) ** 2;
    const [a, b, c, e] = q;
    for (const t of d(a, c) <= d(b, e) ? [[a, b, c], [a, c, e]] : [[a, b, e], [b, c, e]]) {
      indices.push(...t);
      const [p, r, s] = t.map((v) => list[v].p);
      const u = [r[0] - p[0], r[1] - p[1], r[2] - p[2]], w = [s[0] - p[0], s[1] - p[1], s[2] - p[2]];
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      for (const v of t) for (let k = 0; k < 3; k += 1) flat[v * 3 + k] += n[k];
    }
  }
  list.forEach((v, i) => {
    const own = [flat[i * 3], flat[i * 3 + 1], flat[i * 3 + 2]], long = Math.hypot(...own) || 1;
    let n = own.map((x) => x / long);
    // Feature loops are their own surface, and on the face the net's own normal shades cleanest.
    // The nose's small faces shade from the formula too, fading out round it so no patch shows.
    const tip = field.marks.nose.y * field.H + field.centre[1];
    const off = Math.hypot(v.p[0] / 0.11, (v.p[1] - tip) / 0.1) / field.H;
    const nosy = v.p[2] > field.centre[2] + 0.28 * field.H ? Math.min(1, Math.max(0, (1.25 - off) / 0.5)) : 0;
    if (!v.free && !v.par && ((v.calm ?? 1) > 0.9 || nosy > 0)) {
      const g = slope(v.on || field.distance, ...v.p, 0.0012), take = (v.calm ?? 1) > 0.9 ? 1 : nosy;
      // In a fold the formula's normal can face away from the faces round the corner.
      if (g[0] * n[0] + g[1] * n[1] + g[2] * n[2] > 0.35) {
        n = n.map((x, k) => x + (g[k] - x) * take);
        const long = Math.hypot(...n) || 1;
        n = n.map((x) => x / long);
      }
    }
    normals.set(n, i * 3);
  });
  calm(normals, quads, list.map((v) => !v.free && !v.par && v.p[1] > neck), 2);
  const weights = list.map((v) => {
    const top = Object.entries(v.w).filter((e) => e[1] > 0.001).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const all = top.reduce((s, e) => s + e[1], 0);
    return top.map(([bone, x]) => [bone, x / all]);
  });
  const free = list.map((v) => !!v.free);
  return { positions, normals, indices, quads, weights, free, charts: net.faces.map((f) => f.chart + (f.right ? "_r" : "")) };
}

/** Eases the normals of the plain skin of the face and neck, so no flat plates show. */
function calm(normals, quads, mask, rounds) {
  const near = mask.map(() => new Set());
  for (const q of quads) q.forEach((a, k) => { const b = q[(k + 1) % 4]; near[a].add(b); near[b].add(a); });
  for (let r = 0; r < rounds; r += 1) {
    const old = Float32Array.from(normals);
    mask.forEach((on, i) => {
      if (!on) return;
      const n = [0, 1, 2].map((k) => old[i * 3 + k] * 2);
      for (const j of near[i]) for (let k = 0; k < 3; k += 1) n[k] += old[j * 3 + k] / 2;
      const long = Math.hypot(...n) || 1;
      normals.set(n.map((v) => v / long), i * 3);
    });
  }
}
