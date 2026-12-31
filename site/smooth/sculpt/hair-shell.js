// The solved hair of one head, read from its tables: a surface at a thickness over the skull,
// a cover that says where hair grows and a direction it is combed. All of it hangs on
// field.head, so it follows the head when the face changes.
import { GRIDS, SOLVED } from "./hair-data.js";
import { dirOf, ORIGIN } from "./hair-flow.js";

const { min, max, floor, atan2, asin, hypot, PI } = Math;
export const solvedFor = (name) => SOLVED[name] || null;

/** Values of a grid [[first, step, count] az, [first, step, count] el] read between its points. */
export function lookup([az, el], values, width = 1) {
  return (a, e, k = 0) => {
    let x = ((((a - az[0]) / az[1]) % az[2]) + az[2]) % az[2];
    const y = min(el[2] - 1.000001, max(0, (e - el[0]) / el[1])), i = floor(x), j = floor(y), i1 = (i + 1) % az[2];
    x -= i;
    const at = (q, r) => values[(r * az[2] + q) * width + k], f = y - j;
    return (at(i, j) * (1 - x) + at(i1, j) * x) * (1 - f) + (at(i, j + 1) * (1 - x) + at(i1, j + 1) * x) * f;
  };
}

/** The same without corners between the grid's points: a coarse table still gives a round head. */
export function lookupRound(grid, values) {
  const [az, el] = grid, at = lookup(grid, values), w = (t) => [((2 - t) * t - 1) * t / 2, ((3 * t - 5) * t * t + 2) / 2, ((4 - 3 * t) * t + 1) * t / 2, ((t - 1) * t * t) / 2];
  return (a, e) => {
    const x = (a - az[0]) / az[1], y = min(el[2] - 1.000001, max(0, (e - el[0]) / el[1])), i = floor(x), j = floor(y), u = w(x - i), v = w(y - j);
    let sum = 0;
    for (let q = 0; q < 4; q += 1) for (let r = 0; r < 4; r += 1) sum += u[q] * v[r] * at(az[0] + (i + q - 1) * az[1], el[0] + min(el[2] - 1, max(0, j + r - 1)) * el[1]);
    return sum;
  };
}

const numbers = (text, scale) => Float32Array.from(text.split(" "), (v) => v / scale);

/** Skull reach on a fine grid, worked out once: ray marching for every point would be slow. */
export function reachTable(F) {
  const az = [-180, 4, 90], el = [-78, 3, 57], values = new Float32Array(az[2] * el[2]);
  for (let j = 0; j < el[2]; j += 1) for (let i = 0; i < az[2]; i += 1) values[j * az[2] + i] = F.reach(dirOf(az[0] + i * az[1], el[0] + j * el[1]));
  return lookup([az, el], values);
}

/** angles of a point in head units, as seen from the middle of the head */
export function angles(p) {
  const x = p[0] - ORIGIN[0], y = p[1] - ORIGIN[1], z = p[2] - ORIGIN[2], r = hypot(x, y, z) || 1;
  return [(atan2(x, z) * 180) / PI, (asin(y / r) * 180) / PI];
}

/** One solved surface over the head: its thickness, cover and combing. */
export function shell(reach, table) {
  const thick = lookup(GRIDS.t, numbers(table.t, 1000));
  const cover = lookup(GRIDS.c, Float32Array.from(table.c, (v) => v / 9));
  const flow = table.f ? lookup(GRIDS.f, numbers(table.f, 99), 3) : null;
  /** The point at az, el, `lift` head units outside the solved outer surface. */
  const point = (az, el, lift = 0) => {
    const d = dirOf(az, el), skin = reach(az, el), r = skin + max(0.003, thick(az, el) + lift);
    return [ORIGIN[0] + d[0] * r, ORIGIN[1] + d[1] * r, ORIGIN[2] + d[2] * r];
  };
  const combed = (az, el) => (flow ? [flow(az, el, 0), flow(az, el, 1), flow(az, el, 2)] : [0, -1, 0]);
  return { thick, cover, combed, point, reach };
}
