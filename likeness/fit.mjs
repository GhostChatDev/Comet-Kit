// Cloth that fits any body: every point of a piece looks outwards along a ray, measures how far all that is worn below it
// reaches there and round about, and lies over it. So nothing comes through, whatever body is inside.
import { sub, unit, add } from "../site/facet/kit.js";

const { max, hypot } = Math;
/** What lies below the next piece: triangles by region ("trunk", "legs", "arms", "head"). */
export class Under {
  constructor() { this.sets = {}; }
  add(region, pieces) {
    const to = (this.sets[region] ||= []);
    for (const { points, faces } of pieces) for (const { v } of faces) for (let i = 1; i + 1 < v.length; i += 1) to.push([points[v[0]], sub(points[v[i]], points[v[0]]), sub(points[v[i + 1]], points[v[0]])]);
    return this;
  }
  /** The farthest place along a ray that anything reaches, 0 if nothing. */
  far(o, d, regions, most = 0.6) {
    let best = 0;
    for (const r of regions) for (const [a, e1, e2] of this.sets[r] || []) {
      const hx = d[1] * e2[2] - d[2] * e2[1], hy = d[2] * e2[0] - d[0] * e2[2], hz = d[0] * e2[1] - d[1] * e2[0], det = e1[0] * hx + e1[1] * hy + e1[2] * hz;
      if (det > -1e-12 && det < 1e-12) continue;
      const f = 1 / det, gx = o[0] - a[0], gy = o[1] - a[1], gz = o[2] - a[2], u = f * (gx * hx + gy * hy + gz * hz);
      if (u < -1e-6 || u > 1.000001) continue;
      const qx = gy * e1[2] - gz * e1[1], qy = gz * e1[0] - gx * e1[2], qz = gx * e1[1] - gy * e1[0], v = f * (d[0] * qx + d[1] * qy + d[2] * qz);
      if (v < -1e-6 || u + v > 1.000001) continue;
      const t = f * (e2[0] * qx + e2[1] * qy + e2[2] * qz);
      if (t > best && t < most) best = t;
    }
    return best;
  }
}

const between = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
/** A net of places: rows of { o, d, least, gap }. Gives the outer and the inner points of a cloth `thick` that lies close over all below it.
 *  Each corner first lies on what it sees itself. Then the cloth between the corners is looked at, and where something
 *  would come through, the corners round that place are lifted, just enough. FINE: how many places between two corners. */
export function drape(rows, under, regions, { thick = 0.006, closed = false, most, limit, FINE = 4 } = {}) {
  const high = rows.length, wide = rows[0].length, cols = closed ? wide : wide - 1, at = (r, c) => rows[r][c % wide], far = rows.map((row) => row.map((p) => p.least || 0)), spots = [];
  for (let r = 0; r + 1 < high; r += 1) for (let c = 0; c < cols; c += 1) for (let i = 0; i <= FINE; i += 1) for (let j = 0; j <= FINE; j += 1) {
    // Edges belong to one field only.
    if ((i === FINE && r + 2 < high) || (j === FINE && (closed || c + 1 < cols))) continue;
    const k = i / FINE, m = j / FINE, [A, B, C, D] = [at(r, c), at(r, c + 1), at(r + 1, c), at(r + 1, c + 1)], o = between(between(A.o, B.o, m), between(C.o, D.o, m), k), dir = between(between(A.d, B.d, m), between(C.d, D.d, m), k), reach = under.far(o, unit(dir), regions, most);
    // A straight edge between two corners runs nearer to the middle than the corners do: its direction is shorter than one.
    // A field becomes two planes, cut one way or the other: both ways must lie over what is below.
    const cuts = [m >= k ? [1 - m, m - k, 0, k] : [1 - k, 0, k - m, m], k + m <= 1 ? [1 - k - m, m, k, 0] : [0, 1 - k, 1 - m, k + m - 1]];
    if (reach) for (const w of cuts) spots.push({ r, c, w, need: (reach + thick + (A.gap ?? 0.006) * (1 - k) + (C.gap ?? 0.006) * k) / max(0.75, hypot(...dir)) });
  }
  const hold = () => { if (limit) for (let r = 0; r < high; r += 1) for (let c = 0; c < wide; c += 1) far[r][c] = limit(at(r, c), far[r][c]); };
  for (const { r, c, w, need } of spots) { const i = w.findIndex((v) => v === 1); if (i >= 0) { const row = far[r + (i >> 1)], k = (c + (i % 2)) % wide; row[k] = max(row[k], need); } }
  hold();
  for (let round = 0; round < 150; round += 1) {
    let worst = 0;
    const lift = far.map((row) => row.map(() => 0));
    for (const { r, c, w, need } of spots) {
      const q = [[r, c], [r, (c + 1) % wide], [r + 1, c], [r + 1, (c + 1) % wide]], now = q.reduce((s, [a, b], i) => s + far[a][b] * w[i], 0), lack = need - now;
      if (lack <= 1e-5) continue;
      const all = w.reduce((s, v) => s + v * v, 0); worst = max(worst, lack);
      q.forEach(([a, b], i) => { lift[a][b] = max(lift[a][b], (lack * w[i]) / all); });
    }
    lift.forEach((row, r) => row.forEach((v, c) => { far[r][c] += v; }));
    hold();
    if (worst < 2e-4) break;
  }
  const outside = rows.map((row, r) => row.map((p, c) => add(p.o, unit(p.d), far[r][c]))), inside = rows.map((row, r) => row.map((p, c) => add(p.o, unit(p.d), max(0.001, far[r][c] - thick))));
  return { outside, inside };
}

