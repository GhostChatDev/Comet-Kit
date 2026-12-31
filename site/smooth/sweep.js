// A line or a ring built as its own tube: round or flat in cross-section, with true tapers.
import { spine } from "./spine.js";
import { turnedBy } from "./shapes.js";

const { cos, sin, PI, hypot, max, ceil, min } = Math;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); };

/** Steps between two points of a curve: more where it bends, so that no corner is seen. */
function stepsOf({ points, loop }) {
  const ways = points.slice(1).map((b, i) => unit(sub(b, points[i])));
  const bend = max(0, ...ways.slice(1).map((w, i) => Math.acos(max(-1, min(1, dot(w, ways[i])))))) * (180 / PI);
  // A short line that bends is looked at as one form; a long one with many points is already fine.
  const least = loop && points.length <= 8 ? 6 : points.length <= 5 && bend > 30 ? 4 : 3;
  return bend > 60 ? max(least, min(9, ceil(bend / 11))) : least;
}

/** The balls a part runs through. */
function ballsOf(part) {
  const { shape } = part;
  // Balls already found, in a closed loop: the beads on the seams.
  if (shape === "path") return { balls: part.balls, loop: true };
  if (shape === "curve") return { balls: spine(part.points, part.r, stepsOf(part), part.loop), loop: !!part.loop };
  if (shape === "ring") {
    const [big, thin] = part.r, turn = turnedBy(part.turn);
    const many = max(14, min(40, ceil(big * 110)));
    const balls = [...Array(many).keys()].map((i) => {
      const a = (i / many) * 2 * PI;
      return [...add(part.at, turn([cos(a) * big, 0, sin(a) * big])), thin];
    });
    return { balls, loop: true };
  }
  const [r1, r2] = shape === "cone" ? [part.r, part.r * 0.08] : part.r;
  const balls = [0, 1, 2].map((i) => [...add(part.from, sub(part.to, part.from), i / 2), r1 + (r2 - r1) * (i / 2)]);
  return { balls, loop: false };
}

/** Each way out is mixed with its neighbours, so that a band does not twist where a surface is cut. */
function steady(ways, loop) {
  const n = ways.length;
  let made = ways;
  for (let round = 0; round < 6; round += 1) {
    made = made.map((way, i) => {
      const before = made[loop ? (i - 1 + n) % n : max(0, i - 1)], after = made[loop ? (i + 1) % n : min(n - 1, i + 1)];
      return unit(add(add(before, way, 2), after));
    });
  }
  return made;
}

/**
 * { positions, indices } of the tube. A flat one is thin along `normalAt(point)`. With no
 * surface under it, a loop is thin outward from its middle and a line is thin along z (a blade).
 */
export function sweep(part, normalAt) {
  const { balls, loop } = ballsOf(part);
  const thickest = max(...balls.map((b) => b[3]));
  const sides = part.shape === "path" ? 5 : max(thickest < 0.045 ? 6 : 8, min(14, ceil(thickest * 115)));
  const flat = part.flat ?? 1;
  const count = balls.length;
  const middle = [0, 1, 2].map((k) => balls.reduce((s, b) => s + b[k], 0) / count);
  const tangent = (i) => unit(sub(balls[loop ? (i + 1) % count : min(count - 1, i + 1)], balls[loop ? (i - 1 + count) % count : max(0, i - 1)]));
  const out = flat === 1 ? null : steady(balls.map((b) => (normalAt ? normalAt(b) : loop ? unit(sub(b, middle)) : [0, 0, 1])), loop);
  let side = unit(cross(tangent(0), Math.abs(tangent(0)[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
  const frames = balls.map((b, i) => {
    const t = tangent(i);
    const want = out ? cross(t, out[i]) : sub(side, t.map((v) => v * dot(side, t)));
    side = unit(hypot(...want) > 1e-6 ? want : side);
    return { t, side, up: cross(side, t) };
  });

  const positions = [], indices = [];
  const ring = (centre, { side: s, up }, wide) => {
    const first = positions.length / 3;
    for (let k = 0; k < sides; k += 1) {
      const a = (k / sides) * 2 * PI;
      positions.push(...add(add(centre, s, cos(a) * wide), up, sin(a) * wide * flat));
    }
    return first;
  };
  const join = (a, b) => {
    for (let k = 0; k < sides; k += 1) {
      const n = (k + 1) % sides;
      indices.push(a + k, a + n, b + n, a + k, b + n, b + k);
    }
  };
  const rings = [];
  const end = (i, way) => {
    const { t } = frames[i], r = balls[i][3];
    const steps = thickest < 0.04 ? [1.5] : [1, 2];
    const caps = steps.map((s) => ring(add(balls[i], t, way * r * flat * sin((s * PI) / 6)), frames[i], r * cos((s * PI) / 6)));
    const pole = positions.length / 3;
    positions.push(...add(balls[i], t, way * r * flat));
    return { caps, pole };
  };
  const start = loop ? null : end(0, -1);
  if (start) rings.push(...[...start.caps].reverse());
  balls.forEach((b, i) => rings.push(ring(b, frames[i], b[3])));
  const last = loop ? null : end(count - 1, 1);
  if (last) rings.push(...last.caps);
  rings.slice(1).forEach((r, i) => join(rings[i], r));
  if (loop) {
    // The frames may have turned on the way round: join to the nearest corner.
    const a = rings[rings.length - 1], b = rings[0];
    const gap = (turn) => [...Array(sides).keys()].reduce((s, k) => s + hypot(...[0, 1, 2].map((i) => positions[(a + k) * 3 + i] - positions[(b + ((k + turn) % sides)) * 3 + i])), 0);
    const turn = [...Array(sides).keys()].reduce((best, k) => (gap(k) < gap(best) ? k : best), 0);
    for (let k = 0; k < sides; k += 1) {
      const n = (k + 1) % sides, c = b + ((k + turn) % sides), d = b + ((n + turn) % sides);
      indices.push(a + k, a + n, d, a + k, d, c);
    }
  } else {
    for (let k = 0; k < sides; k += 1) {
      const n = (k + 1) % sides;
      indices.push(start.pole, rings[0] + n, rings[0] + k, last.pole, rings[rings.length - 1] + k, rings[rings.length - 1] + n);
    }
  }
  return { positions, indices };
}
