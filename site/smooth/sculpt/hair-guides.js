// Guide curves grown along the combed direction, root to tip, evenly over the hair.
import { random, dirOf, spline } from "./hair-flow.js";
import { angles } from "./hair-shell.js";

const { min, max, sqrt, asin, atan2, cos, sin, hypot, PI } = Math;

/** n points spread evenly over the ball of directions, a little shaken, where hair grows. */
export function seeds(S, n, { seed = 5, least = 0.6 } = {}) {
  const r = random(seed), out = [];
  for (let i = 0; i < n; i += 1) {
    const y = 1 - (2 * (i + 0.2 + 0.6 * r())) / n, a = i * 2.39996323 + (r() - 0.5) * 0.3;
    const az = (atan2(sin(a), cos(a)) * 180) / PI, el = (asin(max(-1, min(1, y))) * 180) / PI;
    if (el > -76 && S.cover(az, el) > least) out.push([az, el]);
  }
  return out;
}

/** Walks from [az, el] with (way 1) or against (way -1) the combing, staying on the hair. */
export function walk(S, start, way, length, { step = 0.03, stop = 0.55 } = {}) {
  const path = [];
  let [az, el] = start, p = S.point(az, el), before = null;
  for (let gone = 0; gone < length; gone += step) {
    const v = S.combed(az, el), d = dirOf(az, el), along = v[0] * d[0] + v[1] * d[1] + v[2] * d[2];
    const t = [v[0] - d[0] * along, v[1] - d[1] * along, v[2] - d[2] * along], l = hypot(...t);
    if (l < 0.15) break;
    // Where two sides of the comb meet, the walk would turn back on itself.
    if (before && (t[0] * before[0] + t[1] * before[1] + t[2] * before[2]) / l < 0.2) break;
    before = t.map((x) => x / l);
    const q = [0, 1, 2].map((k) => p[k] + (way * step * t[k]) / l);
    [az, el] = angles(q);
    if (el < -77 || S.cover(az, el) < stop) break;
    p = S.point(az, el);
    path.push([az, el]);
  }
  return path;
}

/** A guide through a seed: angle points from root to tip, `back` and `ahead` head units long. */
export function guide(S, start, { back = 0.3, ahead = 0.3, ...opt } = {}) {
  return [...walk(S, start, -1, back, opt).reverse(), start, ...walk(S, start, 1, ahead, opt)];
}

/** t 0..1 along a guide -> a point in head units, `lift(t)` outside the solved surface. */
export function path(S, list, lift) {
  const points = list.map(([az, el]) => S.point(az, el));
  const out = list.map(([az, el]) => dirOf(az, el));
  return (t) => {
    const p = spline(points, t), d = spline(out, t), l = hypot(d[0], d[1], d[2]) || 1, h = lift(t) / l;
    return [p[0] + d[0] * h, p[1] + d[1] * h, p[2] + d[2] * h];
  };
}

export const lengthOf = (S, list) => {
  let sum = 0, last = S.point(...list[0]);
  for (let i = 1; i < list.length; i += 1) { const p = S.point(...list[i]); sum += sqrt((p[0] - last[0]) ** 2 + (p[1] - last[1]) ** 2 + (p[2] - last[2]) ** 2); last = p; }
  return sum;
};
