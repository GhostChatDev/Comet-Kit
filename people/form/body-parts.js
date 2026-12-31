// The parts of a grown body as lofts and a few round forms. Left side only; the field mirrors x.
import { loft, sub } from "./body-loft.js";

const { max, min, sqrt, hypot } = Math;
const mixY = (a, b, t) => a + (b - a) * t;

export const egg = ({ at, r }, x, y, z) => {
  const u = (x - at[0]) / r[0], v = (y - at[1]) / r[1], w = (z - at[2]) / r[2], k = sqrt(u * u + v * v + w * w);
  return k < 1e-6 ? -min(...r) : (k * (k - 1)) / hypot(u / r[0], v / r[1], w / r[2]);
};
export const rod = ({ a, b, r }, x, y, z) => {
  const d = sub(b, a), t = min(1, max(0, ((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2)));
  return hypot(x - a[0] - d[0] * t, y - a[1] - d[1] * t, z - a[2] - d[2] * t) - r;
};

export function bodyParts(m) {
  const { w, y, joints: j, H, man, s, hand, foot, body } = m, out = {}, mus = body.muscle;
  // Torso: from the fork of the legs up to the neck. t runs 0 to 1 over its height.
  const y0 = y.crotch - 0.005, y1 = y.neck + H * 0.04, T = (v) => (v - y0) / (y1 - y0);
  const rows = [
    [y.crotch - 0.005, w.hip * 0.62, w.front * 0.5, w.back * 0.66],
    [y.crotch + 0.04 * s, w.hip * 0.92, w.front * 0.78, w.back * 0.98],
    [y.hip, w.hip, w.belly * 0.95, w.back * 1.12],
    [mixY(y.hip, y.waist, 0.5), mixY(w.hip, w.waist, 0.42), w.belly * 1.02, w.back * 0.98],
    [y.waist, w.waist, w.belly * 0.98, w.back * 0.8],
    [y.rib, mixY(w.waist, w.chest, 0.7), w.front * 0.92, w.back * 0.94],
    [y.chest, w.chest, w.front, w.back * 1.05],
    [y.armpit, w.chest * 1.04, w.front * 0.94, w.back * 1.05],
    [mixY(y.armpit, y.shoulder, 0.6), w.shoulder * 0.88, w.front * 0.74, w.back * 0.9],
    [y.shoulder, w.shoulder * 0.66, w.front * 0.54, w.back * 0.68],
    [y.shoulder + H * 0.09, w.neck * 1.4, w.neck * 1.0, w.neck * 1.12],
    [y1, w.neck * 0.95, w.neck * 0.85, w.neck * 0.95],
  ].map((r) => [T(r[0]), r[1], r[2], r[3]]);
  out.torso = loft([[0, y0, -0.004], [0, y1, -0.014]], rows, { n: 2.2 });
  out.torsoAt = T;
  const nb = [0, y.neck - H * 0.14, -0.024 * s], nt = [0, y.chin + H * 0.22, -0.004];
  out.neck = loft([nb, nt], [[0, w.neck * 1.25, w.neck, w.neck * 1.05], [0.35, w.neck, w.neck * 0.92, w.neck], [1, w.neck * 0.96, w.neck * 0.96, w.neck * 0.96]]);
  const a = w.arm, delt = 1.14 + 0.3 * mus, bi = 0.98 + 0.26 * mus;
  out.arm = loft([j.shoulder, j.elbow, j.wrist], [
    [-0.14, a * 0.8, a * 0.86, a * 0.86], [0.1, a * delt, a * 1.14, a * 1.16], [0.28, a * (delt - 0.08), a * 1.08, a * 1.1],
    [0.52, a * 0.94, a * bi, a * 1.04], [0.86, a * 0.8, a * 0.8, a * 0.82],
    [1, a * 0.84, a * 0.76, a * 0.86], [1.22, a * (0.92 + 0.1 * mus), a * 0.88, a * 0.86],
    [1.55, a * 0.74, a * 0.7, a * 0.68], [1.82, a * 0.56, a * 0.6, a * 0.6], [2, hand.wide * 0.56, hand.wide * 0.68, hand.wide * 0.68],
  ]);
  const l = w.leg;
  out.leg = loft([j.hip, j.knee, j.ankle], [
    [-0.12, l * 0.94, l * 0.92, l * 1.06], [0.14, l, l * 0.98, l * 1.04], [0.4, l * 0.88, l * (0.92 + 0.08 * mus), l * 0.88],
    [0.78, l * 0.66, l * 0.7, l * 0.64], [1, l * 0.59, l * 0.62, l * 0.56], [1.12, l * 0.56, l * 0.55, l * 0.6],
    [1.34, l * (0.6 + 0.06 * mus), l * 0.5, l * (0.74 + 0.1 * mus)], [1.6, l * 0.46, l * 0.42, l * 0.52],
    [1.86, l * 0.36, l * 0.38, l * 0.4], [2.02, l * 0.38, l * 0.42, l * 0.45],
  ]);
  // From the ankle down and forward; side stays -x so the front turns to the top.
  const [ax, , az] = j.ankle, fw = foot.wide, fl = foot.long;
  const path = [[ax, y.ankle + 0.03 * s, az], [ax + 0.002, fw * 0.95, az + 0.012], [ax + 0.006, fw * 0.74, az + fl * 0.42], [ax + 0.008, fw * 0.6, az + fl * 0.68]];
  out.foot = loft(path, [
    [0, l * 0.37, l * 0.4, l * 0.4], [1, fw * 0.92, fw * 1.2, fw * 1.02], [2, fw * 1.02, fw * 0.74, fw * 0.86], [3, fw * 0.95, fw * 0.5, fw * 0.62],
  ], { side: [-1, 0, 0], n: 2.3 });
  // Forms that no ring of a loft can give: chest, seat and the slope from neck to shoulder.
  const { fat } = body, mm = (a1, b1) => mixY(a1, b1, man) * s;
  out.chest = { at: [mm(0.068, 0.082), y.chest - mm(0.012, -0.012), w.front * 0.62], r: [mm(0.058, 0.082), mm(0.056, 0.058), mm(0.056, 0.03) * (0.9 + 0.2 * fat + 0.16 * mus * man)] };
  out.seat = { at: [w.hip * 0.46, y.hip - 0.004 * s, -w.back * 0.56], r: [0.082 * s, 0.092 * s, (0.062 - 0.008 * man + 0.02 * fat) * s] };
  out.slope = { a: [0, y.shoulder + H * 0.2, -0.03 * s], b: [j.shoulder[0] * 0.86, y.shoulder - 0.012 * s, -0.022 * s], r: (0.026 + 0.026 * mus) * s };
  return out;
}
