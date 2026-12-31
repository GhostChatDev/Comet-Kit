// The neck of the jacket: a yoke over the shoulders with a closed neckline, a wide low collar
// whose two flaps lie apart, and the lap down the front. The collar's lines were measured on a
// goal in neck widths, so they fit any neck; all of it lies on the body's own formula.
import { add, sub, unit, lerp, smin, cross, dot } from "./body-loft.js";
import { slope } from "./body-field.js";
import { spline } from "./hair-flow.js";

const { sin, cos, PI, min, max, abs, atan2, asin, hypot, sqrt } = Math;
const RAD = PI / 180;

// Torso, arms and neck without the head: a heavy chin must not catch the collar's rays.
function bodyOnly(field, m) {
  const P = field.parts, { centre: c, H } = field, cap = 0.165 * H, sx = 0.86 * m.w.shoulder, sy = c[1] - 0.944 * H, sz = -0.008;
  return (X, y, z) => {
    const x = abs(X);
    // A round cap on a woman's shoulder: the sleeve's flat top would show as a step.
    const top = m.man ? 1 : hypot(x - sx, y - sy, z - sz) - cap;
    return smin(top, smin(smin(P.torso.distance(x, y, z), P.arm.distance(x, y, z), 0.022 * m.s), P.neck.distance(x, y, z), 0.02 * m.s), 0.014 * m.s);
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
  // The neckline: low at the throat, higher behind, hidden there by the collar.
  const { centre: c, H } = field, neckY = (th) => c[1] + H * (-0.697 + 0.09 * ((1 - cos(th * RAD)) / 2) ** 1.4);
  const neck = (th, y) => march([0, y, z0], [sin(th * RAD), 0, cos(th * RAD)], 0.2);
  const lift = (p, d) => add(p, slope(f, p[0], p[1], p[2], 0.002), d);
  const angles = (p) => { const x = p[0], y = p[1] - origin[1], z = p[2] - z0; return [atan2(x, z) / RAD, asin(y / (hypot(x, y, z) || 1)) / RAD]; };
  return { hit, solve, neckY, neck, lift, angles, origin, z0, s, f };
}

/** The collar's two lines, from the right front corner round the back to the left one. */
export function collarLines(field, m, N) {
  const { centre: c, H } = field, n = m.w.neck / H, man = m.man, w = (p) => [c[0] + p[0] * H, c[1] + p[1] * H, c[2] + p[2] * H];
  const round = (half) => [...half, ...half.slice(0, -1).reverse().map(([x, y, z]) => [-x, y, z])].map(w);
  // The crest of the fold, wide off the neck; the edge that lies on the shoulders.
  const crest = round([[0.54 * n, -0.643 - 0.012 * man, (0.64 + 0.26 * man) * n], [1.12 * n, -0.585, 0.045 + 0.2 * n * man], [1.29 * n, -0.507 + 0.012 * man, -0.1], [0.78 * n, -0.488, -0.1 - 0.92 * n], [0, -0.482, -0.11 - 1.13 * n]]);
  const edge = round([[0.8 * n, -0.76 - 0.026 * man, (0.97 + 0.4 * man) * n], [1.66 * n, -0.742 - 0.012 * man, 0.1 + 0.16 * n * man], [2.05 * n, -0.716 + 0.006 * man, -0.1], [1.26 * n, -0.69, -0.15 - 1.33 * n], [0, -0.682, -0.16 - 1.62 * n]]);
  // The cloth rests: never in the jacket, never far off it.
  const rest = (p, least, most) => {
    let q = p;
    for (let i = 0; i < 4; i += 1) { const d = N.f(...q); if (d >= least && d <= most) break; q = add(q, slope(N.f, q[0], q[1], q[2], 0.003), (d < least ? least : most) - d); }
    return q;
  };
  // The edge touches down where the shoulder comes nearest to its line.
  const down = (p) => {
    const [th] = N.angles(p);
    let best = null;
    for (let el = -24; el < 70; el += 1) { const q = N.hit(th, el), d = hypot(q[0] - p[0], (1 + 1.5 * max(0, 1 - abs(th) / 70)) * (q[1] - p[1]), q[2] - p[2]); if (!best || d < best.d) best = { d, q }; }
    // The flap keeps its own swing and floats a little off the shoulder, a man's most of all; behind it lies on the back.
    return rest(lerp(N.lift(best.q, 0.0078 * N.s), p, (0.5 + 0.45 * man) * min(1, max(0, (130 - abs(th)) / 50))), 0.0078 * N.s, 1);
  };
  let lying = Array.from({ length: 33 }, (_, i) => down(spline(edge, i / 32)));
  for (let turn = 0; turn < 3; turn += 1) lying = lying.map((p, i) => (i && i < 32 ? [0, 1, 2].map((k) => (lying[i - 1][k] + 2 * p[k] + lying[i + 1][k]) / 4) : p));
  return { crest: (t) => spline(crest, t), edge: (t) => spline(lying, t), rest };
}

export function collar(field, m, out, { detail = 1 }) {
  const N = shoulders(field, m), { s } = N, fine = detail > 0.6, L = collarLines(field, m, N);
  // The middle of the cloth: up from the neckline inside, over the crest, down to the edge.
  const base = (t) => { const p = L.crest(t), [th] = N.angles(p), q = N.neck(th, N.neckY(th)), d = unit([q[0], 0, q[2] - N.z0]); return add(add(q, d, 0.0075 * s), [0, 1, 0], 0.004 * s); };
  const line = (t) => {
    const b = base(t), c = L.crest(t), e = L.edge(t), away = unit([c[0], 0, c[2] - N.z0]), over = sub(e, c), k = hypot(...over);
    const roll = add(add(c, away, 0.045 * k), over, 0.09), mid = add(add(c, over, 0.5), [away[0], 0.55, away[2]], (-0.085 - 0.03 * m.man) * k);
    return [b, add(add(b, sub(c, b), 0.6), away, 0.003 * s), c, roll, mid, e];
  };
  const cols = fine ? 60 : 22, up = fine ? [0, 0.2, 0.34, 0.4, 0.46, 0.54, 0.64, 0.75, 0.86, 0.95, 0.982, 1] : [0, 0.34, 0.46, 0.65, 0.92, 1];
  // Close steps at both ends, where the slab is rounded off.
  const at = Array.from({ length: cols + 1 }, (_, i) => { const x = i / cols; return x + (0.012 * sin(2 * PI * x)) * -1; });
  if (fine) { at.splice(1, 0, at[1] * 0.12, at[1] * 0.4); at.splice(at.length - 1, 0, 1 - at[1] * 3.3, 1 - at[1]); }
  const middle = at.map((t) => { const l = line(t); return up.map((v) => spline(l, v)); });
  const C = at.length, R = up.length, half = 0.0042 * s;
  // Laid on the jacket by turns: pushed clear of it, then eased, so no fold is left standing.
  for (let turn = 0; turn < 5; turn += 1) {
    const was = middle.map((row) => row.map((p) => p));
    for (let i = 0; i < C; i += 1) for (let j = 1; j < R - 1; j += 1) {
      const a = was[max(0, i - 1)][j], b = was[min(C - 1, i + 1)][j], c = was[i][j - 1], d = was[i][j + 1], mean = [0, 1, 2].map((k) => (a[k] + b[k] + c[k] + d[k]) / 4);
      middle[i][j] = L.rest(turn < 4 && i > 1 && i < C - 2 ? add(was[i][j], sub(mean, was[i][j]), 0.4) : was[i][j], (up[j] < 0.42 ? 0.0082 : up[j] < 0.66 ? (0.0178 + 0.004 * m.man) * (0.55 + 0.45 * min(1, min(at[i], 1 - at[i]) / 0.1)) : up[j] < 0.8 ? 0.013 + 0.001 * m.man : 0.0078 + 0.002 * m.man) * s, 1);
    }
  }
  const normal = (i, j) => {
    const a = middle[max(0, i - 1)][j], b = middle[min(C - 1, i + 1)][j], c = middle[i][max(0, j - 1)], d = middle[i][min(R - 1, j + 1)];
    return unit(cross(sub(d, c), sub(b, a)));
  };
  // How far inside the rim a point lies, 0 to 1, and the way out over the nearest rim.
  const rim = (i, j) => {
    const p = middle[i][j], r = half * 1.15, tries = [sub(middle[0][j], p), sub(middle[C - 1][j], p), sub(middle[i][R - 1], p)];
    const back = [sub(middle[0][j], middle[1][j]), sub(middle[C - 1][j], middle[C - 2][j]), sub(middle[i][R - 1], middle[i][R - 2])];
    const long = tries.map((v) => hypot(...v)), k = long.indexOf(min(...long)), d = min(1, long[k] / r);
    return { d, out: unit(back[k]) };
  };
  const reach = (i, j) => sqrt(max(0, 1 - (1 - rim(i, j).d) ** 2));
  const side = (sign, j) => at.map((_, i) => add(middle[i][j], normal(i, j), sign * half * reach(i, j)));
  const facing = dot(normal(C >> 1, R - 3), [0, 0.3, -1]) > 0 ? 1 : -1;
  const rows = [...up.map((_, j) => side(facing, j)), ...up.slice(0, -1).map((_, j) => R - 2 - j).filter((j) => fine || j !== 1).map((j) => side(-facing, j))];
  const lens = [0];
  for (let j = 1; j < rows.length; j += 1) { const q = C >> 1; lens.push(lens[j - 1] + hypot(...sub(rows[j][q], rows[j - 1][q]))); }
  const total = lens[lens.length - 1];
  out.turn.grid(rows, (i, j) => [at[i], lens[j] / total], (p, j, i) => {
    const jj = j < R ? j : [...up.keys()].reverse().slice(1).filter((q) => fine || q !== 1)[j - R], { d, out: o } = rim(i, jj);
    return add(normal(i, jj).map((v) => v * (j < R ? facing : -facing) * (d + 0.02)), o, 1 - d);
  });

  // The yoke: from the neckline over the shoulders, where it dives under the sleeve's cloth.
  const around = fine ? 60 : 24, down = fine ? 9 : 4, ends = Array.from({ length: 73 }, (_, i) => N.angles(L.edge(i / 72)));
  const edgeEl = (th) => { let best = null; for (const [a, e] of ends) { const d = abs(((a - th + 540) % 360) - 180); if (!best || d < best[0]) best = [d, e]; } return best[1]; };
  const lines = Array.from({ length: around }, (_, i) => {
    const th = (i / around) * 360, top = N.solve(th, (p) => p[1] > N.neckY(th)), low = -26 + 8 * sin(th * RAD) ** 2;
    return { th, top, low, edge: (top - edgeEl(th)) / (top - low) };
  });
  // A turned hem at the neckline, then flat cloth; the last row sinks away.
  const drop = fine ? [[0, 0.0006], [0, 0.0034], [0.012, 0.0056], [0.03, 0.006]] : [[0, 0.003]];
  const steps = [...drop, ...Array.from({ length: down }, (_, j) => { const t = 0.03 + 0.97 * ((j + 1) / down); return [t, t > 0.97 ? -0.002 : 0.0032 + 0.0015 * m.man * (t < 0.4 ? 1 : 0.4) + 0.0026 * max(0, 1 - t / 0.3) ** 1.5]; })];
  const yoke = steps.map(([t, h]) => lines.map((l) => N.lift(N.hit(l.th, l.top + (l.low - l.top) * t), h * s)));
  out.yoke.grid(yoke, (i, j) => [i / around, max(steps[j][0], 0.004 * j)], (p) => sub(p, [0, m.y.shoulder - 0.1 * s, N.z0]), true);
  const [tip] = N.angles(L.edge(0));
  return { N, lines, tip: tip / 360, stitch: lens[R - 1] / total };
}

/** The lap down the front: one side of the jacket laid over the other, a raised rounded edge. */
export function placket(field, m, out, { detail = 1 }) {
  const N = shoulders(field, m), { s, f } = N, along = detail > 0.6 ? 22 : 3;
  const front = (x, y) => { let z = 0.35; while (z > 0 && f(x, y, z) > 0) z -= 0.004; let lo = z, hi = z + 0.004; for (let i = 0; i < 9; i += 1) { const mid = (lo + hi) / 2; if (f(x, y, mid) > 0) hi = mid; else lo = mid; } return [x, y, hi]; };
  const top = N.neckY(0) - 0.0015 * s, low = m.y.shoulder - 0.14 * s;
  const profile = [[-0.0052, 0.0035], [-0.0048, 0.0074], [-0.003, 0.0091], [0.001, 0.0094], [0.012, 0.0078], [0.026, 0.0035]];
  const rows = Array.from({ length: along + 1 }, (_, j) => {
    const y = top + (low - top) * (j / along);
    return profile.map(([x, h]) => N.lift(front(x * s, y), h * s * (j === 0 ? 0.75 : 1)));
  });
  out.lap.grid(rows, (i, j) => [1 - j / along, i / 5], () => [0, 0, 1]);
}
