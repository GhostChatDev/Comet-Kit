// Where hair may run: rays out of the head, and smooth guide curves that hug it.
// Everything here is in head units, read through field.head, so hair follows the head's form.
import { sub, unit } from "./body-loft.js";

const { sin, cos, PI, hypot, min, max, floor } = Math;
export const ORIGIN = [0, 0.06, -0.06];

export function random(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => { s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5) >>> 0; return s / 4294967296; };
}

export const dirOf = (az, el) => [sin((az * PI) / 180) * cos((el * PI) / 180), sin((el * PI) / 180), cos((az * PI) / 180) * cos((el * PI) / 180)];

export function frame(field) {
  const { centre: c, H, head } = field;
  const world = (h) => [c[0] + h[0] * H, c[1] + h[1] * H, c[2] + h[2] * H];
  const dist = (h) => head(...world(h)) / H;
  const out = (d, t) => [ORIGIN[0] + d[0] * t, ORIGIN[1] + d[1] * t, ORIGIN[2] + d[2] * t];
  // How far the skin is from the middle of the head, along d.
  const reach = (d) => {
    let t = 0.12;
    while (t < 0.9 && dist(out(d, t)) < 0) t += 0.035;
    let lo = t - 0.035, hi = t;
    for (let i = 0; i < 9; i += 1) { const m = (lo + hi) / 2; if (dist(out(d, m)) < 0) lo = m; else hi = m; }
    return hi;
  };
  const on = (az, el, lift = 0) => { const d = dirOf(az, el); return out(d, reach(d) + lift); };
  /** A control point [az, el, lift] on the scalp, or { p: [x, y, z] } free, as [x, y, z, lift, hug]. */
  const resolve = (k) => (Array.isArray(k) ? [...on(k[0], k[1], k[2]), k[2], 1] : [...k.p, 0.012, 0]);
  // No point of a curve may sink into the head.
  const clear = (p) => {
    const q = sub(p, ORIGIN), r = hypot(...q), d = unit(q), lift = max(0.002, p[3]), skin = reach(d);
    return r < skin + lift ? out(d, skin + lift) : [p[0], p[1], p[2]];
  };
  return { marks: field.marks, field, H, world, dist, reach, on, resolve, clear, out };
}

/** Catmull-Rom through points of any length; t runs 0 to 1 over the whole list. */
export function spline(points, t) {
  const n = points.length - 1, x = min(n - 1e-9, max(0, t * n)), i = floor(x), k = x - i;
  const p1 = points[i], p2 = points[i + 1];
  const p0 = points[i - 1] || p1.map((v, a) => 2 * v - p2[a]), p3 = points[i + 2] || p2.map((v, a) => 2 * v - p1[a]);
  return p1.map((v, a) => 0.5 * (2 * v + (p2[a] - p0[a]) * k + (2 * p0[a] - 5 * v + 4 * p2[a] - p3[a]) * k * k + (3 * v - p0[a] - 3 * p2[a] + p3[a]) * k * k * k));
}

/** A guide curve from control points: t (0 root, 1 tip) -> point in head units, outside the head. */
export function curve(F, controls) {
  const list = controls.map(F.resolve);
  return (t) => F.clear(spline(list, t));
}

/** A surface spanned by guides of equal length: u picks the lock across, t runs along it. */
export function surface(F, guides, { closed = false } = {}) {
  const lists = guides.map((g) => g.map(F.resolve));
  if (closed) lists.push(lists[0]);
  const columns = new Map();
  const column = (u) => {
    if (!columns.has(u)) columns.set(u, lists[0].map((_, k) => spline(lists.map((l) => l[k]), u)));
    return columns.get(u);
  };
  return (u, t) => F.clear(spline(column(u), t));
}
