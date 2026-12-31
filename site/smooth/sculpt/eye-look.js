// The game model's eyes: two balls with a bulge of clear cornea and a painted picture:
// iris with a dark ring and streaks, the upper lid's shade, and a catch light.
import { eyeEdge } from "./body-head.js";
import { noise } from "./skin-noise.js";

const { sin, cos, PI, hypot, min, max, atan2, abs, asin } = Math;
const soft = (d, w) => min(1, max(0, 0.5 - d / w));
const mixed = (a, b, t) => a.map((v, i) => v + (b[i] - v) * min(1, max(0, t)));

/** The picture of one eye seen from the front: x, y from -1 to 1 are the ball's radius. */
export function eyePicture(marks, iris = [96, 70, 48], size = 256) {
  const { eye, man } = marks, rgb = new Uint8Array(size * size * 3);
  const R = (man ? 0.44 : 0.5), pupil = R * 0.48;
  for (let j = 0; j < size; j += 1) for (let i = 0; i < size; i += 1) {
    const x = ((i + 0.5) / size) * 2 - 1, y = 1 - ((j + 0.5) / size) * 2, r = hypot(x, y);
    let col = mixed([232, 226, 220], [188, 150, 138], (r - 0.6) * 1.5);
    if (r < R * 1.08) {
      const a = atan2(y, x), k = r / R;
      const streak = noise(cos(a) * 14, sin(a) * 14, r * 9) - 0.5;
      // Darker under the top, glowing in the lower half.
      const lit = 0.82 + 0.55 * max(0, -y / R) - 0.2 * max(0, y / R) + 0.5 * streak;
      let c = iris.map((t) => min(255, t * lit));
      c = mixed(c, c.map((t) => t * 1.35 + 14), soft(abs(k - 0.62) - 0.1, 0.25) * max(0, -y / R + 0.2));
      c = mixed(c, iris.map((t) => t * 0.32), soft(0.84 - k, 0.14));
      c = mixed(c, [16, 11, 10], soft(r - pupil, 0.03));
      col = mixed(c, col, soft(R - r, 0.035));
    }
    // The upper lid's shade lies over white and iris alike.
    const u = max(-1, min(1, (x * eye.r) / eye.w)), [hi, lo] = eyeEdge(marks, u);
    const top = (hi - eye.y) / eye.r, open = (hi - lo) / eye.r;
    col = mixed(col, [62, 34, 30], 0.55 * soft(top - y - open * 0.14, open * 0.4));
    // Catch light up and to the left in both eyes, and a faint second one.
    col = mixed(col, [255, 252, 248], 0.92 * soft(hypot(x + 0.36 * R, y - 0.38 * R) - 0.115 * R, 0.04));
    col = mixed(col, [226, 224, 224], 0.22 * soft(hypot(x - 0.3 * R, y + 0.35 * R) - 0.085 * R, 0.06));
    rgb.set(col.map((v) => max(0, min(255, v + 0.5))), (j * size + i) * 3);
  }
  return { w: size, h: size, rgb, iris: R };
}

export function eyeMeshes(field, look = {}, { around = 24, down = 16 } = {}) {
  const { marks, centre: c, H } = field, { eye } = marks;
  const map = eyePicture(marks, look.iris);
  return [1, -1].map((side) => {
    const positions = [], normals = [], uv = [], indices = [];
    // Rings round the line of sight, closest together over the cornea.
    for (let j = 0; j <= down; j += 1) {
      const a = (j / down) ** 1.3 * PI;
      for (let i = 0; i < around; i += 1) {
        const b = (i / around) * PI * 2, n = [sin(a) * cos(b), sin(a) * sin(b), cos(a)];
        const dome = a < 0.55 ? 0.006 * cos((a / 0.55) * (PI / 2)) ** 2 : 0;
        const slope = a < 0.55 ? (0.006 * sin((a / 0.55) * PI) * (PI / 2 / 0.55)) / eye.r : 0;
        const m = [n[0] + slope * cos(a) * cos(b), n[1] + slope * cos(a) * sin(b), n[2] - slope * sin(a)], l = hypot(...m);
        const rad = eye.r + dome;
        positions.push(c[0] + (side * eye.x + n[0] * rad) * H, c[1] + (eye.y + n[1] * rad) * H, c[2] + (eye.z + n[2] * rad) * H);
        normals.push(m[0] / l, m[1] / l, m[2] / l);
        // Each eye looks a touch inward: its picture is moved toward the nose.
        uv.push(0.5 + (n[0] + side * 0.02) / 2, 0.5 - (n[1] + 0.02) / 2);
      }
    }
    for (let j = 0; j < down; j += 1) for (let i = 0; i < around; i += 1) {
      const at = (p, q) => q * around + (p % around);
      indices.push(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i + 1, j));
    }
    return { positions: Float32Array.from(positions), normals: Float32Array.from(normals), uv: Float32Array.from(uv), indices, map, rough: 0.16, shine: 0, noCast: true, kind: "eye" };
  });
}

/** How far up the ball the catch light sits, for tests: [x, y] as shares of the iris. */
export const CATCH = [-0.36, 0.38];
