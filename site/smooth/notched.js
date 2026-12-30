// The face of a sheet whose outline is too notched for rings round one middle point: cut into
// ears, then its long inner edges are halved, so that it can still bend.
const { hypot, max, min } = Math;
const area = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

/** True when rings scaled toward `centre` would lie over each other. */
export const isNotched = (line, centre) => line.some((p, i) => area(centre, p, line[(i + 1) % line.length]) < -1e-9);

/** The first two sides of the outline that cross, and where. */
function crossing(line) {
  const n = line.length;
  for (let i = 0; i < n; i += 1) {
    const a = line[i], b = line[(i + 1) % n];
    for (let j = i + 2; j < n; j += 1) {
      const c = line[j], d = line[(j + 1) % n];
      if ((j + 1) % n === i || area(a, b, c) * area(a, b, d) >= -1e-18 || area(c, d, a) * area(c, d, b) >= -1e-18) continue;
      const t = area(c, d, a) / (area(c, d, a) - area(c, d, b));
      return { i, j, at: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] };
    }
  }
  return null;
}

const round = (line) => line.reduce((s, p, i) => s + hypot(p[0] - line[i - (i ? 1 : 0)][0], p[1] - line[i - (i ? 1 : 0)][1]), 0);

/** The outline with the little loops at its tips cut off; a big loop cannot be mended. */
function untangled(outline, id) {
  const no = () => { throw new Error(`part '${id}': its outline crosses itself; make 'dents' smaller or move its points.`); };
  if (outline.length > 1500) throw new Error(`part '${id}': its outline is too long; make the sheet smaller.`);
  const whole = round(outline);
  let line = outline, cut = 0;
  for (let found = crossing(line); found; found = crossing(line)) {
    const inner = line.slice(found.i + 1, found.j + 1), outer = [...line.slice(found.j + 1), ...line.slice(0, found.i + 1)];
    const small = round(inner) < round(outer);
    cut += round(small ? inner : outer);
    if (cut > whole * 0.2) no();
    line = small ? [...line.slice(0, found.i + 1), found.at, ...line.slice(found.j + 1)] : [found.at, ...inner];
  }
  return line;
}

/** Ear cutting of a simple outline that runs anticlockwise; null when no ear is left. */
function ears(line) {
  const left = line.map((_, i) => i), tris = [];
  const within = (p, a, b, c) => area(a, b, p) >= 0 && area(b, c, p) >= 0 && area(c, a, p) >= 0;
  while (left.length > 3) {
    let best = -1, round = -1;
    for (let k = 0; k < left.length; k += 1) {
      const [i, j, l] = [left.at(k - 1), left[k], left[(k + 1) % left.length]];
      const [a, b, c] = [line[i], line[j], line[l]], size = area(a, b, c);
      if (size <= 1e-12) continue;
      // The roundest ear first: fewer slivers.
      const good = size / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 + (c[0] - b[0]) ** 2 + (c[1] - b[1]) ** 2 + (a[0] - c[0]) ** 2 + (a[1] - c[1]) ** 2);
      if (good > round && !left.some((m) => m !== i && m !== j && m !== l && within(line[m], a, b, c))) { best = k; round = good; }
    }
    if (best < 0) return null;
    tris.push([left.at(best - 1), left[best], left[(best + 1) % left.length]]);
    left.splice(best, 1);
  }
  tris.push([...left]);
  return tris;
}

/** Halves the longest inner edge until none is longer than `step`. The outline is never split. */
function refine(points, tris, step, most) {
  const count = points.length;
  while (points.length < most) {
    const edges = new Map();
    tris.forEach((t, f) => t.forEach((a, k) => {
      const b = t[(k + 1) % 3], key = a < b ? `${a} ${b}` : `${b} ${a}`;
      if (!edges.has(key)) edges.set(key, []);
      edges.get(key).push([f, k]);
    }));
    const long = [...edges.values()].filter((two) => two.length === 2).map((two) => {
      const [f, k] = two[0], a = points[tris[f][k]], b = points[tris[f][(k + 1) % 3]];
      return { two, size: hypot(a[0] - b[0], a[1] - b[1]) };
    }).filter((e) => e.size > step).sort((a, b) => b.size - a.size);
    if (!long.length) break;
    const done = new Set();
    for (const { two } of long) {
      if (two.some(([f]) => done.has(f)) || points.length >= most) continue;
      const [f, k] = two[0], a = tris[f][k], b = tris[f][(k + 1) % 3], mid = points.length;
      points.push([(points[a][0] + points[b][0]) / 2, (points[a][1] + points[b][1]) / 2]);
      for (const [g] of two) {
        done.add(g);
        const t = tris[g], at = t.findIndex((v, i) => (v === a && t[(i + 1) % 3] === b) || (v === b && t[(i + 1) % 3] === a));
        const [p, q, r] = [t[at], t[(at + 1) % 3], t[(at + 2) % 3]];
        tris[g] = [p, mid, r];
        tris.push([mid, q, r]);
      }
    }
  }
  return points.length - count;
}

/** How far a point is inside the outline. */
export const depthIn = (line, p) => line.reduce((d, a, i) => {
  const b = line[(i + 1) % line.length], e = [b[0] - a[0], b[1] - a[1]];
  const t = max(0, min(1, ((p[0] - a[0]) * e[0] + (p[1] - a[1]) * e[1]) / (e[0] * e[0] + e[1] * e[1] || 1)));
  return min(d, hypot(p[0] - a[0] - e[0] * t, p[1] - a[1] - e[1] * t));
}, 1e9);

/** { line (the outline, mended), points (the line first), tris } of a notched face. */
export function notchedFace(outline, id) {
  const line = untangled(outline, id), tris = ears(line);
  if (!tris) throw new Error(`part '${id}': its outline crosses itself; make 'dents' smaller or move its points.`);
  const points = [...line];
  refine(points, tris, 0.11, line.length + 1500);
  return { line, points, tris };
}
