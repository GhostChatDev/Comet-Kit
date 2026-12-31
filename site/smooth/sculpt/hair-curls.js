// Curly hair: a soft full mass, and over it corkscrews that spring out of the head and fall.
// `long` is the length of a curl, `full` how far the mass stands off the head, in head units.
import { DRAWN } from "./hair-drawn.js";
import { random, spline, ORIGIN } from "./hair-flow.js";
import { angles } from "./hair-shell.js";
import { patch, ring, around, outward } from "./hair-lock.js";
import { ground, press } from "./hair-sculpt.js";

const { min, max, abs, sin, cos, PI, hypot, asin, sign } = Math;
// Where the hair begins, [az, el]: over the brow, down before the ear, round it to the nape.
const HALF = [[0, 37], [22, 36], [42, 31], [56, 20], [68, 6], [82, 2], [100, -2], [125, -14], [150, -27], [180, -31]];
export const HEM = [...HALF.slice(1).reverse().map(([az, el]) => [-az, el]), ...HALF];
const KINDS = { curls: { long: 0.27, full: 0.065, from: 0.8, wide: 0.022, turn: 0.019, turns: 2.6, count: 200, segs: 13, coil: 3.4 }, afro: { long: 0.11, full: 0.12, from: 0.78, wide: 0.027, turn: 0.024, turns: 1.25, count: 330, segs: 8, coil: 1.8 },
  // For a cartoon look with a drawn line round everything: few thick curls, or the line swallows them.
  "curls bold": { long: 0.25, full: 0.09, from: 0.82, wide: 0.05, turn: 0.026, turns: 1.5, count: 74, segs: 9 }, "afro bold": { long: 0.1, full: 0.13, from: 0.86, wide: 0.066, turn: 0.022, turns: 0.8, count: 96, segs: 5 } };

const hemAt = (az) => { const a = abs(az); let i = 0; while (i < HALF.length - 2 && HALF[i + 1][0] < a) i += 1; const [p, q] = [HALF[i], HALF[i + 1]]; return p[1] + (q[1] - p[1]) * min(1, max(0, (a - p[0]) / (q[0] - p[0]))); };
const soft = (t) => { const k = min(1, max(0, t)); return k * k * (3 - 2 * k); };

/** Middle line of one curl: up out of the head, over, and down; at the brow it falls to the side. */
function spring(S, kind, az, el, r, who) {
  const { long, full, turn, turns } = kind, mid = (1 - soft(abs(az) / 26)) * (1 - soft((el - 62) / 16)), L = long * (0.75 + 0.5 * r()) * (1 - 0.45 * mid), start = r() * PI * 2, way = r() < 0.5 ? 1 : -1, high = 1 - soft((el - hemAt(az)) / 26), line = [];
  const front = 1 - soft((abs(az) - 40) / 30), n = Math.ceil(turns * 7);
  let p = S.point(az, el, full * (kind.from - 0.35 * high)), d = outward(p);
  // Beside the middle they part to left and right; in the middle itself short ones tumble either way, or the parting lies bare.
  const aside = [(mid > 0.25 ? (r() < 0.5 ? -1 : 1) * (0.5 + 0.7 * r()) : sign(az || r() - 0.5)) * front * (0.75 + 0.5 * soft((el - 45) / 20) * (r() - 0.6)), 0, 0], step = L / n;
  const path = [p];
  for (let i = 0; i < n; i += 1) {
    const t = i / n, o = outward(p), fall = soft(t * 1.5 + 0.1);
    let g = [0, 1, 2].map((k) => o[k] * (1.1 - (who?.startsWith("afro") ? 0.3 : 1.35) * fall) + aside[k] * fall + (k === 1 ? (who?.startsWith("afro") ? -0.35 : -1.05) * fall * (el > 70 ? 0.75 : 1) : 0));
    // Never through the mass: what points into the head slides along it.
    const into = g[0] * o[0] + g[1] * o[1] + g[2] * o[2];
    if (into < 0) g = g.map((v, k) => v - o[k] * into);
    const l = hypot(...g) || 1;
    p = p.map((v, k) => v + (g[k] / l) * step);
    // The head bulges behind: a curl that falls there is lifted over the mass, not buried in it.
    const [a, e] = angles(p), q = p.map((v, k) => v - ORIGIN[k]), far = hypot(...q), least = S.reach(a, e) + full * (kind.from + (1.02 - kind.from) * soft(t * 3) - 0.35 * high * (1 - soft(t * 3)));
    if (e > -60 && far < least) p = q.map((v, k) => ORIGIN[k] + (v / far) * least);
    path.push(p);
  }
  for (let i = 0; i <= n; i += 1) {
    const q = path[i], b = path[min(n, i + 1)], a = path[max(0, i - 1)], t = i / n;
    d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const l = hypot(...d) || 1, o = outward(q);
    d = d.map((v) => v / l);
    let s = [d[1] * o[2] - d[2] * o[1], d[2] * o[0] - d[0] * o[2], d[0] * o[1] - d[1] * o[0]];
    const ls = hypot(...s);
    s = ls > 0.05 ? s.map((v) => v / ls) : [1, 0, 0];
    const u = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]], w = start + way * t * turns * PI * 2, R = turn * min(1, t * 4) * (1 - 0.35 * t);
    line.push([0, 1, 2].map((k) => q[k] + (s[k] * cos(w) + u[k] * sin(w)) * R));
  }
  return line;
}

