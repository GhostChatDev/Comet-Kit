// The neck of the jacket: a close yoke over the shoulders, a standing band, two folded
// flaps and the placket. All of it is laid on the body's own formula.
import { add, sub, unit, lerp, smin } from "./body-loft.js";
import { slope } from "./body-field.js";

const { sin, cos, PI, min, max, abs, exp, hypot } = Math;
const RAD = PI / 180;

// Torso, arms and neck without the head: a heavy chin must not catch the collar's rays.
function bodyOnly(field, m) {
  const P = field.parts;
  return (X, y, z) => {
    const x = abs(X);
    return smin(smin(P.torso.distance(x, y, z), P.arm.distance(x, y, z), 0.022 * m.s), P.neck.distance(x, y, z), 0.02 * m.s);
  };
}

/** Where the neck and shoulders are: rays from a point inside the chest. */
export function shoulders(field, m) {
  const f = bodyOnly(field, m), s = m.s, z0 = -0.012 * s, origin = [0, m.y.shoulder - 0.075 * s, z0];
  const march = (o, d, far = 0.5) => {
    let t = 0.01;
    while (t < far && f(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t) < 0) t += 0.012;
    let lo = t - 0.012, hi = t;
    for (let i = 0; i < 9; i += 1) { const mid = (lo + hi) / 2; if (f(o[0] + d[0] * mid, o[1] + d[1] * mid, o[2] + d[2] * mid) < 0) lo = mid; else hi = mid; }
    return add(o, d, hi);
  };
  // th: round the neck (0 front, degrees). el: up from the chest point.
  const hit = (th, el) => march(origin, [sin(th * RAD) * cos(el * RAD), sin(el * RAD), cos(th * RAD) * cos(el * RAD)]);
  const solve = (th, too) => {
    let lo = -30, hi = 88;
    for (let i = 0; i < 16; i += 1) { const mid = (lo + hi) / 2; if (too(hit(th, mid))) hi = mid; else lo = mid; }
    return (lo + hi) / 2;
  };
  const neckY = (th) => m.y.neck - 0.006 * s + 0.026 * s * (1 - cos(th * RAD)) / 2;
  const neck = (th, y) => march([0, y, z0], [sin(th * RAD), 0, cos(th * RAD)], 0.2);
  const lift = (p, d) => add(p, slope(f, p[0], p[1], p[2], 0.002), d);
  return { hit, solve, neckY, neck, lift, z0, s, f };
}

// How far past the neck the flap's edge lies, round the neck.
const REACH = [[4, 0.048], [14, 0.052], [30, 0.064], [46, 0.09], [54, 0.085], [70, 0.055], [92, 0.048], [130, 0.048], [180, 0.052]];
const reach = (th) => {
  const a = abs(((th + 180) % 360 + 360) % 360 - 180);
  let i = 1;
  while (i < REACH.length - 1 && REACH[i][0] < a) i += 1;
  const [p, q] = [REACH[i - 1], REACH[i]];
  return p[1] + (q[1] - p[1]) * min(1, max(0, (a - p[0]) / (q[0] - p[0])));
};

