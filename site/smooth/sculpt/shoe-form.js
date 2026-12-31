// The form of a shoe. Outline, top line, sole and heel are drawn as small tables; one formula makes the solid from them.
// z is counted from the back of the heel, x from the middle (the big toe's side is minus), y from the ground. Heights are for a person of size 1.
import { smin, smooth } from "./body-loft.js";

const { max, min, abs, hypot } = Math;
/** sole: thickness; heel: how much higher it stands; welt: how far the sole looks out; high: where the shoe ends; tops: the top line; slim, round: the outline. */
export const SHOES = {
  boots: { label: "Laced boots", sole: 0.024, heel: 0.014, welt: 0.0055, high: 0.2, slim: 1, round: 2.3, laces: 5, tops: [0.066, 0.08, 0.088, 0.088, 0.07, 0.054, 0.046, 0.042, 0.038] },
  sneakers: { label: "Sneakers", sole: 0.03, heel: 0.005, welt: 0.004, high: 0.098, slim: 1.02, round: 2.2, laces: 5, tops: [0.054, 0.066, 0.075, 0.074, 0.058, 0.043, 0.035, 0.031, 0.027] },
  shoes: { label: "Leather shoes", sole: 0.011, heel: 0.018, welt: 0.004, high: 0.088, slim: 0.92, round: 1.9, laces: 3, tops: [0.052, 0.062, 0.07, 0.068, 0.051, 0.039, 0.033, 0.029, 0.024] },
  tall: { label: "Riding boots", sole: 0.012, heel: 0.026, welt: 0.004, high: 0.2, slim: 0.95, round: 1.95, laces: 0, tops: [0.066, 0.08, 0.088, 0.086, 0.066, 0.049, 0.04, 0.035, 0.03] },
  plated: { label: "Armoured shoes", sole: 0.013, heel: 0.012, welt: 0.004, high: 0.2, slim: 1.02, round: 1.75, laces: 0, tops: [0.068, 0.082, 0.09, 0.09, 0.071, 0.054, 0.046, 0.04, 0.031] },
};
export const shoeOf = (look = {}) => (Object.hasOwn(SHOES, look.shoes ?? "") ? look.shoes : "boots");

const AT = [0, 0.1, 0.25, 0.38, 0.5, 0.62, 0.75, 0.88, 1];
const OUTER = [0.62, 0.67, 0.68, 0.71, 0.82, 0.93, 0.93, 0.84, 0.72], INNER = [0.62, 0.66, 0.62, 0.6, 0.7, 0.86, 0.95, 0.95, 0.9];
/** A smooth curve through a drawn row of numbers. */
const drawn = (list) => { const table = Float64Array.from({ length: 402 }, (_, i) => curve(list, i / 400)); return (u) => { const v = u <= 0 ? 0 : u >= 1 ? 400 : u * 400, i = v | 0, a = table[i]; return a + (table[i + 1] - a) * (v - i); }; };
const curve = (list, u) => {
  let i = 0; while (i < AT.length - 2 && AT[i + 1] < u) i += 1;
  const grade = (k) => (k <= 0 || k >= AT.length - 1 ? 0 : (list[k + 1] - list[k - 1]) / (AT[k + 1] - AT[k - 1])), w = AT[i + 1] - AT[i], t = min(1, max(0, (u - AT[i]) / w)), t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * list[i] + (t3 - 2 * t2 + t) * w * grade(i) + (3 * t2 - 2 * t3) * list[i + 1] + (t3 - t2) * w * grade(i + 1);
};

const outer = drawn(OUTER), inner = drawn(INNER);

export function shoeForm(m, kind = "boots") {
  const K = SHOES[kind], { s, foot } = m, L = foot.long * 1.09, W = foot.wide * 1.04 * K.slim, tops = drawn(K.tops), shaft = m.w.leg * 0.4 + 0.013 * s, high = K.high * s;
  // Heel to toe the foot comes down; at the toes the sole lifts a little off the ground.
  const lift = (u) => 0.011 * s * max(0, (u - 0.74) / 0.26) ** 2, base = (u) => K.heel * s * (1 - smooth(0.3, 0.68, u)) + lift(u), welt = (u) => base(u) + K.sole * s;
  const under = (u) => (base(u) + (u > 0.2 && u < 0.62 ? 0.0012 * s * smooth(0.24, 0.34, u) * (1 - smooth(0.5, 0.62, u)) : 0)) * smooth(0.265, 0.3, u);
  // 1 on the outline, smaller inside; the ends close as rounded curves.
  const flat = (x, z, grow = 0) => {
    const u = z / L, X = x + 0.1 * W * smooth(0.4, 1, u), side = abs(X) / ((X > 0 ? outer(u) : inner(u)) * W + grow), g = grow / L, end = max(0, (0.17 - u) / (0.17 + g), (u - 0.76) / (0.24 + g));
    return (side ** K.round + end ** K.round) ** (1 / K.round);
  };
  const solid = (x, y, z) => { const u = z / L, a = flat(x, z), b = max(0, (y - welt(u) + 0.01 * s) / ((tops(u) + 0.01) * s)); return (a ** 2.5 + b ** 2.5) ** 0.4 - 1; };
  // A formula's value over its steepness is close to a true distance.
  const true3 = (f) => (x, y, z) => { const e = 0.0008, v = f(x, y, z), g = hypot(f(x + e, y, z) - v, f(x, y + e, z) - v, f(x, y, z + e) - v) / e; return v / max(g, 6); };
  const body = true3(solid), plan = (x, z, grow) => { const e = 0.0008, v = flat(x, z, grow) - 1; return v / max(6, hypot(flat(x + e, z, grow) - 1 - v, flat(x, z + e, grow) - 1 - v) / e); };
  const ankle = (x, y, z, more = 0) => hypot(x, (z - 0.215 * L + 0.05 * (y - 0.1 * s)) * 0.93) - shaft - more + 0.0085 * s * smooth(0.115 * s, 0.17 * s, y); // slimmer where a trouser leg hangs over it
  // The opening: higher behind than before the ankle.
  const rim = (z) => high - 0.012 * s * smooth(0.05, 0.4, z / L) + 0.012 * s * smooth(0.14, 0.02, z / L), low = K.high < 0.15;
  const upper = (x, y, z) => {
    const leg = max(ankle(x, y, z), 0.05 * s - y), foot = body(x, y, z), one = smin(leg, foot, 0.036 * s);
    // A low shoe ends in a soft padded edge; the sock goes on out of it.
    return low ? min(max(smin(max(ankle(x, y, z, 0.004 * s), 0.05 * s - y), foot, 0.036 * s), y - rim(z)), one + 0.0005) : one;
  };
  const sole = (x, y, z) => { const u = z / L, d = plan(x, z, K.welt * s), b = max(y - welt(u), under(u) - y); return smax(d, b, 0.004 * s); };
  // Well above the sole only the upper counts, well below its top only the sole.
  const distance = (x, y, z) => { const w = welt(z / L) - 0.004 * s - y; return w < -0.025 * s ? upper(x, y, z) : w > 0.006 * s ? sole(x, y, z) : smin(max(upper(x, y, z), w), sole(x, y, z), 0.0016 * s); };
  return { kind, K, distance, upper, L, W, base, welt, under, rim, low, top: (K.sole + K.heel) * s, high: 0.2 * s, plan };
}
const smax = (a, b, k) => -smin(-a, -b, k);