/** Rails round a curl's middle line: its radius swells once a turn, and that swelling winds along it. */
function ringlet(line, size, coil, count = 8) {
  const at = (list, t) => spline(list.map((v) => (Array.isArray(v) ? v : [v])), t);
  return Array.from({ length: count }, (_, i) => Array.from({ length: 13 }, (_, j) => {
    const t = j / 12, m = at(line, t), q = at(line, min(1, t + 0.03)), o = at(line, max(0, t - 0.03)); let d = [q[0] - o[0], q[1] - o[1], q[2] - o[2]];
    const l = hypot(...d) || 1; d = d.map((v) => v / l);
    let s = [1 - d[0] * d[0], -d[1] * d[0], -d[2] * d[0]]; const ls = hypot(...s) || 1; s = s.map((v) => v / ls);
    const u = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]], a = (i / count) * PI * 2, R = at(size, t)[0] * (1 + 0.24 * Math.cos(a + coil * t * PI * 2 - PI));
    return { p: [0, 1, 2].map((k) => m[k] + (s[k] * cos(a) + u[k] * sin(a)) * R) };
  }));
}

/** The mesh of a curly head. */
export function sculptCurls(F, who, { detail = 1 } = {}) {
  const fine = detail > 0.6, kind = KINDS[who.bold ? `${who.curl} bold` : who.curl] || KINDS.curls, r = random(who.seed || 41), S = ground(F, DRAWN.Kofi), { full } = kind;
  // Fewer curls in the light model must cover the same head: they are thicker, and the mass under them is no dark hole.
  const plump = fine || who.bold ? 1 : 1.42, wide = kind.wide * plump, swing = { ...kind, turn: kind.turn * (plump > 1 ? 1.12 : 1) };
  const mass = { reach: S.reach, thick: () => full };
  const list = [patch(mass, { rails: ring(mass, { root: HEM.map(([az, el]) => [az, el + 9 * (1 - soft((abs(az) - 50) / 30))]), to: [180, 72], end: 0.985, count: 32, least: full, low: 0.008, rise: 0.3, away: 0.25, pace: 1 }).map((l) => l.reverse()), closed: true, ridge: 0.02, clumps: 17, cut: 0, dark: who.bold ? 0.5 : 1.45, soft: 0.25, seed: 11, rootLong: 0.05 }, fine ? { cols: 60, segs: 14 } : { cols: 28, segs: 8 })];
  const count = Math.round(kind.count * (fine ? 1.15 : 0.8));
  for (let i = 0, made = 0; made < count && i < count * 4; i += 1) {
    // Spread evenly over the ball, a little shaken; only where hair grows.
    const y = 1 - (2 * (i + 0.5)) / (count * 1.75), el = (asin(max(-1, min(1, y))) * 180) / PI + (r() - 0.5) * 7, az = ((((i * 137.508 + (r() - 0.5) * 14) % 360) + 360) % 360) - 180;
    if (y < -0.8) break;
    if (el < hemAt(az) + 0.5) continue;
    made += 1;
    // The tip closes: a curl that points at you would else be a hole.
    if (who.bold) {
      const w = wide * (0.8 + 0.45 * r()), tip = [0.7, 1, 1, 0.94, 0.72, 0.03].map((k) => k * w), rails = around(spring(S, swing, az, el, r, who.curl), tip, tip, { count: 6, lobes: 2, relief: 0.1, twist: 1.2 });
      list.push(patch(S, { rails, closed: true, cut: 0, seed: 60 + made, rootLong: 0.05, dark: 0.86 + 0.24 * r() }, { cols: 4, segs: Math.round(kind.segs * 0.65) }));
      continue;
    }
    // A corkscrew: a soft tube along the curl's way, swelling where its wound band comes round. The winding itself is painted and
    // embossed (hair-paint.js), the same for a dozen curls, so it can be fine.
    const w = wide * (0.85 + 0.4 * r()), type = made % 12, coil = (type % 2 ? 1 : -1) * kind.coil, line = spring(S, { ...swing, turn: 0 }, az, el, r, who.curl), size = [0.55, 0.95, 1.05, 1, 0.9, 0.72, 0.5, 0.06].map((k) => k * w);
    list.push(patch(S, { rails: ringlet(line, size, coil), closed: true, cut: 0, share: `curl ${type}`, big: 4.2, coil, seed: 60 + type, rootLong: 0.04, dark: 0.98 + 0.05 * (type % 5) }, fine ? { cols: 8, segs: kind.segs + 3 } : { cols: 5, segs: kind.segs - 4 }));
  }
  return press(F, S, list, who, { detail, look: { contrast: 0.95, root: 0.6, tips: 1.04, streak: 0.3, ...who.paint }, round: 0.35 });
}
