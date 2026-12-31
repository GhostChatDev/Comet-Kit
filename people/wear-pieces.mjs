// Clothes as their own pieces. A `shell` is some faces of the body net pushed out along the
// skin, with a folded rim. A `band` is a ring laid round a limb: belt, scarf, skirt, cuff.
import { layout } from "./form/body-uv.js";

const { max, min, hypot } = Math;
export const kindOf = (f) => f.chart.replace(/_r$/, "");
export const rowOf = (f) => (f.r ? (f.r[0] + f.r[1] + f.r[2] + f.r[3]) / 4 : null);

/** Which corners touch which, over the whole net. */
export function neighbours(faces, count) {
  const near = Array.from({ length: count }, () => new Set());
  for (const { v } of faces) v.forEach((a, k) => { const b = v[(k + 1) % 4]; near[a].add(b); near[b].add(a); });
  return near.map((s) => [...s]);
}

/** Normals that turn slowly: cloth pushed out along them never crosses itself in a fold. */
export function calmNormals(N, near, rounds = 6) {
  let now = Float64Array.from(N);
  for (let r = 0; r < rounds; r += 1) {
    const next = new Float64Array(now.length);
    for (let i = 0; i < near.length; i += 1) {
      const s = [now[i * 3], now[i * 3 + 1], now[i * 3 + 2]];
      for (const j of near[i]) for (let k = 0; k < 3; k += 1) s[k] += now[j * 3 + k];
      const l = hypot(...s) || 1;
      for (let k = 0; k < 3; k += 1) next[i * 3 + k] = s[k] / l;
    }
    now = next;
  }
  return now;
}

/** Quads to corners with their own place in the picture. */
export function unfold(net, picked, border = 0.006) {
  const L = layout({ positions: net.positions, quads: picked.map((f) => f.v), charts: picked.map((f) => f.named || (f.right ? `${kindOf(f)}_r` : f.chart)) }, net.measure, { border });
  const seen = new Map(), ids = [], uv = [], row = [], tris = [], chart = [];
  const P = net.positions, far = (a, b) => hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
  picked.forEach((f, n) => {
    const id = f.v.map((v, c) => {
      const [x, y] = L.faceUv[n][c], key = `${v},${x.toFixed(5)},${y.toFixed(5)}`;
      if (!seen.has(key)) { seen.set(key, ids.length); ids.push(v); uv.push(x, y); row.push(f.r ? f.r[c] : 99); }
      return seen.get(key);
    });
    for (const t of far(f.v[0], f.v[2]) <= far(f.v[1], f.v[3]) ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]]) {
      tris.push(...t.map((c) => id[c])); chart.push((f.named || f.chart).replace(/_r$/, ""));
    }
  });
  return { ids, uv, row, tris, chart };
}

/** `pick(kind, row, face)` says which faces, `thick(kind, row, p, n)` how far out the cloth lies (metres). */
export function shell(net, name, mat, pick, thick, { drape = 12, least = 0.005, rim = 0.012, fold = null, halves = false } = {}) {
  const { faces, positions: P, calm: N, near } = net, // The head has no rows: cloth is only for faces that have one.
    picked = faces.filter((f) => (f.r || kindOf(f) === "foot") && pick(kindOf(f), rowOf(f), f));
  const flat = unfold(net, halves ? picked.map((f) => (kindOf(f) === "foot" ? { ...f, named: footHalf(net, f) } : f)) : picked), inside = new Set(flat.ids), out = new Map();
  const rowAt = new Map(), chartAt = new Map();
  for (const f of picked) f.v.forEach((v, c) => { rowAt.set(v, f.r ? f.r[c] : 99); if (!chartAt.has(v) || kindOf(f) !== "body") chartAt.set(v, kindOf(f)); });
  for (const v of inside) out.set(v, thick(chartAt.get(v), rowAt.get(v), [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], [N[v * 3], N[v * 3 + 1], N[v * 3 + 2]]));
  // Borders of the piece: edges that only one of its faces has.
  const edges = new Map();
  for (const f of picked) f.v.forEach((a, k) => { const b = f.v[(k + 1) % 4], id = a < b ? `${a},${b}` : `${b},${a}`; edges.set(id, edges.has(id) ? null : [a, b]); });
  const border = [...edges.values()].filter(Boolean), onRim = new Set(border.flat());
  // Cloth bridges over hollows: even the outer form, but never closer to the skin than `least`.
  const at = (v) => [0, 1, 2].map((k) => P[v * 3 + k] + N[v * 3 + k] * out.get(v));
  for (let r = 0; r < drape; r += 1) {
    const next = new Map();
    for (const v of inside) {
      const list = near[v].filter((j) => inside.has(j));
      if (onRim.has(v) || !list.length) { next.set(v, out.get(v)); continue; }
      const here = at(v), mean = [0, 0, 0];
      for (const j of list) at(j).forEach((x, k) => { mean[k] += x / list.length; });
      const move = [0, 1, 2].reduce((s, k) => s + (mean[k] - here[k]) * N[v * 3 + k], 0);
      next.set(v, min(0.045, max(least, out.get(v) + 0.6 * move)));
    }
    for (const [v, x] of next) out.set(v, x);
  }
  // Folds come last, or the evening above would iron them out.
  if (fold) for (const v of inside) out.set(v, max(least * 0.8, out.get(v) + fold(chartAt.get(v), [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]])));
  const edge = flat.ids.map((v) => { let d = 9; for (const j of onRim) d = min(d, hypot(P[v * 3] - P[j * 3], P[v * 3 + 1] - P[j * 3 + 1], P[v * 3 + 2] - P[j * 3 + 2])); return d; });
  const piece = { name, mat, ids: [...flat.ids], off: flat.ids.map((v) => out.get(v)), uv: [...flat.uv], tris: [...flat.tris], row: flat.row, chart: flat.chart, edge, painted: flat.tris.length };
  // The rim: the edge turned in towards the skin, so cloth has a thickness.
  if (rim) {
    const first = new Map(); flat.ids.forEach((v, i) => { if (!first.has(v)) first.set(v, i); });
    const twin = new Map(), inner = (v) => {
      if (!twin.has(v)) { const i = first.get(v); twin.set(v, piece.ids.length); piece.ids.push(v); piece.off.push(max(-0.004, out.get(v) - rim)); piece.uv.push(flat.uv[i * 2], flat.uv[i * 2 + 1]); piece.row.push(flat.row[i]); piece.edge.push(0); }
      return twin.get(v);
    };
    for (const [a, b] of border) { const A = first.get(a), B = first.get(b), a1 = inner(a), b1 = inner(b); piece.tris.push(B, A, a1, B, a1, b1); for (let k = 0; k < 2; k += 1) piece.chart.push("rim"); }
  }
  return piece;
}

