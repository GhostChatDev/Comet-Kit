// From measures and a face to the game model: a net of four sided faces on the true form.
import { measure } from "./body-measure.js";
import { makeBodyField, slope } from "./body-field.js";
import { templateCage } from "./body-net.js";
import { refine } from "./body-cage.js";
import { fit, placer } from "./body-fit.js";

// Where the net should be finer than the rest: the face most, then the hands and ears.
function finer(m) {
  const c = m.y.head;
  return ({ a, b }) => {
    const share = (bones) => [a, b].every((v) => bones.test(Object.keys(v.w).join()));
    if (share(/head/) && a.p[2] > 0.1 * m.H && a.p[1] < c + 0.22 * m.H) return 0.3;
    if (share(/head/)) return 0.85;
    if (share(/index|middle|ring|little|thumb/)) return 0.62;
    return 1;
  };
}

export function makePerson({ body = {}, face = {} } = {}, { triangles = 20000, rounds = 8 } = {}) {
  const m = measure(body), field = makeBodyField(m, face);
  const net = refine(templateCage(m, field), { quads: Math.floor(triangles / 2), fine: finer(m), place: placer(field) });
  fit(net, field, rounds);
  return { measure: m, field, ...meshOf(net, field) };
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
    if (!v.free && !v.par && (v.calm ?? 1) > 0.9) {
      const g = slope(v.on || field.distance, ...v.p, 0.0012);
      // In a fold the formula's normal can face away from the faces round the corner.
      if (g[0] * n[0] + g[1] * n[1] + g[2] * n[2] > 0.35) n = g;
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
