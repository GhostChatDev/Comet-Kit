// A sheet built as its own solid: two faces and a round rim that follow the outline exactly.
// `bow` bends it, `folds` ripples it, `bevel` thins it toward the edge, `inner` colours the front.
import { frame, outline } from "./sheet.js";
import { spine } from "./spine.js";
import { isNotched, notchedFace, depthIn } from "./notched.js";

const { max, min, sin, hypot, ceil, PI } = Math;
// A coloured front needs a ring on each side of its edge; a plain one needs fewer.
const RINGS = { sag: [1, 0.85, 0.68, 0.48, 0.24], inner: [1, 0.9, 0.82, 0.8, 0.45], plain: [1, 0.82, 0.45], through: [1, 0.72, 0.4], folds: [1, 0.85, 0.66, 0.46, 0.24] };
const INNER = 0.8;

/** Each sharp corner of the outline cut off by a short bend. */
function rounded(line) {
  return line.flatMap((b, i) => {
    const a = line[(i - 1 + line.length) % line.length], c = line[(i + 1) % line.length];
    const to = (p) => [p[0] - b[0], p[1] - b[1]], [x, y] = [to(a), to(c)], [lx, ly] = [hypot(...x), hypot(...y)];
    if (-(x[0] * y[0] + x[1] * y[1]) / (lx * ly || 1) > 0.6) return [b];
    const cut = min(0.035, lx * 0.4, ly * 0.4);
    const from = [b[0] + (x[0] / (lx || 1)) * cut, b[1] + (x[1] / (lx || 1)) * cut];
    const end = [b[0] + (y[0] / (ly || 1)) * cut, b[1] + (y[1] / (ly || 1)) * cut];
    return [0, 0.3, 0.7, 1].map((t) => [0, 1].map((k) => (1 - t) ** 2 * from[k] + 2 * t * (1 - t) * b[k] + t * t * end[k]));
  });
}

/** The outline with no step longer than `step`. */
function even(line, step) {
  return line.flatMap((a, i) => {
    const b = line[(i + 1) % line.length];
    const many = max(1, ceil(hypot(b[0] - a[0], b[1] - a[1]) / step));
    return [...Array(many).keys()].map((s) => [a[0] + ((b[0] - a[0]) * s) / many, a[1] + ((b[1] - a[1]) * s) / many]);
  });
}

