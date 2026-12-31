// What the long styles share: a hairline, a cap flowing from it to one place, and locks on top.
import { dirOf, surface, random, ORIGIN } from "./hair-flow.js";
import { sheet, ribbon } from "./hair-cards.js";
import { add, sub, unit, lerp } from "./body-loft.js";

const { abs, min, max, asin, atan2, PI } = Math;
export const DEG = 180 / PI;

/** el of a hairline at az, from [az, el] pairs for az 0..180 (right) and its own left if given. */
export function hairline(right, left = right) {
  return (az) => {
    const a = atan2(Math.sin(az / DEG), Math.cos(az / DEG)) * DEG, list = a < 0 ? left : right, x = abs(a);
    let i = 1;
    while (i < list.length - 1 && list[i][0] < x) i += 1;
    const [p, q] = [list[i - 1], list[i]];
    return p[1] + (q[1] - p[1]) * min(1, max(0, (x - p[0]) / (q[0] - p[0])));
  };
}

/** A point k of the way from one scalp angle to another, the short way over the head. */
export function between([a0, e0], [a1, e1], k) {
  const d = unit(lerp(dirOf(a0, e0), dirOf(a1, e1), k));
  return [atan2(d[0], d[2]) * DEG, asin(d[1]) * DEG];
}

/** The cap: from every point of the hairline back to the knot, thick as `lift(az, el, t)` says. */
export function drawn(F, line, knot, lift, { n = 32, twist = 0 } = {}) {
  const guides = [];
  for (let i = 0; i < n; i += 1) {
    const az = (i / n) * 360 - 180 + 180 / n, root = [az, line(az)];
    guides.push([0, 0.12, 0.3, 0.52, 0.76, 1].map((t) => {
      let [a, e] = t === 0 ? root : between(root, knot, t * 0.97);
      // Over the crown the strands may run aslant, away from a parting.
      a += twist * Math.sin(PI * t) * max(0, Math.sin(e / DEG));
      return [a, e, t === 0 ? 0.004 : lift(a, e, t)];
    }));
  }
  return { at: surface(F, guides, { closed: true }), guides };
}

/** A path along a surface, floated `up` head units off it, for locks that lie on the cap. */
export function over(at, u, t0, t1, up, sway = 0) {
  return (k) => {
    const t = t0 + (t1 - t0) * k;
    const p = at((((u + sway * Math.sin(k * PI)) % 1) + 1) % 1, t);
    const d = unit(sub(p, ORIGIN));
    return add(p, d, up * (0.4 + 0.6 * Math.sin(PI * min(1, k * 0.9 + 0.05))));
  };
}

/** Many thin locks over a surface: clumps, shadow lines and a soft edge. */
export function strew(F, out, at, { count, seed = 3, width = [0.03, 0.06], up = [0.004, 0.014], from = [0, 0.3], long = [0.45, 0.8], sway = 0.02, segs = 12, cols = 3, u = (k) => k }) {
  const r = random(seed), pick = ([a, b]) => a + (b - a) * r();
  for (let i = 0; i < count; i += 1) {
    const t0 = pick(from), t1 = min(1, t0 + pick(long));
    const lane = (r() * 4) | 0;
    ribbon(F, out, over(at, u((i + r()) / count), t0, t1, pick(up), (r() - 0.5) * 2 * sway), { width: pick(width), segs, cols: segs < 8 ? 1 : cols, arch: 0.18, window: [lane / 4, (lane + 1) / 4], root: 0.2 });
  }
}

/** A thick lock from control points, with thinner ones lying on it. */
export function swatch(F, out, path, { width = 0.1, segs = 22, cols = 6, arch = 0.2, layers = 3, seed = 9, away } = {}) {
  const r = random(seed);
  ribbon(F, out, path, { width, segs, cols, arch, window: [0, 0.25], away, root: 0.25 });
  for (let i = 0; i < layers; i += 1) {
    const shift = ((i + 0.5) / layers - 0.5) * width * 0.75, t1 = 0.82 + 0.2 * r(), lane = (i + 1) % 4;
    const moved = (k) => {
      const t = min(1, k * t1), p = path(t), q = path(min(1, t + 0.03)), o = path(max(0, t - 0.03));
      const d = unit(sub(p, away ? away(t) : ORIGIN)), s = unit([(q[1] - o[1]) * d[2] - (q[2] - o[2]) * d[1], (q[2] - o[2]) * d[0] - (q[0] - o[0]) * d[2], (q[0] - o[0]) * d[1] - (q[1] - o[1]) * d[0]]);
      return add(add(p, s, shift * (1 - 0.55 * t * t)), d, arch * width * 0.8 + 0.004 + 0.003 * i);
    };
    ribbon(F, out, moved, { width: width * (0.3 + 0.15 * r()), segs, cols: 3, arch, window: [lane / 4, (lane + 1) / 4], away, root: 0.2 });
  }
}

export { sheet, ribbon };
