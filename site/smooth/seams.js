// Where an edge of the form runs, found in the field itself: the seam where skin meets an eye
// ball, the edge round a mouth, the edge of a shell of armour. Each is one closed loop of points.
import { spine } from "./spine.js";
import { shapeOf } from "./shapes.js";
import { slope } from "./tidy.js";

const { cos, sin, sqrt, PI, hypot, max, min } = Math;
const unit = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); };
const soften = (list, rounds) => {
  let made = list;
  for (let r = 0; r < rounds; r += 1) made = made.map((v, i) => (made[(i + made.length - 1) % made.length] + 2 * v + made[(i + 1) % made.length]) / 4);
  return made;
};

/** The first t from 0 to `far` at which `hit(t)` is true, or `far`. */
function first(hit, far, step) {
  for (let t = step; t <= far; t += step) {
    if (!hit(t)) continue;
    let low = t - step, high = t;
    for (let i = 0; i < 12; i += 1) { const mid = (low + high) / 2; if (hit(mid)) high = mid; else low = mid; }
    return high;
  }
  return far;
}

/** For one eye: [{ at, up }] round the ball where the skin's edge crosses it; `up` 1 at the top. */
export function eyeSeam(skin, { at, r, yaw = 0 }, count = 32) {
  const a = (yaw * PI) / 180, forward = [sin(a), 0, cos(a)], right = [cos(a), 0, -sin(a)];
  const dir = (phi, th) => [0, 1, 2].map((i) => forward[i] * cos(th) + (right[i] * cos(phi) + (i === 1 ? sin(phi) : 0)) * sin(th));
  const point = (phi, th) => dir(phi, th).map((v, i) => at[i] + v * r * 1.02);
  const angles = Array.from({ length: count }, (_, k) => (k / count) * 2 * PI);
  const reach = soften(angles.map((phi) => first((th) => skin(...point(phi, th)) < 0, 1.75, 0.04)), 1);
  // Above, the lid is thick: the loop stands further out, over the whole of its edge.
  return angles.map((phi, i) => {
    const up = max(0, min(1, (sin(phi) + 0.15) / 0.75));
    return { at: dir(phi, reach[i]).map((v, k) => at[k] + v * r * (1.02 + 0.09 * up)), up };
  });
}

/** Ways to walk out from the middle of a part, in the plane seen from the front. */
function ways(part, count) {
  if (part.shape !== "curve") {
    return Array.from({ length: count }, (_, k) => ({ from: part.at, dir: [cos((k / count) * 2 * PI), sin((k / count) * 2 * PI)] }));
  }
  const line = spine(part.points, part.r, 8);
  const across = line.map((p, i) => {
    const a = line[max(0, i - 1)], b = line[min(line.length - 1, i + 1)];
    const t = unit([b[0] - a[0], b[1] - a[1]]);
    return { from: p, t, n: [-t[1], t[0]] };
  });
  // Along one side, round the far end, back along the other side, round the near end.
  const round = (end, start, sense) => Array.from({ length: 7 }, (_, k) => {
    const a = ((k + 1) / 8) * PI;
    return { from: end.from, dir: [0, 1].map((j) => sense * (start[j] * cos(a) + end.t[j] * sin(a))) };
  });
  const many = max(8, (count - 14) >> 1);
  const along = Array.from({ length: many }, (_, k) => across[Math.round((k / (many - 1)) * (across.length - 1))]);
  const head = across[across.length - 1], tail = across[0];
  return [
    ...along.map((s) => ({ from: s.from, dir: s.n })),
    ...round(head, head.n, 1),
    ...[...along].reverse().map((s) => ({ from: s.from, dir: s.n.map((v) => -v) })),
    ...round(tail, tail.n, -1),
  ];
}

/**
 * [{ at }] round a cut or a shell part, on the surface `under` (the form without the cut, or the
 * outside of the shell) where the part's own shape ends; `onto` is the finished form.
 */
export function partSeam(part, under, onto, count = 40) {
  const shape = shapeOf(part), margin = part.cut ? max((part.blend || 0) * 0.3, part.rim.r * 0.4) : 0;
  const top = shape.box[5] + 0.15;
  const surface = (x, y) => {
    const t = first((d) => under(x, y, top - d) < 0, top - shape.box[2] + 0.15, 0.012);
    return [x, y, top - t];
  };
  const list = ways(part, count);
  const reach = soften(list.map(({ from, dir }) => first((t) => shape.distance(...surface(from[0] + dir[0] * t, from[1] + dir[1] * t)) > margin, 0.6, 0.008)), 1);
  const found = list.map(({ from, dir }, i) => {
    let p = surface(from[0] + dir[0] * reach[i], from[1] + dir[1] * reach[i]);
    for (let step = 0; step < 2; step += 1) {
      const d = onto(...p), g = slope(onto, ...p), g2 = g[0] ** 2 + g[1] ** 2 + g[2] ** 2;
      if (g2 < 1e-8 || sqrt(d * d) > 0.05) break;
      p = p.map((c, k) => c - (g[k] * d) / g2);
    }
    return p;
  });
  // Softened along the loop, so that a tight corner does not knot.
  const even = [0, 1, 2].map((k) => soften(found.map((p) => p[k]), 1));
  return found.map((_, i) => ({ at: [even[0][i], even[1][i], even[2][i]] }));
}