export function slab(part) {
  const { points, thick, dents = 0, bow = 0, folds, bevel = 0, hub, inner, through, sag = 0, ribs = [] } = part;
  const { middle, n, u, v, flat } = frame(points);
  const rings = RINGS[sag ? "sag" : inner ? "inner" : folds ? "folds" : through ? "through" : "plain"];
  let line = even(rounded(outline(flat, dents)), 0.078);
  const to2d = (p) => [u, v].map((axis) => [0, 1, 2].reduce((s, k) => s + (p[k] - middle[k]) * axis[k], 0));
  const centre = hub ? to2d(hub) : [0, 1].map((k) => flat.reduce((s, p) => s + p[k], 0) / flat.length);
  const reach = max(...flat.map((p) => hypot(...p))) || 1;
  // Folds run from the first edge toward the rest, and are deepest farthest from it.
  const top = [0, 1].map((k) => (flat[0][k] + flat[1][k]) / 2);
  const acrossLong = hypot(flat[1][0] - flat[0][0], flat[1][1] - flat[0][1]) || 1;
  const across = [0, 1].map((k) => (flat[1][k] - flat[0][k]) / acrossLong);
  const down = [-across[1], across[0]];
  const depthOf = (p) => (p[0] - top[0]) * down[0] + (p[1] - top[1]) * down[1];
  const far = max(...flat.map(depthOf), ...flat.map((p) => -depthOf(p))) || 1;
  const bend = (p) => {
    let off = bow * min(1, (p[0] * p[0] + p[1] * p[1]) / (reach * reach));
    if (folds) off += folds[0] * sin(((p[0] - top[0]) * across[0] + (p[1] - top[1]) * across[1]) * ((2 * PI * folds[1]) / (acrossLong * 1.6))) * min(1, Math.abs(depthOf(p)) / far);
    return off;
  };
  // "through": the faces pass through the points as given, off the sheet's plane too.
  const height = (p) => [0, 1, 2].reduce((s, k) => s + (p[k] - middle[k]) * n[k], 0);
  const heights = points.map(height), hubHeight = hub ? height(hub) : heights.reduce((s, h) => s + h, 0) / heights.length;
  // "sag": the skin hangs softly back between its ribs, each from one corner to another.
  // A rib runs through corners (numbers) and points of its own, as smoothly as a curve does.
  const lines = ribs.map((rib) => {
    const at = rib.map((q) => (typeof q === "number" ? points[q] : q));
    return spine(at, at.map(() => 0), at.length > 2 ? 6 : 1).map(to2d);
  });
  const toRib = (p) => min(...lines.flatMap((path) => path.slice(1).map((b, i) => {
    const a = path[i], e = [b[0] - a[0], b[1] - a[1]];
    const s = max(0, min(1, ((p[0] - a[0]) * e[0] + (p[1] - a[1]) * e[1]) / (e[0] * e[0] + e[1] * e[1] || 1)));
    return hypot(p[0] - a[0] - e[0] * s, p[1] - a[1] - e[1] * s);
  })));
  const hang = (p) => { const t = sag ? max(0, min(1, (toRib(p) - 0.075) / 0.17)) : 0; return sag * t * t * (3 - 2 * t); };
  const lifted = (p, t, i) => (through ? hubHeight + (rimHeight[i] - hubHeight) * t + bow * (1 - t * t) : bend(p)) - hang(p);
  const half = thick / 2;
  const edge = (t) => (bevel ? half * max(0.1, min(1, (1 - t) / bevel)) : half);

  const positions = [], indices = [], front = [];
  const put = (p, off, lift, isInner = false) => {
    positions.push(...[0, 1, 2].map((k) => middle[k] + u[k] * p[0] + v[k] * p[1] + n[k] * (off + lift)));
    front.push(isInner);
  };
  const ringAt = (t) => line.map((p) => [centre[0] + (p[0] - centre[0]) * t, centre[1] + (p[1] - centre[1]) * t]);
  const notched = isNotched(line, centre) ? notchedFace(line, part.id) : null;
  if (notched) line = notched.line;
  const count = line.length;
  const rimHeight = line.map((p) => {
    let best = 1e9, found = 0;
    flat.forEach((a, i) => {
      const j = (i + 1) % flat.length, b = flat[j], e = [b[0] - a[0], b[1] - a[1]];
      const t = max(0, min(1, ((p[0] - a[0]) * e[0] + (p[1] - a[1]) * e[1]) / (e[0] * e[0] + e[1] * e[1] || 1)));
      const d = hypot(p[0] - a[0] - e[0] * t, p[1] - a[1] - e[1] * t);
      if (d < best) { best = d; found = heights[i] + (heights[j] - heights[i]) * t; }
    });
    return found;
  });
  // A notched face has no rings: thickness, colour and height go by how far in a point is.
  const flatFace = (side) => {
    const first = positions.length / 3, wide = reach * 0.25;
    notched.points.forEach((p, i) => {
      const deep = i < count ? 0 : depthIn(line, p), t = max(0, 1 - deep / wide);
      let height = 0, all = 0;
      if (through) rimHeight.forEach((h, k) => { const w = 1 / ((p[0] - line[k][0]) ** 2 + (p[1] - line[k][1]) ** 2 + 1e-9) ** 2; height += h * w; all += w; });
      const lift = through ? height / all - hang(p) : bend(p) - hang(p);
      put(p, side * edge(i < count ? 0 : t), lift, side > 0 && deep > wide * 0.3);
    });
    for (const [a, b, c] of notched.tris) indices.push(first + a, first + (side > 0 ? b : c), first + (side > 0 ? c : b));
    return first;
  };
  // One face: rings from the rim in, then the middle point.
  const face = notched ? flatFace : (side) => {
    const first = positions.length / 3;
    for (const t of rings) ringAt(t).forEach((p, i) => put(p, side * edge(t), lifted(p, t, i), side > 0 && t <= INNER));
    put(centre, side * edge(0), lifted(centre, 0, 0), side > 0);
    for (let r = 0; r + 1 < rings.length; r += 1) {
      for (let i = 0; i < count; i += 1) {
        const a = first + r * count + i, b = first + r * count + ((i + 1) % count), c = a + count, d = b + count;
        if (side > 0) indices.push(a, b, d, a, d, c); else indices.push(a, d, b, a, c, d);
      }
    }
    const last = first + (rings.length - 1) * count, mid = first + rings.length * count;
    for (let i = 0; i < count; i += 1) {
      const a = last + i, b = last + ((i + 1) % count);
      if (side > 0) indices.push(a, b, mid); else indices.push(b, a, mid);
    }
    return first;
  };
  const a = face(1), b = face(-1);
  const rim = positions.length / 3;
  const lip = edge(1);
  line.forEach((p, i) => {
    const before = line[(i - 1 + count) % count], after = line[(i + 1) % count];
    let out = [after[1] - before[1], before[0] - after[0]];
    // A notched outline runs anticlockwise, and that alone already says which side is out.
    if (!notched && out[0] * (p[0] - centre[0]) + out[1] * (p[1] - centre[1]) < 0) out = out.map((c) => -c);
    const long = hypot(...out) || 1;
    const tip = [p[0] + (out[0] / long) * lip, p[1] + (out[1] / long) * lip];
    put(tip, 0, lifted(tip, 1, i));
  });
  for (let i = 0; i < count; i += 1) {
    const j = (i + 1) % count;
    indices.push(a + j, a + i, rim + i, a + j, rim + i, rim + j);
    indices.push(rim + j, rim + i, b + i, rim + j, b + i, b + j);
  }
  return { positions, indices, inner: inner ? front : null };
}
