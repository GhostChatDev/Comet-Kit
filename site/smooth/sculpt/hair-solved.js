// Long hair from the solved tables: a close cap under it, cards along guides in several
// layers with tips that end apart, and a few loose strands round the outline.
import { random, dirOf, ORIGIN } from "./hair-flow.js";
import { ribbon } from "./hair-cards.js";
import { swatch } from "./hair-base.js";
import { seeds, guide, path, lengthOf } from "./hair-guides.js";

const { min, max, round, PI, sin } = Math;

// Per style: guides over the whole ball, how far each runs, card width, how much they stand apart.
export const CUT = {
  tail: { count: 1400, back: 0.34, ahead: 0.34, width: 0.055, apart: 0.006, loose: 40 },
  bun: { count: 1400, back: 0.36, ahead: 0.36, width: 0.058, apart: 0.004, loose: 24 },
  bob: { count: 1300, back: 0.42, ahead: 0.42, width: 0.056, apart: 0.006, loose: 40 },
  swept: { count: 1900, back: 0.2, ahead: 0.2, width: 0.042, apart: 0.01, loose: 90 },
};

/** The close layer under the cards, strip by strip over the covered angles. */
export function cap(F, mesh, S, { daz = 4, del = 3, sink = 0.022, least = 0.78 } = {}) {
  for (let el = -75; el < 90; el += del) {
    let run = [];
    const flush = () => {
      if (run.length > 1) {
        const rows = [el + del, el].map((e) => run.map((az) => F.world(S.point(az, min(90, e), -sink))));
        mesh.grid(rows, (i, j) => [(90 - min(90, el + del * (1 - j))) / 170, (run[i] + 180) / 360], (p) => mesh.outOfHead(p));
      }
      run = [];
    };
    for (let az = -180; az <= 180; az += daz) {
      if (S.cover(az, el) > least && S.cover(az, min(90, el + del)) > least) run.push(az);
      else flush();
    }
    flush();
  }
}

/** Cards along guides grown from seeds spread over the hair. */
export function comb(F, out, S, style, { detail = 1, seed = 5 } = {}) {
  const cut = CUT[style], fine = detail > 0.6, r = random(seed + 1);
  const list = seeds(S, round(cut.count * (fine ? 1 : 0.28)), { seed, least: 0.76 });
  const wide = cut.width * (fine ? 1 : 1.7);
  for (const start of list) {
    const g = guide(S, start, { back: cut.back * (0.6 + 0.6 * r()), ahead: cut.ahead * (0.6 + 0.6 * r()), stop: 0.72 });
    if (g.length < 3) continue;
    const long = lengthOf(S, g), high = (r() - 0.75) * cut.apart * 1.6, lane = (r() * 4) | 0;
    const at = path(S, g, (t) => high * (0.3 + 0.7 * sin(PI * min(1, t * 0.9 + 0.05))) - 0.004 * t);
    const segs = fine ? max(4, min(14, round(long / 0.045))) : max(2, min(6, round(long / 0.1)));
    ribbon(F, out.locks, at, { width: wide * (0.7 + 0.6 * r()), segs, cols: fine ? 3 : 1, arch: 0.1, window: [lane / 4, (lane + 1) / 4], root: 0.35, tip: 0.12 });
  }
  if (!fine) return;
  // Loose fine strands that stand off the outline.
  const stray = seeds(S, cut.loose * 3, { seed: seed + 9, least: 0.8 }).slice(0, cut.loose);
  for (const start of stray) {
    const g = guide(S, start, { back: cut.back * 0.6, ahead: cut.ahead * (0.5 + 0.8 * r()) });
    if (g.length < 3) continue;
    const up = 0.006 + 0.016 * r(), lane = (r() * 4) | 0;
    ribbon(F, out.locks, path(S, g, (t) => up * sin(PI * min(1, t * 0.75))), { width: 0.008 + 0.006 * r(), segs: 8, cols: 1, arch: 0, window: [lane / 4, (lane + 1) / 4], root: 0.6, tip: 0.2 });
  }
}

/**
 * The big locks read from the picture: a broad card with thinner ones on it, its root on the
 * parting and a sharp tip. locks: [[width, [[az, el], ...]], ...]
 */
export function locks(F, out, S, list, { detail = 1 } = {}) {
  const fine = detail > 0.6;
  list.forEach(([width, angles], i) => {
    // Each lock lies a little over the one before it, clear of the combed cards.
    const at = path(S, angles, (t) => 0.002 + 0.0012 * (i % 4) + 0.01 * sin(PI * min(1, t * 0.85)));
    const segs = fine ? max(10, min(30, angles.length * 3)) : 8;
    swatch(F, out.locks, at, { width, segs, cols: fine ? 6 : 3, arch: 0.22, layers: fine ? 4 : 1, seed: 31 + i });
  });
}

