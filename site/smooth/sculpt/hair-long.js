// Drawn back hair: Tamsin's tail with its side swept fringe, Ines's coiled bun and curtains.
import { curve, random } from "./hair-flow.js";
import { sheet, ribbon, tube } from "./hair-cards.js";
import { hairline, drawn, strew, swatch } from "./hair-base.js";

const { cos, sin, exp, PI, max, abs } = Math;

const LINE = [[0, 41], [22, 40], [40, 31], [52, 18], [62, -2], [72, -12], [80, 12], [100, 17], [118, 3], [135, -18], [180, -34]];
// Full over the crown, close at the nape and at the temples.
const full = (top, side, low) => (az, el, t) => {
  const high = max(0, sin((el * PI) / 180)), back = max(0, -cos((az * PI) / 180));
  const body = low + (side - low) * max(0, cos((el * PI) / 180)) + (top - low) * high ** 1.5;
  return body * (0.55 + 0.45 * sin(PI * Math.min(1, t * 1.15) * 0.9)) + 0.012 * back;
};

/** Side swept fringe from a parting at +x, loose strands at the ears, a tail tied behind. */
export function tail(F, out, { part = 1, detail = 1 }) {
  const { cap, locks } = out, line = hairline(LINE), knot = [180, 20];
  const c = drawn(F, line, knot, full(0.052, 0.042, 0.018), { twist: -12 * part });
  sheet(F, cap, c.at, { across: detail > 0.6 ? 96 : 36, along: detail > 0.6 ? 34 : 8, tile: [1, 1], closed: true });
  strew(F, locks, c.at, { count: Math.round(45 * detail), long: [0.75, 1], from: [0, 0.2], width: [0.03, 0.05], up: [0.005, 0.008], sway: 0, segs: detail > 0.6 ? 18 : 5 });
  const k = (list) => curve(F, list.map(([az, el, l]) => [az * part, el, l]));
  const opt = { segs: detail > 0.6 ? 24 : 12, cols: detail > 0.6 ? 6 : 3, layers: Math.round(5 * detail) };
  // The fringe: three broad locks from the parting over the brow to the far temple.
  swatch(F, locks, k([[36, 52, 0.012], [14, 50, 0.055], [-14, 36, 0.07], [-36, 18, 0.06], [-45, -2, 0.045], [-47, -16, 0.035]]), { ...opt, width: 0.15, seed: 2 });
  swatch(F, locks, k([[35, 54, 0.015], [6, 53, 0.06], [-28, 43, 0.065], [-50, 24, 0.055], [-57, 4, 0.035]]), { ...opt, width: 0.15, seed: 3 });
  swatch(F, locks, k([[36, 50, 0.01], [18, 43, 0.06], [-8, 31, 0.058], [-28, 17, 0.05], [-36, 4, 0.04]]), { ...opt, width: 0.075, seed: 4 });
  // The other side of the parting: down past the far brow to the cheek.
  swatch(F, locks, k([[38, 53, 0.012], [48, 45, 0.07], [53, 24, 0.06], [53, 2, 0.045], [52, -18, 0.038], [50, -31, 0.03]]), { ...opt, width: 0.1, seed: 5 });
  swatch(F, locks, k([[37, 49, 0.01], [43, 38, 0.045], [47, 22, 0.042], [50, 6, 0.035]]), { ...opt, width: 0.055, layers: 2, seed: 6 });
  // Thin strands in front of the ears.
  for (const side of [1, -1]) {
    ribbon(F, locks, curve(F, [[64 * side, 22, 0.02], [70 * side, 4, 0.028], [72 * side, -14, 0.022], [69 * side, -30, 0.02]]), { width: 0.04, segs: opt.segs, cols: 3, window: [0.25, 0.5] });
  }
  const tie = F.on(180, 20, 0.05);
  // Out and back from the tie, then down in a curl to the height of the chin.
  const hang = curve(F, [{ p: tie }, { p: [0, tie[1] + 0.01, tie[2] - 0.14] }, { p: [0.004, tie[1] - 0.13, tie[2] - 0.22] }, { p: [0.04 * part, -0.28, -0.63] }, { p: [0.11 * part, -0.52, -0.5] }]);
  const thick = (t) => 0.04 + 0.11 * sin(PI * Math.min(1, t * 0.82 + 0.07)) * (1 - 0.45 * t) - 0.03 * max(0, t - 0.85) / 0.15;
  tube(F, cap, hang, thick, { segs: detail > 0.6 ? 24 : 12, round: detail > 0.6 ? 16 : 8 });
  const r = random(11), n = Math.round(22 * detail);
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * PI * 2 + r(), end = 0.8 + 0.2 * r();
    ribbon(F, locks, (s) => { const t = s * end, p = hang(t), w = thick(t) * (1.05 + 0.2 * s * r()); return [p[0] + cos(a) * w, p[1] + sin(a) * w * 0.5, p[2] + sin(a) * w * 0.8]; }, { width: 0.06, segs: opt.segs, cols: 3, window: [(i % 4) / 4, (i % 4) / 4 + 0.25], away: hang });
  }
  tube(F, out.tie, (t) => { const a = t * PI * 2; return [cos(a) * 0.045, tie[1] + sin(a) * 0.045, tie[2] - 0.045]; }, 0.016, { segs: 20, round: 6 });
}

