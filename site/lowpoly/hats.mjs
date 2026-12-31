// Hats and hoods.
import { ring, add } from "./shapes.mjs";

/** The wide pointed hat: a waving brim, a cone whose tip falls to one side, a band with a buckle. */
export function witch(mesh, m, { colour, under = colour, band, buckle = "#d8a84a", wide = 10, high = 11, lean = 1 }) {
  const n = 12;
  const edge = ring(0, 61.0, -0.2, wide, wide * 0.94, n).map((p, i) => [p[0], p[1] + (i % 2 ? 0.7 : -0.35) - (p[2] > 4 ? 0.5 : 0), p[2]]);
  const inner = ring(0, 62.0, -0.4, 4.3, 4.3, n);
  mesh.sheet([[...edge, edge[0]].reverse(), [...inner, inner[0]].reverse()], colour, "head", { back: under, thick: 0.35 });
  const top = 62.0 + high;
  mesh.loft([inner, ring(0, 65.4, -0.7, 3.25, 3.25, n), ring(lean * 0.6, 68.4, -1.3, 2.0, 2.0, n), ring(lean * 1.9, top - 1.6, -2.2, 1.05, 1.05, n), ring(lean * 4.2, top - 2.4, -3.0, 0.08, 0.08, n)], colour, "head");
  if (band) mesh.loft([ring(0, 62.05, -0.4, 4.45, 4.45, n), ring(0, 64.0, -0.55, 3.95, 3.95, n)], band, "head");
  if (band && buckle) { mesh.box([0, 63.0, 3.85], [2.1, 1.9, 0.6], buckle, "head"); mesh.box([0, 63.0, 4.2], [0.9, 0.8, 0.3], band, "head"); }
}

/** The straw cone: wide, shallow, with a knob. */
export function cone(mesh, m, { colour, under, knob, ties, feathers }) {
  if (feathers) plume(mesh, feathers);
  const n = 12, edge = ring(0, 61.2, -0.2, 9.4, 9.0, n);
  mesh.loft([edge, ring(0, 63.9, -0.3, 5.0, 4.8, n), ring(0, 66.6, -0.4, 0.5, 0.5, n)], colour, "head", { top: true });
  mesh.loft([edge, ring(0, 62.3, -0.2, 4.0, 4.0, n)], under || colour, "head", { more: { inward: true } });
  if (knob) mesh.gem([0, 67.4, -0.4], 0.85, 1.2, knob, "head", { low: 0.8 });
  if (ties) for (const k of [-1, 1]) mesh.bar([k * 4.6, 62.6, -1.5], [k * 5.4, 54.5, -2.6], 0.9, 0.3, ties, "head", { w2: 0.7 });
}

/** A hood over the head and neck, coming to a point. `tip`: how far the point hangs behind; `peak`: how far it stands over the brow. */
export function hood(mesh, m, { colour, inside = "#14181f", tip = 0, peak = 1.6, cowl = true, wide = 1 }) {
  const n = 12, R = [[50.6, 5.3, 4.9, -0.6], [54.8, 5.9, 5.4, -0.5], [59.4, 6.1, 5.8, -0.2], [63.6, 5.4, 5.5, -0.2], [66.8, 3.4, 3.9, -0.8]].map(([y, rx, rz, z]) => ring(0, y, z, rx * wide, rz, n));
  for (const i of [0, 1, n - 1]) { const mid = i === 0; R[2][i] = add(R[2][i], [0, 0, peak * 0.3]); R[3][i] = add(R[3][i], [0, mid ? 1.1 : 0.4, mid ? peak : peak * 0.6]); R[4][i] = add(R[4][i], [0, mid ? 0.7 : 0.3, peak * 0.9]); }
  const open = (j, i) => j < 3 && (i === 0 || i === n - 1 || (j > 0 && (i === 1 || i === n - 2)));
  const point = [0, 71.2 - (tip ? 1 : 0), -2.6], apex = ring(point[0], point[1], point[2], 0.08, 0.08, n);
  mesh.loft(R, colour, (p) => (p[1] < 52 ? [["chest", 1]] : [["head", 1]]), { skip: open });
  mesh.loft([R[4], apex], colour, "head");
  mesh.loft(R.map((r) => r.map((p) => [p[0] * 0.9, p[1] - 0.3, p[2] * 0.88 - 0.3])), inside, "head", { skip: open, more: { flat: true, inward: true } });
  // the edge of the opening, so that the cloth has a thickness
  const rim = [R[0][n - 1], R[1][n - 2], R[2][n - 2], R[3][n - 1], R[3][0], R[3][1], R[2][2], R[1][2], R[0][1]];
  for (let i = 0; i + 1 < rim.length; i += 1) mesh.bar(rim[i], rim[i + 1], 1.25, 1.25, colour, "head");
  if (tip) { const a = [1.2, 68.4, -5.6], b = [2.8, 66.6 - tip * 0.45, -7.4 - tip * 0.35], c = [4.6, 63.6 - tip, -7.6 - tip * 0.4]; mesh.bar([0, 69.0, -2.6], a, 4.2, 3.2, colour, "head", { w2: 2.6, t2: 2.0 }); mesh.bar(a, b, 2.6, 2.0, colour, "head", { w2: 1.3, t2: 1.0 }); mesh.bar(b, c, 1.3, 1.0, colour, "head", { w2: 0.1, t2: 0.1 }); }
  if (cowl) { // the cloth that lies on the shoulders
    const hi = ring(0, 52.6, -0.3, 4.9, 4.4, n), lo = ring(0, 46.0, 0, 10.2 * m.broad, 6.0, n).map((p, i) => [p[0], p[1] - (i === 0 || i === n / 2 ? 3.2 : i % 2 ? -0.9 : 0.5), p[2]]);
    mesh.sheet([[...lo, lo[0]], [...hi, hi[0]]], colour, "chest", { back: inside, thick: 0.3 });
  }
}

/** A tuft of dark feathers that stands up behind. */
export function plume(mesh, colour, from = [0, 66.4, -0.6]) {
  for (const [x, y, z, w] of [[-4.2, 73.5, -4.5, 1.7], [-1.0, 76.5, -3.5, 2.2], [2.6, 75.0, -4.2, 2.0], [5.4, 71.0, -5.0, 1.6], [0.4, 70.5, -7.5, 2.0], [-3.0, 68.0, -6.8, 1.5]]) mesh.bar(from, [x, y, z], w, w * 0.35, colour, "head", { w2: 0.08, t2: 0.08 });
}

/** A band round the brow with a metal plate. */
export function headband(mesh, m, { colour, plate }) {
  mesh.loft([ring(0, 59.9, -0.2, 4.45, 4.5, 12), ring(0, 61.6, -0.3, 4.4, 4.45, 12)], colour, "head");
  if (plate) mesh.box([0, 60.75, 4.35], [3.6, 1.3, 0.35], plate, "head");
}