// A foot is laid flat as an inner and an outer half: rolled in one piece it folds over at the heel.
function footHalf(net, f) {
  const mid = f.v.reduce((s, v) => s + Math.abs(net.positions[v * 3]) / 4, 0) > net.measure.joints.ankle[0] + 0.003;
  return `${mid ? "footOut" : "footIn"}${f.right ? "_r" : ""}`;
}

/** Pushes a loose piece out until it lies on the cloth under it, `gap` metres clear. */
export function layOn(net, piece, shells, gap = 0.004, reach = 0.07) {
  const { positions: P, calm: N } = net, under = shells.flatMap((s) => s.ids.map((v, i) => [0, 1, 2].map((k) => P[v * 3 + k] + N[v * 3 + k] * s.off[i]).concat([N[v * 3], N[v * 3 + 1], N[v * 3 + 2]])));
  // Corners at one place move as one, and a push is shared with the neighbours: no torn edge.
  const seen = new Map(), key = Array.from({ length: piece.at.length / 3 }, (_, i) => { const id = [0, 1, 2].map((k) => piece.at[i * 3 + k].toFixed(5)).join(); if (!seen.has(id)) seen.set(id, seen.size); return seen.get(id); });
  const side = Array.from({ length: seen.size }, () => new Set()), first = [];
  key.forEach((k, i) => { if (first[k] === undefined) first[k] = i; });
  for (let t = 0; t < piece.tris.length; t += 3) for (let e = 0; e < 3; e += 1) { const a = key[piece.tris[t + e]], b = key[piece.tris[t + ((e + 1) % 3)]]; side[a].add(b); side[b].add(a); }
  for (let turn = 0; turn < 4; turn += 1) {
    const need = first.map((i) => {
      const p = [0, 1, 2].map((k) => piece.at[i * 3 + k]), near = [];
      for (const u of under) { const d = hypot(p[0] - u[0], p[1] - u[1], p[2] - u[2]); if (d < reach) near.push([d, u]); }
      near.sort((a, b) => a[0] - b[0]);
      let push = 0, way = [0, 0, 0];
      for (const [, u] of near.slice(0, 4)) { const d = gap - [0, 1, 2].reduce((s, k) => s + (p[k] - u[k]) * u[3 + k], 0); if (d > push) { push = d; way = u.slice(3); } }
      return way.map((v) => v * push);
    });
    let now = need;
    for (let r = 0; r < 6; r += 1) now = now.map((v, i) => {
      const mean = [0, 0, 0];
      for (const j of side[i]) for (let k = 0; k < 3; k += 1) mean[k] += now[j][k] / side[i].size;
      const own = need[i], l = hypot(...own), along = l ? (mean[0] * own[0] + mean[1] * own[1] + mean[2] * own[2]) / l : 0;
      return l && along < l ? mean.map((m, k) => m + (own[k] / l) * (l - along)) : mean;
    });
    key.forEach((k, i) => { for (let a = 0; a < 3; a += 1) piece.at[i * 3 + a] += now[k][a]; });
  }
  return piece;
}

