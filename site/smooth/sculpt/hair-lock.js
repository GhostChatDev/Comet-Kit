// Sculpted hair: every lock is a patch spanned by drawn rails from root to tip, a little thicker in
// its middle, its rims tucked in, so it reads as one soft form and not as a paper strip.
// A rail is a list of [az, el, height over the skin], or { p: [x, y, z] } where hair hangs free.
import { spline, dirOf, random, ORIGIN } from "./hair-flow.js";
import { angles } from "./hair-shell.js";
import { wave } from "./hair-picture.js";

const { min, max, sin, cos, PI, hypot, round, abs } = Math;
const mix = (a, b, t) => a + (b - a) * t;

/** Which way is out of the hair at a point: from the middle of the head, level below it. */
export function outward(p) {
  const x = p[0], y = max(0, p[1] - ORIGIN[1]), z = p[2] - ORIGIN[2], l = hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
}

/** S: { reach(az, el), thick(az, el) } of one head. -> point of a control, with its height. */
const resolve = (S, k) => {
  if (k.p) return [...k.p, 0.004];
  const d = dirOf(k[0], k[1]), h = k[2] ?? S.thick(k[0], k[1]), r = S.reach(k[0], k[1]) + h;
  return [ORIGIN[0] + d[0] * r, ORIGIN[1] + d[1] * r, ORIGIN[2] + d[2] * r, h];
};

const clear = (S, p, h) => {
  const [az, el] = angles(p), q = [p[0] - ORIGIN[0], p[1] - ORIGIN[1], p[2] - ORIGIN[2]], r = hypot(...q), need = S.reach(az, el) + max(0.003, h);
  if (r >= need || el < -62) return [p[0], p[1], p[2]];
  return q.map((v, i) => ORIGIN[i] + (v / r) * need);
};

const length = (list) => list.slice(1).reduce((s, p, i) => s + hypot(p[0] - list[i][0], p[1] - list[i][1], p[2] - list[i][2]), 0);

/**
 * One patch as rows of points in head units. `cols` across, `segs` along. puff: how far the middle
 * stands out; tuck: how deep the rims go in; ridge: soft clumps along it; closed: runs round.
 */
export function patch(S, piece, { cols = 8, segs = 16 } = {}) {
  const { rails, puff = 0.012, tuck = 0.012, ridge = 0, closed = false, seed = 3, tail = 0 } = piece;
  const lines = rails.map((r) => r.map((k) => resolve(S, k))), n = rails.length;
  const clump = wave(piece.clumps || 9, seed), clump2 = wave((piece.clumps || 9) * 3 + 1, seed + 1);
  // Close steps at the rims, where the lock bends away.
  const us = closed ? Array.from({ length: cols }, (_, i) => i / cols) : [0, ...Array.from({ length: cols - 1 }, (_, i) => 0.5 - 0.5 * cos((PI * i) / (cols - 2))), 1];
  const rows = [];
  for (let j = 0; j <= segs; j += 1) {
    const t = j / segs, across = lines.map((l) => spline(l, t));
    rows.push(us.map((u, i) => {
      // Round a closed form the list goes on past both its ends.
      const q = closed ? spline([across[n - 1], ...across, across[0], across[1]], (u * n + 1) / (n + 2)) : n > 1 ? spline(across, u) : across[0];
      const rim = !closed && (i === 0 || i === us.length - 1), s = 2 * u - 1, fade = min(1, t * 5) * (tail ? 1 : min(1, (1 - t) * 4 + 0.15));
      const up = (closed ? 0 : puff * (1 - s ** 4) * min(1, 0.35 + t * 3) * min(1, (1 - t) * 3 + 0.2)) - (rim ? tuck : 0) + ridge * ((clump(u) - 0.5) * 1.3 + (clump2(u + 0.02 * t) - 0.5) * 0.7) * fade;
      const d = outward(q);
      return clear(S, [q[0] + d[0] * up, q[1] + d[1] * up, q[2] + d[2] * up], rim ? 0.002 : min(q[3], 0.02) * 0.6);
    }));
  }
  const wide = max(...[0.15, 0.35, 0.6].map((t) => { const r = rows[round(t * segs)]; return length(closed ? [...r, r[0]] : r.slice(1, -1)); }));
  const long = max(...[0.2, 0.5, 0.8].map((u) => length(rows.map((r) => r[round(u * (r.length - 1))]))));
  // In the picture the tucked rims get a narrow band of their own.
  const seen = us.map((u, i) => (closed ? u : i === 0 ? 0 : i === us.length - 1 ? 1 : 0.03 + 0.94 * u));
  return { piece, rows, us: seen, wide, long, closed };
}

