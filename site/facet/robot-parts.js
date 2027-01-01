// Machine pieces for the low-poly robot: rings, rods, balls, slabs and bent plates. Each is a closed solid with thickness.
import { skin, add, sub, unit, cross, dot, mix } from "./kit.js";

const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
/** Two directions across `d`. */
export const across = (d, hint = Z) => { const u = unit(cross(Math.abs(dot(d, hint)) > 0.95 ? X : hint, d)); return [u, cross(d, u)]; };
/** n points round `at` in the plane of u and v. */
export const ring = (at, u, v, ru, rv = ru, n = 8, turn = 0) => Array.from({ length: n }, (_, i) => { const a = (i / n + turn) * 2 * Math.PI; return add(add(at, u, Math.cos(a) * ru), v, Math.sin(a) * rv); });
/** Rings closed at both ends. colour(row, column): column -1 is an end. */
export const solid = (rows, bone, colour = "shell") => skin(rows, bone, { colour, top: true, bottom: true });
/** A rod from a to b: rows of [share of the way, radius]. */
export function rod(a, b, rows, bone, colour, n = 8, hint = Z) {
  const [u, v] = across(unit(sub(b, a)), hint);
  return solid(rows.map(([t, r]) => ring(mix(a, b, t), u, v, r, r, n, 0.5 / n)), bone, colour);
}
/** A ball cut in planes, its axis along d. It sits on a joint, so the pieces round it can turn without a tear. */
export function ball(at, r, bone, colour, { d = Y, n = 8, flat = 1 } = {}) {
  const [u, v] = across(d);
  return solid([-64, -24, 24, 64].map((deg) => { const a = (deg * Math.PI) / 180; return ring(add(at, d, Math.sin(a) * r * flat), u, v, Math.cos(a) * r, Math.cos(a) * r, n, 0.5 / n); }), bone, colour);
}
/** A rectangle with cut corners round `at`: 8 points. Sides 0 to 7: corner, +u, corner, -v, corner, -u, corner, +v. */
export const slab = (at, u, v, a, b, cut = 0) => [[a - cut, b], [a, b - cut], [a, -b + cut], [a - cut, -b], [-a + cut, -b], [-a, -b + cut], [-a, b - cut], [-a + cut, b]].map(([i, j]) => add(add(at, u, i), v, j));
/** Slabs one over the other: rows of [height, half width, half depth, cut, z of the middle]. Side 7 is the front, 3 the back. */
export const stack = (rows, bone, colour) => solid(rows.map(([y, w, d, cut, z = 0]) => slab([0, y, z], X, Z, w, d, cut)), bone, colour);
/** The outline of a rounded box seen from above: [x, z] at the angle a from the front. */
export const outline = (w, d, z = 0, p = 0.72) => (a) => { const s = Math.sin(a), c = Math.cos(a); return [w * Math.sign(s) * Math.abs(s) ** p, z + d * Math.sign(c) * Math.abs(c) ** p]; };
/** A plate bent round an outline from angle a0 to a1 (degrees), between two heights, `thick` proud of it. */
export function bent(line, a0, a1, n, y0, y1, thick, bone, colour, sink = 0.004) {
  const rows = Array.from({ length: n + 1 }, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180, [x, z] = line(a), l = Math.hypot(x, z) || 1, at = (k, y) => [x + (x / l) * k, y, z + (z / l) * k];
    return [at(-sink, y0), at(thick, y0), at(thick, y1), at(-sink, y1)];
  });
  return solid(rows, bone, colour);
}
