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
  const { cap, locks } = out, line = hairline(LINE), knot = [180, 27];
  const c = drawn(F, line, knot, full(0.09, 0.05, 0.02), { twist: -40 * part });
  sheet(F, cap, c.at, { across: detail > 0.6 ? 96 : 48, along: detail > 0.6 ? 34 : 12, tile: [6, 1], closed: true });
  strew(F, locks, c.at, { count: Math.round(130 * detail), long: [0.6, 1], from: [0, 0.3], width: [0.04, 0.08], up: [0.002, 0.007], sway: 0.006, segs: detail > 0.6 ? 12 : 7 });
  const k = (list) => curve(F, list.map(([az, el, l]) => [az * part, el, l]));
  const opt = { segs: detail > 0.6 ? 24 : 12, cols: detail > 0.6 ? 6 : 3, layers: Math.round(5 * detail) };
  // The fringe: three broad locks from the parting over the brow to the far temple.
  swatch(F, locks, k([[36, 52, 0.012], [14, 50, 0.085], [-14, 36, 0.085], [-36, 18, 0.06], [-45, -2, 0.045], [-47, -16, 0.035]]), { ...opt, width: 0.15, seed: 2 });
  swatch(F, locks, k([[35, 54, 0.015], [6, 53, 0.095], [-28, 43, 0.085], [-50, 24, 0.055], [-57, 4, 0.035]]), { ...opt, width: 0.15, seed: 3 });
  swatch(F, locks, k([[36, 50, 0.01], [18, 43, 0.06], [-8, 31, 0.058], [-28, 17, 0.05], [-36, 4, 0.04]]), { ...opt, width: 0.075, seed: 4 });
  // The other side of the parting: down past the far brow to the cheek.
  swatch(F, locks, k([[38, 53, 0.012], [48, 45, 0.07], [53, 24, 0.06], [53, 2, 0.045], [52, -18, 0.038], [50, -31, 0.03]]), { ...opt, width: 0.1, seed: 5 });
  swatch(F, locks, k([[37, 49, 0.01], [43, 38, 0.045], [47, 22, 0.042], [50, 6, 0.035]]), { ...opt, width: 0.055, layers: 2, seed: 6 });
  // Thin strands in front of the ears.
  for (const side of [1, -1]) {
    ribbon(F, locks, curve(F, [[64 * side, 22, 0.02], [70 * side, 4, 0.028], [72 * side, -14, 0.022], [69 * side, -30, 0.02]]), { width: 0.04, segs: opt.segs, cols: 3, window: [0.25, 0.5] });
  }
  const tie = F.on(180, 27, 0.04);
  const hang = curve(F, [{ p: tie }, { p: [0, tie[1] + 0.015, tie[2] - 0.1] }, { p: [0.005, tie[1] - 0.2, tie[2] - 0.14] }, { p: [0.012 * part, -0.3, -0.52] }, { p: [0.035 * part, -0.56, -0.43] }]);
  const thick = (t) => 0.035 + 0.07 * sin(PI * Math.min(1, t * 0.85 + 0.08)) ** 1.5 * (1 - 0.6 * t);
  tube(F, cap, hang, thick, { segs: detail > 0.6 ? 24 : 12, round: detail > 0.6 ? 16 : 8, tile: [1.5, 1] });
  const r = random(11), n = Math.round(22 * detail);
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * PI * 2 + r(), end = 0.8 + 0.2 * r();
    ribbon(F, locks, (s) => { const t = s * end, p = hang(t), w = thick(t) * (1.05 + 0.2 * s * r()); return [p[0] + cos(a) * w, p[1] + sin(a) * w * 0.5, p[2] + sin(a) * w * 0.8]; }, { width: 0.06, segs: opt.segs, cols: 3, window: [(i % 4) / 4, (i % 4) / 4 + 0.25], away: hang });
  }
  tube(F, out.tie, (t) => { const a = t * PI * 2; return [cos(a) * 0.045, tie[1] + sin(a) * 0.045, tie[2] - 0.045]; }, 0.016, { segs: 20, round: 6 });
}

/** A centre parting, two curtains over the temples, high volume and a coiled bun behind. */
export function bun(F, out, { detail = 1 }) {
  const { cap, locks } = out, line = hairline(LINE), at = [-0.13, 0.25, -0.52];
  const c = drawn(F, line, [183, 27], full(0.11, 0.055, 0.022));
  sheet(F, cap, c.at, { across: detail > 0.6 ? 96 : 48, along: detail > 0.6 ? 18 : 10, tile: [6, 1], closed: true });
  strew(F, locks, c.at, { count: Math.round(110 * detail), long: [0.55, 0.95], from: [0, 0.3], width: [0.04, 0.075], up: [0.002, 0.007], sway: 0.004, segs: detail > 0.6 ? 12 : 7 });
  const opt = { segs: detail > 0.6 ? 24 : 12, cols: detail > 0.6 ? 6 : 3, layers: Math.round(4 * detail) };
  for (const s of [1, -1]) {
    const k = (list) => curve(F, list.map(([az, el, l]) => [az * s, el, l]));
    swatch(F, locks, k([[1, 45, 0.012], [13, 45, 0.075], [28, 33, 0.07], [41, 17, 0.055], [47, -1, 0.04], [49, -14, 0.03]]), { ...opt, width: 0.125, seed: 3 + s });
    swatch(F, locks, k([[2, 51, 0.02], [24, 53, 0.1], [46, 37, 0.082], [57, 16, 0.055], [64, -2, 0.035]]), { ...opt, width: 0.14, seed: 7 + s });
    swatch(F, locks, k([[1, 64, 0.02], [35, 65, 0.11], [70, 48, 0.085], [104, 33, 0.06], [145, 28, 0.06]]), { ...opt, width: 0.16, seed: 13 + s });
    ribbon(F, locks, curve(F, [[68 * s, 14, 0.015], [73 * s, -4, 0.022], [72 * s, -20, 0.016]]), { width: 0.032, segs: 10, cols: 3, window: [0.5, 0.75] });
  }
  // The knot: a round core with one long coil wound round it.
  const core = (t) => [at[0], at[1], at[2] + 0.09 - 0.19 * t];
  tube(F, cap, core, (t) => 0.01 + 0.135 * sin(PI * (0.08 + 0.84 * t)) ** 0.75, { segs: 14, round: detail > 0.6 ? 28 : 14, tile: [3, 1] });
  const coil = (t) => {
    const a = t * PI * 2 * 2.6, r = 0.15 * (1 - t) + 0.02;
    return [at[0] + cos(a) * r, at[1] + sin(a) * r, at[2] - 0.02 - 0.1 * t ** 0.7];
  };
  tube(F, cap, coil, (t) => 0.052 * (1 - 0.45 * t), { segs: detail > 0.6 ? 72 : 30, round: detail > 0.6 ? 12 : 6, tile: [1, 3] });
  const r = random(23);
  for (let i = 0; i < Math.round(14 * detail); i += 1) {
    const a0 = r() * PI * 2, rad = 0.11 + 0.08 * r(), back = -0.01 - 0.07 * r();
    ribbon(F, locks, (s) => { const a = a0 + s * 3.2, k = rad * (1 - 0.25 * s); return [at[0] + cos(a) * k, at[1] + sin(a) * k, at[2] + back - 0.06 * s]; }, { width: 0.045, segs: 14, cols: 3, window: [(i % 4) / 4, (i % 4) / 4 + 0.25], away: () => at });
  }
}
