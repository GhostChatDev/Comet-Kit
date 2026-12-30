// Distance to one shape: under 0 inside, over 0 outside. Each shape also gives the box around it.
import { sheet } from "./sheet.js";

const { max, min, abs, sqrt, sign, PI } = Math;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Squared distance to a box: 0 inside it. Written out, for it is asked millions of times. */
export function boxSquared(box, x, y, z) {
  const u = x < box[0] ? box[0] - x : x > box[3] ? x - box[3] : 0;
  const v = y < box[1] ? box[1] - y : y > box[4] ? y - box[4] : 0;
  const w = z < box[2] ? box[2] - z : z > box[5] ? z - box[5] : 0;
  return u * u + v * v + w * w;
}

/** The length of three numbers; Math.hypot is many times slower. */
export const length = (x, y, z) => Math.sqrt(x * x + y * y + z * z);

/** The box around some balls [x, y, z, radius]. */
export const around = (balls) => [0, 1, 2, 3, 4, 5].map((i) => (i < 3
  ? min(...balls.map((b) => b[i] - b[3])) : max(...balls.map((b) => b[i - 3] + b[3]))));

/** Rows of the turn matrix for degrees about x, then y, then z. */
function turnRows([x = 0, y = 0, z = 0]) {
  const [a, b, c] = [x, y, z].map((v) => (v * PI) / 180);
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
  return [
    [cc * cb, cc * sb * sa - sc * ca, cc * sb * ca + sc * sa],
    [sc * cb, sc * sb * sa + cc * ca, sc * sb * ca - cc * sa],
    [-sb, cb * sa, cb * ca],
  ];
}

/** A shape made round its own middle, then turned and put in place. */
function placed(at, turn, half, local) {
  const m = turnRows(turn || []);
  const reach = m.map((row) => abs(row[0]) * half[0] + abs(row[1]) * half[1] + abs(row[2]) * half[2]);
  return {
    box: [...at.map((v, i) => v - reach[i]), ...at.map((v, i) => v + reach[i])],
    raw(x, y, z) {
      const u = x - at[0], v = y - at[1], w = z - at[2];
      return local(m[0][0] * u + m[1][0] * v + m[2][0] * w, m[0][1] * u + m[1][1] * v + m[2][1] * w, m[0][2] * u + m[1][2] * v + m[2][2] * w);
    },
  };
}

/** A limb whose radius goes from r1 at a to r2 at b, with round ends. */
function roundCone(a, b, r1, r2) {
  const ba = sub(b, a), l2 = dot(ba, ba), rr = r1 - r2, a2 = l2 - rr * rr;
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2];
    if (a2 <= 0) return r1 > r2 ? length(px, py, pz) - r1 : length(x - b[0], y - b[1], z - b[2]) - r2;
    const along = px * ba[0] + py * ba[1] + pz * ba[2], past = along - l2;
    const x2 = (px * l2 - ba[0] * along) ** 2 + (py * l2 - ba[1] * along) ** 2 + (pz * l2 - ba[2] * along) ** 2;
    const k = sign(rr) * rr * rr * x2;
    if (sign(past) * a2 * past * past * l2 > k) return sqrt(x2 + past * past * l2) / l2 - r2;
    if (sign(along) * a2 * along * along * l2 < k) return sqrt(x2 + along * along * l2) / l2 - r1;
    return (sqrt((x2 * a2) / l2) + along * rr) / l2 - r1;
  };
}

/** A smooth line through the points, cut into short limbs. */
function curve(points, radii, steps = 4) {
  const balls = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const [p0, p1, p2, p3] = [i - 1, i, i + 1, i + 2].map((k) => points[max(0, min(points.length - 1, k))]);
    for (let s = i ? 1 : 0; s <= steps; s += 1) {
      const t = s / steps;
      const at = [0, 1, 2].map((k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t * t * t));
      balls.push([...at, radii[i] + (radii[i + 1] - radii[i]) * t]);
    }
  }
  const links = balls.slice(1).map((b, i) => roundCone(balls[i].slice(0, 3), b.slice(0, 3), balls[i][3], b[3]));
  return { box: around(balls), raw: (x, y, z) => links.reduce((d, link) => min(d, link(x, y, z)), 1e9) };
}

const MAKERS = {
  ball: ({ at, size, turn }) => placed(at, turn, size, (x, y, z) => {
    const k = length(x / size[0], y / size[1], z / size[2]);
    if (k < 1e-6) return -min(...size);
    return (k * (k - 1)) / length(x / (size[0] * size[0]), y / (size[1] * size[1]), z / (size[2] * size[2]));
  }),
  box: ({ at, size, round = 0, turn }) => {
    const r = min(round, ...size), half = size.map((v) => v - r);
    return placed(at, turn, size, (x, y, z) => {
      const u = abs(x) - half[0], v = abs(y) - half[1], w = abs(z) - half[2];
      return length(max(u, 0), max(v, 0), max(w, 0)) + min(max(u, v, w), 0) - r;
    });
  },
  ring: ({ at, r: [big, thin], turn }) => ({ ...placed(at, turn, [big + thin, thin, big + thin], (x, y, z) => sqrt((sqrt(x * x + z * z) - big) ** 2 + y * y) - thin), thin: 2 * thin }),
  limb: ({ from, to, r: [r1, r2] }) => ({ box: around([[...from, r1], [...to, r2]]), raw: roundCone(from, to, r1, r2) }),
  cone: ({ from, to, r }) => ({ box: around([[...from, r], [...to, r * 0.08]]), raw: roundCone(from, to, r, r * 0.08) }),
  curve: ({ points, r }) => curve(points, r),
  sheet,
};

export const SHAPES = Object.keys(MAKERS);

/** { distance, box, thin } for a part or a paint. Outside the box the box itself is a floor. */
export function shapeOf(part) {
  const { raw, box, thin } = MAKERS[part.shape](part);
  const distance = (x, y, z) => {
    const far = boxSquared(box, x, y, z);
    return far > 0 ? max(sqrt(far), raw(x, y, z)) : raw(x, y, z);
  };
  return { distance, box, thin };
}
