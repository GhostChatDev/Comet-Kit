// The colour, shine and fine relief of the skin, painted on the form: it follows the head,
// so there is no seam. Lengths are head units; x is mirrored.
import { eyeEdge, lipLine, browAt } from "./body-head.js";
import { noise, spot } from "./skin-noise.js";
import { creases, creaseAt } from "./skin-lines.js";
import { earRelief } from "./skin-ear.js";

const { abs, max, min, hypot, exp, sin } = Math;
const mixed = (a, b, t) => (t <= 0 ? a : a.map((v, i) => v + (b[i] - v) * min(1, t)));
const soft = (d, w) => min(1, max(0, 0.5 - d / w));
const blob = (x, y, cx, cy, rx, ry) => exp(-(((x - cx) / rx) ** 2) - ((y - cy) / ry) ** 2);
const tint = (c, r, g, b, k) => [c[0] + r * k, c[1] + g * k, c[2] + b * k];

export function skinPaint(field, look = {}, { brows: drawBrows = true, scalp = null } = {}) {
  const { centre: c, H, marks } = field, { eye, mouth, nose, man, old } = marks;
  const skin = look.skin || [210, 171, 138];
  const lips = look.lips || (man ? mixed(skin, [160, 76, 66], 0.55) : mixed(skin, [184, 78, 76], 0.7));
  const brow = mixed(look.brows || (look.hairColour || [84, 56, 40]).map((v) => v * 0.8), skin, 0.18);
  const list = creases(marks), mm = (v) => v / 1000;

  /** At a place in metres: { colour (sRGB), rough, bump (metres) }. */
  return (X, Y, Z, chart) => {
    const x = abs(X - c[0]) / H, y = (Y - c[1]) / H, z = (Z - c[2]) / H;
    const front = soft(0.1 - z, 0.12);
    let col = skin, rough = 0.52, bump = 0;
    // Broad blood and fat: yellow brow, red cheeks, nose and ears, a duller jaw on men.
    col = tint(col, 4, 3, -4, blob(x, y, 0, 0.2, 0.3, 0.13) * front);
    col = tint(col, 10, -7, -5, blob(x, y, 0.18, -0.135, 0.08, 0.055) * front * (0.9 - 0.2 * man));
    if (man) col = tint(col, 1, -1, -6, front);
    col = tint(col, 12, -8, -7, blob(x, y, 0, nose.y + 0.005, 0.055, 0.042) * soft(0.33 - z, 0.05) * (1 + 0.8 * old));
    col = tint(col, 9, -5, -4, blob(x, y, eye.x, eye.y + 0.035, 0.09, 0.028) * front);
    col = tint(col, -12, -10, -6, blob(x, y, eye.x - 0.035, eye.y - 0.045, 0.06, 0.028) * front * (0.35 + old));
    col = tint(col, 8, -8, -6, soft(0.365 - x, 0.03) * soft(abs(y + 0.055) - 0.13, 0.04) * soft(z + 0.02, 0.05));
    if (man) col = tint(col, -14, -8, -5, soft(y + 0.2, 0.1) * soft(-0.42 - y, 0.08) * front);
    if (chart === "ear") {
      const ear = earRelief(marks, y, z);
      bump += ear.h * H;
      // Light dies red in the hollows of an ear.
      col = [col[0] * (1 - 0.5 * ear.shade), col[1] * (1 - 0.68 * ear.shade), col[2] * (1 - 0.7 * ear.shade)];
    }
    // Mottle: nobody's skin is one colour.
    const m1 = noise(x * 34, y * 34, z * 34) - 0.5, m2 = noise(x * 80 + 7, y * 80, z * 80) - 0.5, m3 = noise(x * 15, y * 15 + 3, z * 15) - 0.5;
    col = tint(col, 9, 7, 6, m2 * (1 + 0.6 * old));
    col = tint(col, 10, -3, -2, m1 + 0.6 * m3);
    // Pores, 2 mm apart.
    const pore = spot(X * 470, Y * 470, Z * 470);
    const open = max(0, 1 - pore.d / 0.55);
    bump -= mm(0.035) * open * (1 + 0.6 * man);
    col = tint(col, -3, -3, -3, open * pore.r);
    bump += mm(0.022) * (noise(X * 900, Y * 900, Z * 900) - 0.5);
    if (look.freckles) {
      const where = blob(x, y, 0, -0.1, 0.1, 0.05) + blob(x, y, 0.16, -0.095, 0.09, 0.05);
      const f = spot(X * 300, Y * 300, Z * 300);
      if (f.r < 0.75 * where * front) col = mixed(col, [col[0] * 0.84, col[1] * 0.74, col[2] * 0.68], soft(f.d - 0.22, 0.36) * 0.22 * look.freckles);
    }
    // Stubble and the fade into cropped hair.
    if (look.stubble) {
      const jaw = soft(y - (mouth.y + 0.075 - 0.9 * max(0, 0.16 - x)), 0.06) * soft(-0.5 - y, 0.05) * soft(-0.02 - z, 0.08);
      const s = spot(X * 640, Y * 640, Z * 640);
      col = mixed(col, [124, 98, 86], look.stubble * jaw * (0.52 + 0.3 * soft(s.d - 0.4, 0.5)));
      bump += mm(0.05) * jaw * max(0, 1 - s.d / 0.5);
    }
    if (scalp) {
      const s = scalp(X, Y, Z);
      if (s && s.cover > 0) col = mixed(col, s.colour, s.cover * (0.75 + 0.5 * (noise(X * 700, Y * 700, Z * 700) - 0.5)));
    }
    const deep = z > 0.05 ? creaseAt(list, x, y) : 0;
    if (deep) { bump -= mm(1.1) * deep; col = tint(col, -22, -24, -20, deep * 0.75); }
    // Nostrils: a shade and a shallow dent under the tip.
    if (z > 0.3) {
      const n = soft(hypot((x - nose.w * 0.62) / (nose.w * 0.4 + 0.004), (y - nose.y + 0.05) / 0.014, (z - nose.z + 0.06) / 0.022) - 0.85, 0.5);
      col = mixed(col, [92, 40, 34], 0.8 * n);
    }
    // Lips: the upper one darker with a crisp edge, the lower one softer, a thin dark line between them
    // that runs on past the corners as a soft crease.
    const line = lipLine(marks, x), u = x / mouth.w;
    if (u < 1.2 && z > 0.24 && abs(y - line) < 0.12) {
      const bell = max(0, 1 - u * u * 0.85);
      const top = (mouth.lip * 1.0 + mouth.up) * bell ** 0.8 - 0.006 * max(0, 1 - x / (mouth.w * 0.25)), low = (mouth.lip * 1.3 + mouth.low) * bell;
      const d = max(y - line - top, line - low - y, x - mouth.w * 1.02);
      const up = y > line, on = soft(d, up ? 0.0055 : 0.01) * (man && !look.lips ? 0.75 : 1);
      if (on > 0) {
        col = mixed(col, up ? lips.map((v, i) => v * (i ? 0.72 : 0.78)) : lips, on);
        const ridge = noise(X * 1100, Y * 150, Z * 300) - 0.5;
        col = tint(col, 14, 10, 10, ridge * on * 0.8);
        if (!up) col = tint(col, 30, 22, 22, blob(x, y, 0.012, line - low * 0.55, mouth.w * 0.45, 0.011) * on);
        bump += mm(0.14) * ridge * on;
        rough = 0.52 - 0.08 * on;
      }
      col = mixed(col, [102, 38, 31], soft(max(abs(y - line) - 0.0036 * max(0.3, 1 - u * u), x - mouth.w * 1.01), 0.006));
      col = mixed(col, [124, 62, 52], 0.6 * soft(hypot(x - mouth.w * 1.02, y - line) - 0.004, 0.008));
      const past = (x - mouth.w) / (mouth.w * 0.2);
      if (past > 0 && past < 1) col = tint(col, -34, -36, -30, (1 - past) ** 1.5 * soft(abs(y - line - 0.02 * past * past * mouth.w) - 0.002, 0.008));
    }
    // Lids: the dark lash line above, the pink wet rim below.
    const eu = (x - eye.x) / eye.w;
    if (abs(eu) < 1.35 && z > 0.2 && abs(y - eye.y) < 0.09) {
      const [hi, lo] = eyeEdge(marks, max(-1, min(1, eu))), side = max(0, abs(eu) - 1) * eye.w;
      // The line thins away to nothing at the nose: a stroke past that corner reads as a speck.
      const thick = (man ? 0.0045 : 0.0078) * min(1, max(0, (eu + 1) * 0.7));
      // Past the outer corner the women's line runs on and up, as lashes do.
      const wing = man ? 0 : max(0, eu - 0.8) * 0.02;
      col = mixed(col, [44, 24, 20], soft(max(abs(y - hi - thick * 0.7 - wing) - thick, -eu - 0.9, eu - (man ? 1.04 : 1.2)), 0.005) * min(1, max(0, (eu + 0.95) * 1.6)));
      col = mixed(col, [208, 156, 146], 0.55 * soft(max(hypot(y - lo + 0.002, side) - 0.0035, -eu - 0.85, eu - 0.95), 0.004));
      col = mixed(col, [112, 66, 54], (man ? 0.35 : 0.5) * soft(max(abs(y - lo + 0.01) - 0.003, -eu - 0.7, eu - 0.95), 0.006));
      // The fold of the upper lid.
      col = tint(col, -14, -14, -12, blob(y, 0, hi + 0.023, 0, 0.004, 1) * soft(abs(eu) - 1.05, 0.3));
    }
    // Brows as many short hairs, leaning up at the nose and flat at the tail.
    const [from, to] = marks.brow ? [marks.brow[0][0], marks.brow[marks.brow.length - 1][0]] : [0.045, 0.252], bu = (x - from) / (to - from);
    // Under the brow cards lies a soft solid brow, so no skin shows between the hairs.
    if (!drawBrows && bu > -0.15 && bu < 1.15 && z > 0.18) {
      const [, at, drawn] = browAt(marks, max(0, min(1, bu)));
      const half = drawn ? drawn * 0.72 : (0.0095 + 0.0075 * man) * (1 - 0.6 * max(0, bu - 0.45));
      const body = soft(max(abs(y - at) - half, -bu * 0.2, (bu - 1) * 0.2), 0.011);
      if (body > 0) col = mixed(col, brow, 0.82 * body);
    }
    if (drawBrows && bu > -0.12 && bu < 1.1 && z > 0.18) {
      const at = browAt(marks, max(0, min(1, bu)))[1];
      const thick = (0.0125 + 0.0075 * man) * (1 - 0.65 * max(0, bu - 0.45));
      const body = soft(max(abs(y - at) - thick, -bu * 0.2, (bu - 1) * 0.2), 0.012);
      if (body > 0) {
        const lean = 1.3 * max(0, 1 - bu * 1.3);
        const hair = noise((x - (y - at) * lean) * 260, (y - at + x * 0.25) * 60, z * 40);
        col = mixed(col, brow, body * min(1, 0.45 + 1.1 * hair));
        col = tint(col, 30, 24, 20, body * max(0, hair - 0.68));
        bump += mm(0.35) * body * hair;
        rough = 0.75;
      }
    }
    return { colour: col.map((v) => max(0, min(255, v))), rough, bump };
  };
}