/** Combed from a ring of roots to one place: the whole head of hair of a tail or a bun. */
export function ring(S, { root, to, rise = 0.22, count = 28, end = 0.97, sweep = 0, low = 0.006, least = low, full = 1, away = rise, pace = 1.25 }) {
  const at = (az) => {
    let i = 0;
    while (i < root.length - 2 && root[i + 1][0] < az) i += 1;
    const [p, q] = [root[i], root[i + 1]], k = min(1, max(0, (az - p[0]) / (q[0] - p[0])));
    return [az, mix(p[1], q[1], k)];
  };
  return Array.from({ length: count }, (_, i) => {
    const az = root[0][0] + ((root[root.length - 1][0] - root[0][0]) * i) / count, a = dirOf(...at(az)), b = dirOf(to[0], to[1]);
    const angle = Math.acos(max(-1, min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
    return Array.from({ length: 12 }, (_, j) => {
      const t = (j / 11) ** pace * end, k0 = sin(angle * (1 - t)) / sin(angle), k1 = sin(angle * t) / sin(angle);
      const d = [0, 1, 2].map((c) => a[c] * k0 + b[c] * k1), l = hypot(...d);
      const [A, E] = [(Math.atan2(d[0], d[2]) * 180) / PI, (Math.asin(d[1] / l) * 180) / PI];
      const near = Math.sqrt(min(1, (t * angle) / (rise + (away - rise) * min(1, max(0, (Math.abs(az) - 44) / 16)))));
      return [A + sweep * sin(PI * t), E, low + (max(least, S.thick(A, E) * full) - low) * near + (to[2] || 0) * max(0, t - 0.75) * 4];
    });
  });
}

/** A swelling tail or coil: rails round a middle line, `wide` across and `deep` along it. */
export function around(middle, wide, deep, { count = 14, lobes = 5, relief = 0.05, side = [1, 0, 0], twist = 0 } = {}) {
  const read = (list, t) => spline(list.map((v) => [v]), t)[0];
  return Array.from({ length: count }, (_, i) => Array.from({ length: 13 }, (_, j) => {
    const t = j / 12, m = spline(middle, t), q = spline(middle, min(1, t + 0.02)), o = spline(middle, max(0, t - 0.02));
    let d = [q[0] - o[0], q[1] - o[1], q[2] - o[2]];
    const l = hypot(...d) || 1;
    d = d.map((v) => v / l);
    const k = side[0] * d[0] + side[1] * d[1] + side[2] * d[2];
    let s = side.map((v, c) => v - d[c] * k);
    const ls = hypot(...s) || 1;
    s = s.map((v) => v / ls);
    const u = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]];
    const a = (i / count) * PI * 2 + twist * t, swell = 1 - relief + relief * 2 * abs(cos((a * lobes) / 2 + 1.7 * t)), w = read(wide, t) * swell, h = read(deep, t) * swell;
    return { p: [0, 1, 2].map((c) => m[c] + s[c] * cos(a) * w + u[c] * sin(a) * h) };
  }));
}

/** Splits a drawn lock into thinner ones lying on it, each with its own lift, reach and tip. */
export function fray(S, piece, n, seed = 5) {
  const r = random(seed * 97 + (piece.seed || 1) * 13), lines = [...piece.rails, ...(piece.closed ? [piece.rails[0]] : [])].map((l) => l.map((k) => resolve(S, k)));
  return Array.from({ length: n }, (_, k) => {
    const mid = (k + 0.5 + (r() - 0.5) * 0.5) / n, half = (0.36 + 0.22 * r()) / n / (piece.closed ? 1.6 : 1), from = (piece.from ?? 0.04) + 0.16 * r(), to = 0.8 + 0.2 * r(), up = 0.003 + 0.005 * r(), drift = ((r() - 0.5) * 0.5) / n;
    const rails = [-1, 0, 1].map((side) => Array.from({ length: 9 }, (_, j) => {
      const q = j / 8, t = from + (to - from) * q, u = min(1, max(0, mid + drift * q * q + side * half * (1 - 0.75 * q ** 3))), p = spline(lines.map((l) => spline(l, t)), u), d = outward(p), lift = (piece.closed ? 0 : piece.puff ?? 0.012) * (1 - (2 * u - 1) ** 4) - 0.004 + (up + 0.004) * sin(PI * min(1, q * (piece.closed ? 1 : 0.88)));
      return { p: [0, 1, 2].map((c) => p[c] + d[c] * lift) };
    }));
    return { rails, puff: 0.005, tuck: 0.009, dark: piece.dark ?? 1, cut: max(0.12, piece.cut ?? 0.1), seed: 100 + seed * 7 + k * 3, rag: 0.12, rootLong: 0.12, rim: 0.05 };
  });
}
