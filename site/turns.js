// Turns in 3D: a joint's angles (as rig.js reads them), quaternions, and the way between two of them.
import { quaternionOf } from "./rig.js";

export const times = (a, b) => a.map((row) => [0, 1, 2].map((c) => row[0] * b[0][c] + row[1] * b[1][c] + row[2] * b[2][c]));
export const turned = (m, p) => m.map((row) => row[0] * p[0] + row[1] * p[1] + row[2] * p[2]);
/** A quaternion [x, y, z, w] as a turn. */
export const matrixOf = ([x, y, z, w]) => [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
  [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]];
/** The angles [fwd, ry, rz] as a turn. */
export const matrixIn = ([fwd, ry, rz]) => matrixOf(quaternionOf({ fwd, ry, rz }));
const degrees = (radians) => (radians * 180) / Math.PI;

/** The angles [fwd, ry, rz] of a turn: rig.js builds the same turn from them. */
export function anglesOf(m) {
  const sine = Math.min(1, Math.max(-1, m[1][2]));
  if (Math.abs(sine) > 0.99999) return [degrees(Math.asin(sine)), degrees(Math.atan2(-m[2][0], m[0][0])), 0]; // straight up or down
  return [degrees(Math.asin(sine)), degrees(Math.atan2(m[0][2], m[2][2])), degrees(Math.atan2(m[1][0], m[1][1]))];
}

/** The turn that brings direction `a` onto `b` by the shortest way. */
export function onto(a, b) {
  const v = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], w = 1 + a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  if (w < 1e-6) { // quite the other way: half a turn about any line square to it
    const u = Math.abs(a[0]) < 0.9 ? [0, a[2], -a[1]] : [-a[2], 0, a[0]], l = Math.hypot(...u);
    return u.map((x, r) => u.map((y, c) => (2 * x * y) / l / l - (r === c ? 1 : 0)));
  }
  const long = Math.hypot(...v, w);
  return matrixOf([...v, w].map((n) => n / long));
}

/** Between two sets of angles by the shortest way, `k` from 0 to 1. */
export function midway(a, b, k) {
  const [p, q] = [a, b].map(([fwd, ry, rz]) => quaternionOf({ fwd, ry, rz })), way = p.reduce((s, v, i) => s + v * q[i], 0) < 0 ? -1 : 1;
  const mixed = p.map((v, i) => v * (1 - k) + way * q[i] * k), size = Math.hypot(...mixed);
  return anglesOf(matrixOf(mixed.map((v) => v / size)));
}