const length = (line) => line.slice(1).reduce((s, p, i) => s + hypot(...sub(p, line[i])), 0);
/** A cloth with an outside, a lining and closed edges, and flat places ("charts") for the brush: name/out and name/in. */
export function cloth(name, { outside, inside }, bones, { closed = false, colour = name, lining = colour, deco = {} } = {}) {
  const wrap = (row) => (closed ? [...row, row[0]] : row), O = outside.map(wrap), I = inside.map(wrap), high = O.length, wide = O[0].length, points = [], uv = [], faces = [];
  const w = max(...O.map(length)), downs = O[0].map((_, c) => length(O.map((r) => r[c]))), h = max(...downs), mean = O.map((_, r) => (r ? O[0].reduce((s, _q, c) => s + length(O.slice(0, r + 1).map((q) => q[c])), 0) / wide : 0)), T = mean.map((v) => v / (mean[high - 1] || 1));
  const put = (p, s, t) => { points.push(p); uv.push([s, t]); return points.length - 1; }, S = (c) => c / (wide - 1);
  const net = (N) => N.map((row, r) => row.map((p, c) => put(p, S(c), T[r]))), a = net(O), b = net(I), out = `${name}/out`, inn = `${name}/in`, face = (v, chart, c) => faces.push({ v, chart, c });
  for (let r = 0; r + 1 < high; r += 1) for (let c = 0; c + 1 < wide; c += 1) { face([a[r][c], a[r + 1][c], a[r + 1][c + 1], a[r][c + 1]], out, colour); face([b[r][c + 1], b[r + 1][c + 1], b[r + 1][c], b[r][c]], inn, lining); }
  // The edges take the colour of the outside, just beside the edge.
  const rim = (list, turned) => { for (let i = 0; i + 1 < list.length; i += 1) { const [p, q, s, t] = list[i], [p2, q2, s2, t2] = list[i + 1], v = [put(p, s, t), put(p2, s2, t2), put(q2, s2, t2), put(q, s, t)]; face(turned ? v.reverse() : v, out, colour); } };
  rim(O[0].map((p, c) => [p, I[0][c], S(c), 0.004]), false); rim(O[high - 1].map((p, c) => [p, I[high - 1][c], S(c), 0.996]), true);
  if (!closed) { rim(O.map((row, r) => [row[0], I[r][0], 0.004, T[r]]), true); rim(O.map((row, r) => [row[wide - 1], I[r][wide - 1], 0.996, T[r]]), false); }
  const charts = { [out]: { w, h, colour, cols: wide - 1, rows: T, closed, ...deco }, [inn]: { w, h, colour: lining, cols: 1, rows: [0, 1], inner: true } };
  return { name, points, uv, faces, charts, bones: points.map((p) => bones(p)) };
}

/** How deep anything of `below` stands out of the outer side of a cloth, looked at from every place of `rows` (0: nothing does). */
export function pokes(rows, { outside }, below, regions, { closed = false, most, fine = 8 } = {}) {
  const own = new Under(), skin = { points: outside.flat(), faces: [] }, wide = outside[0].length, cols = closed ? wide : wide - 1;
  for (let r = 0; r + 1 < outside.length; r += 1) for (let c = 0; c < cols; c += 1) { const k = (q, w) => q * wide + (w % wide); const [A, B, C, D] = [k(r, c), k(r, c + 1), k(r + 1, c), k(r + 1, c + 1)], P = skin.points, far = (a, b) => hypot(...sub(P[a], P[b])); skin.faces.push(...(far(A, D) <= far(C, B) ? [[A, C, D], [A, D, B]] : [[A, C, B], [B, C, D]]).map((v) => ({ v }))); }
  own.add("own", [skin]);
  let worst = 0;
  for (let r = 0; r + 1 < rows.length; r += 1) for (let c = 0; c < cols; c += 1) for (let i = 1; i < fine; i += 1) for (let j = 1; j < fine; j += 1) {
    const at = (q, w) => rows[q][w % wide], k = i / fine, m = j / fine, o = between(between(at(r, c).o, at(r, c + 1).o, m), between(at(r + 1, c).o, at(r + 1, c + 1).o, m), k), d = unit(between(between(at(r, c).d, at(r, c + 1).d, m), between(at(r + 1, c).d, at(r + 1, c + 1).d, m), k));
    const ours = own.far(o, d, ["own"], 2), theirs = below.far(o, d, regions, most);
    if (ours && theirs > ours) worst = max(worst, theirs - ours);
  }
  return worst;
}
