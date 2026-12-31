// One net for every person: the same corners and faces, laid on whatever form the numbers give.
import { measure } from "./body-measure.js";
import { makeBodyField } from "./body-field.js";
import { templateCage } from "./body-net.js";
import { refine } from "./body-cage.js";
import { fit, placer, newton } from "./body-fit.js";

/** What each slider does at its value v from -1 to 1: { body, face } numbers. */
const FEMALE = { width: -0.28, depth: -0.12, jaw: -0.47, chinWidth: -0.67, chin: -0.2, cheekbone: -1.0, cheek: -0.67, browHeight: 0.15, eyeSize: 0.65, eyeGap: 0.18, eyeTilt: 0.77, eyeOpen: 0.15, noseLength: -0.75, bridge: 0.25, tip: -0.3, mouthWidth: 0.3, lips: 0.35, mouthHeight: 0.2, ears: -0.8, forehead: 0.19, eyeY: -0.3, eyeX: 0.17, eyeW: 1.2, eyeH: 0.6, mouthY: -0.4, mouthW: 0.32, noseY: -0.43, noseZ: -0.6, noseW: -0.2, browY: 0.75, browArch: 0.55, corner: 0.3, lipUp: 0.16, lipLow: 0.02, earX: -0.25, earY: -0.35, earS: -1.1, headW: -0.29, headH: 0.03 };
const MALE = { width: 0.3, depth: 0.7, jaw: 0.3, chinWidth: 1.3, chin: 0.25, cheekbone: -0.45, cheek: -0.35, brow: 0.7, browHeight: 0.1, eyeSize: 0.85, eyeGap: 0.02, eyeTilt: 0.24, eyeOpen: -0.1, noseLength: -0.35, noseWidth: 0.55, bridge: 0.7, tip: -0.25, mouthWidth: 0.95, lips: 0.05, mouthHeight: 0.21, ears: -0.8, eyeY: -0.3, eyeX: 0.02, eyeW: 0.4, eyeH: 0.45, mouthY: -0.23, mouthW: 0.6, noseY: -0.15, noseZ: -0.4, noseW: 0.15, browArch: 0.3, corner: 0.15, lipUp: -0.1, lipLow: 0.22, earX: -0.4, earY: -0.29, earS: -1.0, headW: 0.05, headH: -0.05, browY: 0.3 };

const face = (parts) => (v) => ({ face: Object.fromEntries(Object.entries(parts).map(([k, n]) => [k, n * v])) });
export const MAKES = {
  shape: (v) => ({ body: { man: 0.5 * v }, face: Object.fromEntries([...new Set([...Object.keys(FEMALE), ...Object.keys(MALE)])].map((k) => [k, ((MALE[k] || 0) - (FEMALE[k] || 0)) * 0.5 * v])) }),
  height: (v) => ({ body: { height: 0.14 * v } }),
  muscle: (v) => ({ body: { muscle: 0.4 * v } }),
  weight: (v) => ({ body: { fat: 0.27 * v } }),
  shoulders: (v) => ({ body: { shoulder: 0.12 * v } }),
  hips: (v) => ({ body: { hip: 0.11 * v } }),
  legs: (v) => ({ body: { legs: 0.055 * v } }),
  head: face({ width: 0.8, cheek: 0.5, headW: 0.4, cheekbone: 0.4 }),
  jaw: face({ jaw: 0.7, chinWidth: 0.8, chin: 0.45 }),
  eyes: face({ eyeSize: 0.8, eyeW: 0.6, eyeH: 0.7 }),
  nose: face({ noseLength: 0.6, noseWidth: 0.7, bridge: 0.6 }),
  mouth: face({ lips: 0.8, mouthWidth: 0.5 }),
};
const HALF = { smile: 0.45 };
const SLIM = { width: -0.45, cheek: -0.3, headW: -0.35, jaw: -0.4, chinWidth: -0.35, chin: 0.2 }; // both ends a little slimmer than the study faces
for (const k of new Set([...Object.keys(FEMALE), ...Object.keys(MALE)])) HALF[k] = ((FEMALE[k] || 0) + (MALE[k] || 0)) / 2;
for (const [k, v] of Object.entries(SLIM)) HALF[k] = (HALF[k] || 0) + v;

/** The numbers of a person from slider values and a mood's own face numbers. */
export function numbers(values = {}, mood = {}) {
  const body = { man: 0.5, height: 1.74, muscle: 0.4, fat: 0.25, shoulder: 1, hip: 1, legs: 1 }, all = { ...HALF };
  for (const [id, v] of Object.entries(values)) {
    const got = MAKES[id](v);
    for (const [k, n] of Object.entries(got.body || {})) body[k] += n;
    for (const [k, n] of Object.entries(got.face || {})) all[k] = (all[k] || 0) + n;
  }
  for (const [k, n] of Object.entries(mood)) all[k] = (all[k] || 0) + n;
  return { body, face: all };
}

// Where the net should be finer than the rest: the face most, then the hands and ears.
function finer(m, { nose: tip }) {
  const c = m.y.head, at = c + tip.y * m.H;
  return ({ a, b }) => {
    const share = (bones) => [a, b].every((v) => bones.test(Object.keys(v.w).join()));
    const nose = [a, b].every((v) => Math.abs(v.p[0]) < 0.085 * m.H && Math.abs(v.p[1] - at) < 0.065 * m.H);
    if (a.par?.[0] === "ear" && b.par?.[0] === "ear") return a.par[1] === b.par[1] ? 0.24 : 0.6;
    if (share(/head/) && nose && a.p[2] > 0.25 * m.H) return 0.21;
    if (share(/head/) && a.p[2] > 0.1 * m.H && a.p[1] < c + 0.22 * m.H) return 0.34;
    if (share(/head/)) return 1;
    if (share(/index|middle|ring|little|thumb/)) return 0.75;
    if (share(/thigh|shin|foot|toe/)) return 2.4;
    return 1.2;
  };
}

function soothe({ verts, faces }, field, rounds) {
  const { marks, centre: c, H } = field, tip = c[1] + marks.nose.y * H, near = verts.map(() => new Set());
  for (const f of faces) f.v.forEach((a, k) => { const b = f.v[(k + 1) % 4]; near[a].add(b); near[b].add(a); });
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

/** The whole net of a person. `like` is the net of an earlier one, whose corners it shares. */
export function personNet(who, { triangles = 11600, rounds = 8, like = null } = {}) {
  const m = measure(who.body), field = makeBodyField(m, who.face);
  const net = refine(templateCage(m, field), { quads: Math.floor(triangles / 2), fine: finer(m, field.marks), place: placer(field), like: like?.cuts });
  fit(net, field, rounds);
  soothe(net, field, 12);
  const { verts, faces, cuts } = net, positions = new Float64Array(verts.length * 3);
  verts.forEach((v, i) => positions.set(v.p, i * 3));
  return { measure: m, field, cuts, verts, faces, positions, normals: normalsOf(positions, faces) };
}

/** Smooth normals, each face counted by its size. */
export function normalsOf(P, faces) {
  const N = new Float64Array(P.length);
  for (const { v: [a, b, c, d] } of faces) {
    const e = [0, 1, 2].map((k) => P[c * 3 + k] - P[a * 3 + k]), f = [0, 1, 2].map((k) => P[d * 3 + k] - P[b * 3 + k]);
    const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    for (const v of [a, b, c, d]) for (let k = 0; k < 3; k += 1) N[v * 3 + k] += n[k];
  }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; for (let k = 0; k < 3; k += 1) N[i + k] /= l; }
  return N;
}