/** Closest corners of the net and their weights: how a loose piece follows the body. */
export function bindTo(net, points, allow = () => true, many = 6) {
  const { positions: P } = net, list = [];
  for (let i = 0; i < P.length / 3; i += 1) if (net.used.has(i) && allow(i)) list.push(i);
  const ids = [], w = [];
  for (let q = 0; q < points.length; q += 3) {
    const best = list.map((i) => [i, hypot(points[q] - P[i * 3], points[q + 1] - P[i * 3 + 1], points[q + 2] - P[i * 3 + 2])]).sort((a, b) => a[1] - b[1]).slice(0, many);
    const last = best[many - 1][1] * 1.02 + 1e-6, k = best.map(([, d]) => max(0, 1 - d / last) ** 2 + 1e-4), sum = k.reduce((s, v) => s + v, 0);
    ids.push(...best.map((b) => b[0])); w.push(...k.map((v) => v / sum));
  }
  return { ids, w, many };
}

/** Rows of points to a mesh. `strip` is [top, bottom] of the trim picture, `turns` how often it repeats. */
export function sheetOf(net, name, mat, rows, { strip = [0, 0.25], turns = 4, closed = true, allow, vs, flip = false } = {}) {
  const at = [], uv = [], tris = [], C = rows[0].length, W = closed ? C + 1 : C;
  const run = [0]; // how far down each row lies, so the picture is not squeezed
  for (let j = 1; j < rows.length; j += 1) run.push(run[j - 1] + hypot(...[0, 1, 2].map((k) => rows[j][0][k] - rows[j - 1][0][k])));
  rows.forEach((r, j) => { for (let i = 0; i < W; i += 1) { at.push(...r[i % C]); uv.push((i / C) * turns, strip[0] + (strip[1] - strip[0]) * (0.02 + 0.96 * (vs ? vs[j] : run[j] / (run[run.length - 1] || 1)))); } });
  for (let j = 0; j + 1 < rows.length; j += 1) for (let i = 0; i + 1 < W; i += 1) {
    const a = j * W + i, b = a + 1, c = a + W + 1, d = a + W;
    tris.push(...(flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d]));
  }
  return { name, mat, at, uv, tris, bind: bindTo(net, at, allow) };
}

/** A ring round a loft: profile [[t, out], ...] from top to bottom, `wave(angle, share)` adds folds. */
export function band(net, name, mat, loftOf, profile, { around = 28, wave = () => 0, side = 1, closed = true, from = 0, to = 360, ...more } = {}) {
  const n = closed ? around : around + 1;
  const rows = profile.map(([t, out, dy = 0], j) => Array.from({ length: n }, (_, i) => {
    const a = ((from + ((to - from) * i) / around) * Math.PI) / 180, share = j / (profile.length - 1);
    const s = typeof t === "function" ? t(a) : t, q = loftOf.surface(s, a, out + wave(a, share));
    return [q.p[0] * side, q.p[1] + (typeof dy === "function" ? dy(a) : dy), q.p[2]];
  }));
  const piece = sheetOf(net, name, mat, rows, { closed, ...more });
  // Seen from outside: turned round when the faces look in.
  const { at, tris } = piece, mid = loftOf.surface(typeof profile[0][0] === "function" ? 0.5 : profile[0][0], 0).o;
  let sum = 0;
  for (let i = 0; i < tris.length; i += 3) {
    const [a, b, c] = [tris[i], tris[i + 1], tris[i + 2]].map((v) => at.slice(v * 3, v * 3 + 3)), e = b.map((v, k) => v - a[k]), f = c.map((v, k) => v - a[k]);
    const nn = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    sum += nn[0] * (a[0] - mid[0] * side) + nn[2] * (a[2] - mid[2]);
  }
  if (sum < 0) for (let i = 0; i < tris.length; i += 3) [tris[i + 1], tris[i + 2]] = [tris[i + 2], tris[i + 1]];
  return piece;
}

/** A small rounded box, for pouches and buckles: centre, half sizes, the way it faces. */
export function block(net, name, mat, c, [a, b, d], face, { strip = [0, 0.25], allow } = {}) {
  const f = face.map((v) => v / hypot(...face)), s = [f[2], 0, -f[0]], l = hypot(...s) || 1, x = s.map((v) => v / l), y = [0, 1, 0];
  const put = (u, v, w) => [0, 1, 2].map((k) => c[k] + x[k] * u + y[k] * v + f[k] * w);
  const ring = (g, w) => [[-1, -0.7], [-0.75, -1], [0.75, -1], [1, -0.7], [1, 0.7], [0.75, 1], [-0.75, 1], [-1, 0.7]].map(([u, v]) => put(u * a * g, v * b * g, w));
  const rows = [ring(1, -d), ring(1.0, d * 0.55), ring(0.86, d), ring(0.001, d * 1.04)];
  return sheetOf(net, name, mat, rows, { strip, turns: 1, allow });
}