/** The tail: a swelling tube along its solved curve, wrapped in cards. */
export function tail(F, out, T, { detail = 1 }) {
  const fine = detail > 0.6, pts = T.c, n = pts.length - 1;
  const spline = (t) => {
    const x = min(n - 1e-4, max(0, t * n)), i = Math.floor(x), k = x - i;
    const at = (j) => (j < 0 ? pts[0].map((v, a) => 2 * v - pts[1][a]) : j > n ? pts[n].map((v, a) => 2 * v - pts[n - 1][a]) : pts[j]);
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    return [0, 1, 2].map((a) => 0.5 * (2 * p1[a] + (p2[a] - p0[a]) * k + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * k * k + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * k * k * k));
  };
  const among = (list, t) => { const x = min(4.9999, t * 5), i = Math.floor(x); return list[i] + (list[i + 1] - list[i]) * (x - i); };
  const around = (t, a, grow) => {
    const m = spline(t), q = spline(min(1, t + 0.02)), o = spline(max(0, t - 0.02));
    let d = [q[0] - o[0], q[1] - o[1], q[2] - o[2]];
    const l = Math.hypot(...d) || 1; d = d.map((v) => v / l);
    let s = [1 - d[0] * d[0], -d[1] * d[0], -d[2] * d[0]];
    const ls = Math.hypot(...s) || 1; s = s.map((v) => v / ls);
    const u = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]];
    const w = among(T.w, t) * grow * Math.cos(a), h = among(T.d, t) * grow * sin(a);
    return [0, 1, 2].map((k) => m[k] + s[k] * w + u[k] * h);
  };
  const rows = [], J = fine ? 24 : 10, I = fine ? 20 : 8;
  for (let j = 0; j <= J; j += 1) rows.push(Array.from({ length: I }, (_, i) => F.world(around(j / J, (i / I) * PI * 2, 0.82))));
  out.cap.grid(rows, (i, j) => [j / J, i / I], (p, j) => p.map((v, k) => v - F.world(spline(j / J))[k]), true, 0);
  const r = random(11), count = fine ? 70 : 16;
  for (let c = 0; c < count; c += 1) {
    const a = (c / count) * PI * 2 + r() * 0.3, end = 0.72 + 0.28 * r(), twist = (r() - 0.5) * 0.7, grow = 0.86 + 0.22 * r(), lane = (r() * 4) | 0;
    ribbon(F, out.locks, (s) => around(s * end, a + twist * s, grow + 0.06 * s), { width: (fine ? 0.065 : 0.14) * (0.7 + 0.5 * r()), segs: fine ? 16 : 6, cols: fine ? 3 : 1, arch: 0.15, window: [lane / 4, (lane + 1) / 4], root: 0.5, tip: 0.1, away: (s) => spline(s * end) });
  }
}

/** The bun: a ring of hair wound round its own hole. */
export function bun(F, out, B, { detail = 1 }) {
  const fine = detail > 0.6, n = B.n;
  let s = [n[2], 0, -n[0]];
  const ls = Math.hypot(...s); s = s.map((v) => v / ls);
  const t = [n[1] * s[2] - n[2] * s[1], n[2] * s[0] - n[0] * s[2], n[0] * s[1] - n[1] * s[0]];
  const on = (u, v, grow = 1) => [0, 1, 2].map((k) => B.c[k] + (s[k] * Math.cos(u) + t[k] * sin(u)) * (B.R + B.r * grow * Math.cos(v)) + n[k] * B.r * grow * B.flat * sin(v));
  const middle = (u) => [0, 1, 2].map((k) => B.c[k] + (s[k] * Math.cos(u) + t[k] * sin(u)) * B.R);
  const I = fine ? 56 : 18, J = fine ? 20 : 8;
  const rows = Array.from({ length: J + 1 }, (_, j) => Array.from({ length: I }, (_, i) => F.world(on((i / I) * PI * 2, (j / J) * PI * 2, 0.9))));
  // The strands wind over the ring, so the picture runs round the small circle.
  out.cap.grid(rows, (i, j) => [j / J, (i / I) * 1], (p, j, i) => { const m = F.world(middle((i / I) * PI * 2)); return p.map((v, k) => v - m[k]); }, true, 0);
  const r = random(23), count = fine ? 64 : 18;
  for (let c = 0; c < count; c += 1) {
    const u0 = (c / count) * PI * 2 + r() * 0.05, v0 = (c % 5) * PI * 0.4, turn = 0.5 + 0.1 * r(), grow = 0.96 + 0.06 * r(), lane = (r() * 4) | 0;
    ribbon(F, out.locks, (q) => on(u0 + turn * q * 1.5, v0 + q * PI * 1.3, grow), { width: (fine ? 0.075 : 0.14) * (0.85 + 0.3 * r()), segs: fine ? 14 : 6, cols: fine ? 3 : 1, arch: 0.08, window: [lane / 4, (lane + 1) / 4], root: 0.5, tip: 0.35, away: (q) => middle(u0 + turn * q * 1.5) });
  }
}
