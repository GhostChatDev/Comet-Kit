// A first colouring of the face for looking at the form: skin, lips, brows and the lid line.
// The real texture is a later step; nothing here changes the net.
import { eyeEdge, lipLine } from "./body-head.js";

const { abs, max, min, hypot } = Math;
const mixed = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const soft = (d, w) => min(1, max(0, 0.5 - d / w));

export function facePaint(field, { skin = [214, 166, 138], lips = [182, 96, 94], brows = [84, 56, 40], stubble = 0 } = {}) {
  const { centre: c, H, marks } = field, { eye, mouth } = marks, man = marks.man;
  return (X, Y, Z) => {
    const x = abs(X - c[0]) / H, y = (Y - c[1]) / H, z = (Z - c[2]) / H;
    let col = skin;
    if (y < -0.62 || z < 0) return col;
    col = mixed(col, [222, 122, 110], 0.3 * (1 - man) * max(0, 1 - hypot(x - 0.2, (y + 0.13) * 1.4) / 0.1));
    if (stubble && y < -0.2 && z > 0.05) col = mixed(col, [112, 98, 92], stubble * min(1, (-0.2 - y) * 8));
    // Nostrils, seen as two small shades under the tip.
    const { nose } = marks;
    col = mixed(col, [110, 62, 54], 0.75 * max(0, 1 - hypot((x - nose.w * 0.62) * 1.0, (y - nose.y + 0.033) * 2.2) / 0.022) * (z > 0.3 ? 1 : 0));
    const line = lipLine(marks, x), u = x / mouth.w;
    if (u < 1.15 && z > 0.25) {
      const bell = max(0, 1 - u * u * 0.82), top = mouth.lip * 0.98 * bell - 0.006 * max(0, 1 - x / (mouth.w * 0.25)), low = mouth.lip * 1.32 * bell;
      const d = max(y - line - top, line - low - y, x - mouth.w * 1.02);
      col = mixed(col, y > line ? lips.map((v) => v * 0.9) : lips, soft(d, 0.012) * (man ? 0.55 : 1));
      col = mixed(col, [92, 40, 40], soft(max(abs(y - line) - 0.003, x - mouth.w), 0.006));
    }
    const eu = (x - eye.x) / eye.w;
    if (abs(eu) < 1.25) {
      const [hi, lo] = eyeEdge(marks, max(-1, min(1, eu)));
      // The lash line along the upper lid, a little past the outer corner.
      col = mixed(col, [44, 28, 24], soft(max(abs(y - hi - 0.005) - (man ? 0.004 : 0.007 + 0.003 * max(0, eu)), abs(eu) - 1.12), 0.006));
      col = mixed(col, [120, 76, 66], 0.55 * soft(max(abs(y - lo + 0.004) - 0.003, abs(eu) - 0.95), 0.006));
    }
    const bu = (x - 0.045) / 0.195;
    if (bu > -0.15 && bu < 1.15 && z > 0.2) {
      const at = eye.y + 0.1 + 0.012 * marks.f.browHeight + 0.028 * max(0, 1 - abs(bu - 0.62) * 1.5) - 0.02 * max(0, bu - 0.75) - 0.01 * man;
      const thick = (0.011 + 0.007 * man) * (1 - 0.6 * max(0, bu - 0.4));
      col = mixed(col, brows, 0.92 * soft(max(abs(y - at) - thick, -bu * 0.2, (bu - 1) * 0.2), 0.012));
    }
    return col;
  };
}