export function collar(field, m, out, { detail = 1 }) {
  const N = shoulders(field, m), { s } = N, fine = detail > 0.6;
  const around = fine ? 72 : 24, down = fine ? 16 : 4;
  const stand = (th) => (0.016 + 0.018 * (1 - cos(th * RAD)) / 2) * s;
  const landing = (th) => {
    const base = N.neck(th, N.neckY(th)), far = reach(th) * s;
    // The edge lies this far from the root of the neck, straight across.
    const el = N.solve(th, (p) => hypot(p[0] - base[0], p[1] - base[1], p[2] - base[2]) < far);
    return { el, p: N.hit(th, el) };
  };
  // The yoke: from the neckline to well under the collar, lying closer the lower it goes.
  const lines = Array.from({ length: around }, (_, i) => {
    const th = (i / around) * 360, top = N.solve(th, (p) => p[1] > N.neckY(th)), // Short over the arms, which move and would cut through it; long down the chest and back.
    low = -24 + (m.man ? 10 : 30) * sin(th * RAD) ** 2, edge = landing(th).el;
    return { th, top, low, edge: (top - edge) / (top - low) };
  });
  const rows = Array.from({ length: down + 1 }, (_, j) => lines.map((l) => {
    const t = j / down;
    // A man's jacket stands thicker over the shoulders.
    const bulk = 0.007 * m.man * sin(l.th * RAD) ** 2 * sin(PI * min(1, t * 0.9));
    return N.lift(N.hit(l.th, l.top + (l.low - l.top) * t), (0.0055 - 0.0022 * max(0, (t - 0.75) / 0.25) + bulk) * s);
  }));
  const chest = [0, m.y.shoulder - 0.1 * s, N.z0];
  out.yoke.grid(rows, (i, j) => [i / around, j / down], (p) => sub(p, chest), true);

  // The band that stands round the neck, open a little at the throat.
  const span = (i, n, gap) => gap + ((360 - 2 * gap) * i) / n;
  const band = [[-0.004, 0.0035, 0], [0.5, 0.0048, 0.4], [1, 0.0068, 1], [1.08, 0.005, 1], [0.9, 0.003, 0.8]].map(([t, gap, open]) => Array.from({ length: around + 1 }, (_, i) => {
    const th = span(i, around, 0), y = N.neckY(th) + stand(th) * t, p = N.neck(th, y), d = unit([p[0], 0, p[2] - N.z0]);
    // It stands well off the neck at the sides and behind.
    return add(p, d, (gap + 0.009 * open * (1 - cos(th * RAD)) / 2) * s);
  }));
  out.turn.grid(band, (i, j) => [i / around, 0.98 - 0.2 * (j / 4)], (p, j) => (j < 3 ? [p[0], 0.2, p[2] - N.z0] : [-p[0], 0.6, N.z0 - p[2]]));

  // The flaps: over the fold, down onto the shoulders, round the edge and back underneath.
  const cols = fine ? 72 : 24;
  const flap = Array.from({ length: cols + 1 }, (_, i) => {
    const th = span(i, cols, 4), y = N.neckY(th) + stand(th), at = N.neck(th, y), d = unit([at[0], 0, at[2] - N.z0]);
    const root = add(at, d, (0.0065 + 0.009 * (1 - cos(th * RAD)) / 2) * s);
    // The edge opens further than the fold does: a V of jacket shows between the two flaps.
    const out1 = span(i, cols, 17), end = landing(out1);
    const top = N.solve(th, (p) => p[1] > N.neckY(th));
    const on = (k, h) => { const a = th + (out1 - th) * k; return N.lift(N.hit(a, top + (end.el - top) * k), h * s); };
    const thick = 0.0155;
    const crest = add(lerp(root, on(0.2, thick), 0.35), [d[0], 0.9, d[2]], 0.0065 * s);
    const list = fine ? [root, crest, on(0.45, thick + 0.001), on(0.72, thick), on(0.92, thick), on(1, thick - 0.001), on(1.015, 0.0125), on(1, 0.0105), on(0.8, 0.0095), on(0.3, 0.008)]
      : [root, crest, on(0.6, thick), on(1, thick), on(1, 0.0105), on(0.5, 0.0085)];
    return list;
  });
  const profile = flap[0].map((_, j) => flap.map((c) => c[j]));
  const last = profile.length - 1, vAt = fine ? [0, 0.12, 0.27, 0.43, 0.55, 0.6, 0.63, 0.66, 0.7, 0.74] : [0, 0.12, 0.35, 0.6, 0.66, 0.74];
  out.turn.grid(profile, (i, j) => [i / cols, vAt[j]], (p, j) => (j >= last - 2 ? [0, -1, 0] : j === last - 3 ? [p[0], 0, p[2] - N.z0] : [p[0] * 0.4, 1, (p[2] - N.z0) * 0.6]));
  return { N, lines };
}

/** The placket down the front: one side lapped over the other, on the yoke. */
export function placket(field, m, out, { detail = 1 }) {
  const N = shoulders(field, m), { s } = N, f = N.f, along = detail > 0.6 ? 22 : 3;
  const front = (x, y) => { let z = 0.35; while (z > 0 && f(x, y, z) > 0) z -= 0.004; let lo = z, hi = z + 0.004; for (let i = 0; i < 9; i += 1) { const mid = (lo + hi) / 2; if (f(x, y, mid) > 0) hi = mid; else lo = mid; } return [x, y, hi]; };
  const top = N.neckY(0) - 0.006 * s, low = m.y.shoulder - 0.14 * s;
  const profile = [[-0.017, 0.004], [-0.0145, 0.0072], [-0.004, 0.0082], [0.009, 0.0088], [0.0122, 0.0075], [0.0132, 0.0035]];
  const rows = Array.from({ length: along + 1 }, (_, j) => {
    const y = top + (low - top) * (j / along);
    return profile.map(([x, h]) => N.lift(front(x * s, y), h * s));
  });
  out.lap.grid(rows, (i, j) => [1 - j / along, i / 5], () => [0, 0, 1]);
}