/** A centre parting, two curtains over the temples, high volume and a coiled bun behind. */
export function bun(F, out, { detail = 1 }) {
  const { cap, locks } = out, line = hairline(LINE), at = [-0.07, 0.28, -0.54];
  const even = full(0.07, 0.045, 0.02), c = drawn(F, line, [180, 34], (az, el, t) => even(az, el, t) * (1 - 0.45 * max(0, sin((az * PI) / 180))));
  sheet(F, cap, c.at, { across: detail > 0.6 ? 96 : 36, along: detail > 0.6 ? 18 : 8, tile: [1, 1], closed: true });
  strew(F, locks, c.at, { count: Math.round(110 * detail), long: [0.55, 0.95], from: [0, 0.3], width: [0.04, 0.075], up: [0.004, 0.009], sway: 0, segs: detail > 0.6 ? 16 : 5 });
  const opt = { segs: detail > 0.6 ? 24 : 12, cols: detail > 0.6 ? 6 : 3, layers: Math.round(4 * detail) };
  for (const s of [1, -1]) {
    // The curtain on the right of the picture lies closer than the other.
    const k = (list) => curve(F, list.map(([az, el, l]) => [az * s, el, s > 0 ? l * 0.68 : l]));
    swatch(F, locks, k([[1, 45, 0.012], [13, 45, 0.055], [28, 33, 0.07], [41, 17, 0.055], [47, -1, 0.04], [49, -14, 0.03]]), { ...opt, width: 0.125, seed: 3 + s });
    swatch(F, locks, k([[2, 51, 0.02], [24, 53, 0.062], [46, 37, 0.065], [57, 16, 0.055], [64, -2, 0.035]]), { ...opt, width: 0.14, seed: 7 + s });
    swatch(F, locks, k([[1, 64, 0.02], [35, 65, 0.07], [70, 48, 0.065], [104, 33, 0.06], [145, 28, 0.06]]), { ...opt, width: 0.16, seed: 13 + s });
    ribbon(F, locks, curve(F, [[68 * s, 14, 0.015], [73 * s, -4, 0.022], [72 * s, -20, 0.016]]), { width: 0.032, segs: 10, cols: 3, window: [0.5, 0.75] });
  }
  // The knot: a round doughnut of wound hair, high at the back, its hole looking back and up.
  const axis = [0, 0.42, -0.91], side = [1, 0, 0], up = [0, 0.91, 0.42];
  const ring = (rad, deep, turn = 0) => (t) => {
    const a = t * PI * 2 + turn;
    return [0, 1, 2].map((k) => at[k] + (side[k] * cos(a) + up[k] * sin(a)) * rad + axis[k] * deep);
  };
  const fine = detail > 0.6, n = fine ? 40 : 18;
  tube(F, cap, ring(0.115, 0.03), 0.086, { segs: n, round: fine ? 20 : 10 });
  tube(F, cap, ring(0.05, 0.035), 0.052, { segs: n >> 1, round: fine ? 12 : 8 });
  tube(F, cap, ring(0.13, -0.05), 0.05, { segs: n, round: fine ? 10 : 6 });
  const r = random(23);
  for (let i = 0; i < Math.round(36 * detail); i += 1) {
    // Loose turns of the winding, lying on the doughnut.
    const round = r() * PI * 2, tube0 = r() * PI - 0.2, rad = 0.115 + 0.092 * cos(tube0), deep = 0.03 + 0.092 * sin(tube0);
    const lane = (i % 4) / 4, path = ring(rad, deep, round), tilt = 0.02 * (r() - 0.5);
    ribbon(F, locks, (s) => { const p = path(s * 0.28); return [p[0], p[1] + tilt * s, p[2]]; }, { width: 0.04, segs: fine ? 12 : 6, cols: 3, window: [lane, lane + 0.25], away: () => at });
  }
}
