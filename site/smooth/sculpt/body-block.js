// The block-out: the same skeleton and measures as plain solids with flat sides, so the big
// planes (rib cage, pelvis, shoulders, thigh, calf, head, hands, boots) can be judged first.
import { sub, unit, cross, add } from "./body-loft.js";

const { PI, sin, cos } = Math;

function solids() {
  const positions = [], normals = [], indices = [];
  const tri = (a, b, c) => {
    const n = unit(cross(sub(b, a), sub(c, a))), first = positions.length / 3;
    for (const p of [a, b, c]) { positions.push(...p); normals.push(...n); }
    indices.push(first, first + 1, first + 2);
  };
  // Rows of corners, joined with flat faces and closed at both ends, facing out.
  const stack = (rows) => {
    const centre = (row) => row.reduce((s, p) => add(s, p, 1 / row.length), [0, 0, 0]);
    const all = centre(rows.map(centre));
    const out = (a, b, c) => {
      const n = cross(sub(b, a), sub(c, a)), m = sub(centre([a, b, c]), all);
      if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) tri(a, c, b); else tri(a, b, c);
    };
    const count = rows[0].length;
    for (let j = 0; j + 1 < rows.length; j += 1) {
      for (let i = 0; i < count; i += 1) {
        const k = (i + 1) % count;
        out(rows[j][i], rows[j][k], rows[j + 1][k]);
        out(rows[j][i], rows[j + 1][k], rows[j + 1][i]);
      }
    }
    for (const row of [rows[0], rows[rows.length - 1]]) for (let i = 0; i < count; i += 1) out(centre(row), row[i], row[(i + 1) % count]);
  };
  const mirrored = (rows) => { stack(rows); stack(rows.map((row) => row.map((p) => [-p[0], p[1], p[2]]))); };
  return { stack, mirrored, done: () => ({ positions: Float32Array.from(positions), normals: Float32Array.from(normals), indices }) };
}

const cut = (loft, stations, sides = 8) => stations.map((t) => Array.from({ length: sides }, (_, i) => loft.surface(t, ((i + 0.5) / sides) * PI * 2).p));

export function blockOut(m, field) {
  const s = solids(), P = field.parts, { y, H } = m;
  const y0 = y.crotch - 0.005, y1 = y.neck + H * 0.04, T = (v) => (v - y0) / (y1 - y0);
  // Pelvis and rib cage as two solids with the waist between.
  s.stack(cut(P.torso, [y.crotch, y.hip, y.waist - 0.04].map(T)));
  s.stack(cut(P.torso, [y.waist + 0.04, y.rib, y.chest, y.armpit, y.shoulder].map(T)));
  s.stack(cut(P.torso, [y.waist - 0.035, y.waist + 0.035].map(T), 6));
  s.stack(cut(P.torso, [y.shoulder + 0.004, y.shoulder + H * 0.12].map(T), 6));
  s.stack(cut(P.neck, [0.1, 1], 6));
  // Balls where the limbs turn.
  const ball = (p, r) => s.mirrored([0.7, 0, -0.7].map((h) => [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([a, b]) => [p[0] + a * r * Math.sqrt(1 - h * h), p[1] + h * r, p[2] + b * r * Math.sqrt(1 - h * h)])));
  const J = m.joints, w = m.w;
  ball(J.shoulder, w.arm * 1.3); ball(J.elbow, w.arm * 0.95); ball(J.knee, w.leg * 0.62); ball(J.hip, w.leg * 0.85);
  s.mirrored(cut(P.leg, [0.08, 0.45, 0.95], 6));
  s.mirrored(cut(P.leg, [1.05, 1.4, 1.95], 6));
  s.mirrored(cut(P.arm, [0, 0.4, 0.96], 6));
  s.mirrored(cut(P.arm, [1.04, 1.3, 1.95], 6));
  s.mirrored(cut(P.foot, [0, 1], 6));
  s.mirrored(cut(P.foot, [1, 2, 3], 6));
  s.mirrored(cut(P.hand.palm, [0, 0.5, 1], 4));
  for (const f of [...P.hand.fingers, P.hand.thumb]) s.mirrored(cut(f, [0, 1, 2], 4));
  // The head: a skull with a flat face, a jaw wedge, a nose wedge and two ears.
  const { centre: c } = field, mk = field.marks;
  const at = (x, yy, z) => [c[0] + x * H, c[1] + yy * H, c[2] + z * H];
  const flat = (yy, w, front, back) => [at(-w * 0.75, yy, front), at(w * 0.75, yy, front), at(w, yy, 0.05), at(w * 0.85, yy, back), at(-w * 0.85, yy, back), at(-w, yy, 0.05)];
  s.stack([flat(-0.1, 0.34, 0.33, -0.36), flat(0.1, 0.36, 0.36, -0.44), flat(0.34, 0.33, 0.33, -0.42), flat(0.49, 0.18, 0.14, -0.24)]);
  const wide = 0.2 + 0.05 * mk.f.jaw + 0.06 * m.man;
  s.stack([flat(-0.1, 0.33, 0.33, -0.05), flat(-0.3, wide * 1.15, 0.33, -0.02), flat(-0.48, wide * 0.55, 0.31, 0.1)]);
  // Brow ledge and the barrel of the mouth.
  const n = mk.nose;
  s.mirrored([[at(0.02, 0.06, 0.32), at(0.27, 0.07, 0.27), at(0.27, 0.11, 0.27), at(0.02, 0.11, 0.33)], [at(0.02, 0.06, 0.39), at(0.25, 0.07, 0.34), at(0.25, 0.11, 0.33), at(0.02, 0.11, 0.39)]]);
  s.stack([0.05, -0.05].map((d) => [at(-0.13, mk.mouth.y + d, 0.3), at(-0.06, mk.mouth.y + d, 0.385), at(0.06, mk.mouth.y + d, 0.385), at(0.13, mk.mouth.y + d, 0.3)]));
  s.mirrored([0.02, -0.03].map((d) => [at(mk.eye.x - 0.05, d, 0.3), at(mk.eye.x, d, 0.36), at(mk.eye.x + 0.05, d, 0.3), at(mk.eye.x, d, 0.27)]));
  s.stack([[at(-0.025, 0.04, 0.34), at(0.025, 0.04, 0.34), at(0, 0.04, 0.36)], [at(-n.w * 1.3, n.y - 0.03, 0.34), at(n.w * 1.3, n.y - 0.03, 0.34), at(0, n.y, n.z)]]);
  s.mirrored([[at(0.34, 0.04, -0.04), at(0.34, 0.04, -0.12), at(0.34, -0.16, -0.08), at(0.34, -0.16, -0.02)], [at(0.4, 0.05, -0.05), at(0.4, 0.05, -0.14), at(0.38, -0.17, -0.09), at(0.38, -0.17, -0.03)]]);
  return s.done();
}
