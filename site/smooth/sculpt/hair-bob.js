// Noor's side parted bob with pointed ends, and Ozren's short white hair swept to one side.
import { curve, surface, random, ORIGIN } from "./hair-flow.js";
import { sheet, ribbon } from "./hair-cards.js";
import { hairline, drawn, strew, swatch } from "./hair-base.js";

const { cos, sin, PI, min, max, abs } = Math;

/** The bob: every column falls from the parting or the crown to a hem below the chin. */
export function bob(F, out, { part = 1, detail = 1 }) {
  const { cap, locks } = out;
  // Under the hair a close cap, so no scalp shows between the curtains.
  const under = drawn(F, hairline([[0, 43], [30, 37], [50, 24], [68, 6], [100, -5], [135, -28], [180, -40]]), [160, 72], () => 0.022);
  sheet(F, cap, under.at, { across: 48, along: 10, tile: [1, 1], closed: true });
  const D = PI / 180;
  // Round the head from one front edge (az 50) by the back to the other (az 310).
  const column = (az) => {
    const front = max(0, cos(az * D)) ** 0.5, side = abs(sin(az * D));
    const top = az < 180 ? [az * 0.45 + 16, 64 + (az - 50) * 0.14] : [az + (360 - az) * 0.1, 80];
    const hem = -0.4 - 0.11 * front - 0.01 * side;
    // Fuller on the left of the picture than on the right.
    const ring = (wide, deep, y) => ({ p: [sin(az * D) * wide * (az < 180 ? 0.95 : 1.07) * part, y, cos(az * D) * deep - 0.055] });
    return [
      [top[0] * part, top[1], 0.028], [az * part, (top[1] + 40) / 2 - 4, 0.084], [az * part, 34, 0.085],
      ring(0.43, 0.475, -0.08), ring(0.402, 0.44, hem + 0.17), ring(0.325, 0.38 + 0.02 * front, hem + 0.045), ring(0.23 + 0.08 * front, 0.28 + 0.13 * front, hem),
    ];
  };
  const list = [62, 76, 92, 112, 135, 158, 180, 202, 225, 248, 268, 284, 298];
  const shell = surface(F, list.map(column));
  sheet(F, cap, shell, { across: detail > 0.6 ? 110 : 44, along: detail > 0.6 ? 26 : 12, tile: [1, 1] });
  strew(F, locks, shell, { count: Math.round(120 * detail), long: [0.55, 0.9], from: [0.02, 0.3], width: [0.035, 0.07], up: [0.004, 0.016], sway: 0.008, segs: detail > 0.6 ? 16 : 6 });
  // The inner side of the hair, seen from below the hem.
  sheet(F, cap, (u, t) => { const p = shell(u, 0.45 + 0.4 * t); return [p[0] * 0.93, p[1] + 0.004, (p[2] + 0.055) * 0.93 - 0.055]; }, { across: detail > 0.6 ? 60 : 24, along: detail > 0.6 ? 12 : 6, tile: [1, 1] });
  const k = (list2) => curve(F, list2.map((c) => (Array.isArray(c) ? [c[0] * part, c[1], c[2]] : { p: [c.p[0] * part, c.p[1], c.p[2]] })));
  const opt = { segs: detail > 0.6 ? 28 : 14, cols: detail > 0.6 ? 7 : 3, layers: Math.round(6 * detail) };
  // Front curtains, each ending in a point by the jaw.
  swatch(F, locks, k([[40, 56, 0.008], [-6, 56, 0.064], [-44, 40, 0.09], [-60, 10, 0.075], { p: [-0.385, -0.17, 0.15] }, { p: [-0.355, -0.36, 0.16] }, { p: [-0.29, -0.53, 0.19] }]), { ...opt, width: 0.15, seed: 31 });
  swatch(F, locks, k([[46, 58, 0.008], [58, 44, 0.085], [63, 16, 0.075], { p: [0.39, -0.06, 0.15] }, { p: [0.36, -0.32, 0.16] }, { p: [0.285, -0.53, 0.19] }]), { ...opt, width: 0.14, seed: 32 });
  // The fringe over the brow, in two sweeps.
  swatch(F, locks, k([[37, 50, 0.012], [14, 48, 0.064], [-14, 35, 0.082], [-34, 18, 0.062], [-43, -2, 0.048], [-46, -15, 0.04]]), { ...opt, width: 0.14, seed: 33 });
  swatch(F, locks, k([[37, 52, 0.008], [0, 53, 0.07], [-36, 37, 0.092], [-52, 16, 0.066], [-58, -4, 0.05], { p: [-0.385, -0.16, 0.21] }]), { ...opt, width: 0.13, seed: 34 });
  swatch(F, locks, k([[41, 50, 0.012], [46, 40, 0.06], [50, 22, 0.055], [56, 2, 0.05], { p: [0.375, -0.16, 0.21] }]), { ...opt, width: 0.085, layers: 3, seed: 35 });
  // A few stray hairs round the ends.
  const r = random(41);
  for (let i = 0; i < Math.round(16 * detail); i += 1) {
    const u = r(), dy = 0.02 + 0.05 * r();
    ribbon(F, locks, (s) => { const p = shell(u, 0.55 + 0.45 * s), o = 1 + 0.05 * s; return [p[0] * o, p[1] - dy * s * s, p[2] * o]; }, { width: 0.008, segs: 8, cols: 1, tip: 0.5, window: [0.3, 0.4] });
  }
}

/** Short white hair: close at the sides, a wave on top from one side of the brow to the other. */
export function swept(F, out, { detail = 1 }) {
  const { cap, locks } = out;
  const line = hairline([[0, 32], [18, 31], [36, 27], [48, 24], [58, 8], [68, -4], [76, -22], [82, 14], [100, 17], [118, 0], [140, -18], [180, -27]]);
  const lift = (az, el, t) => {
    const high = max(0, sin((el * PI) / 180)) ** 2.2, front = max(0, cos((az * PI) / 180));
    const right = 1 - 0.45 * max(0, sin((az * PI) / 180));
    return (0.018 + high * (0.02 + 0.012 * front)) * right * (0.6 + 0.4 * sin(PI * min(1, t * 1.1) * 0.9));
  };
  const c = drawn(F, line, [168, 34], lift);
  sheet(F, cap, c.at, { across: detail > 0.6 ? 96 : 36, along: detail > 0.6 ? 18 : 8, tile: [1, 1], closed: true });
  // Behind, the hair falls from the crown to a straight line at the nape.
  const back = surface(F, [104, 130, 156, 180, 204, 230, 256].map((az) => [[az * 0.25 + 100, 74, 0.014], [az, 52, 0.03], [az, 24, 0.038], [az, line(az) + 9, 0.035], [az, line(az) - 1, 0.006]]));
  sheet(F, cap, back, { across: detail > 0.6 ? 48 : 20, along: detail > 0.6 ? 22 : 9 });
  strew(F, locks, back, { count: Math.round(70 * detail), long: [0.4, 0.7], from: [0, 0.35], width: [0.035, 0.06], up: [0.003, 0.008], sway: 0.008, segs: detail > 0.6 ? 10 : 5 });
  strew(F, locks, c.at, { count: Math.round(240 * detail), long: [0.3, 0.55], from: [0, 0.45], width: [0.025, 0.05], up: [0.003, 0.009], sway: 0.008, segs: detail > 0.6 ? 9 : 5 });
  const opt = { segs: detail > 0.6 ? 20 : 10, cols: detail > 0.6 ? 6 : 3, layers: Math.round(5 * detail) };
  const k = (list) => curve(F, list);
  // The wave: up from the parting side and over to the other.
  swatch(F, locks, k([[-46, 33, 0.012], [-28, 45, 0.04], [2, 49, 0.045], [34, 46, 0.028], [60, 40, 0.035]]), { ...opt, width: 0.13, seed: 51 });
  swatch(F, locks, k([[-48, 30, 0.012], [-42, 49, 0.035], [-12, 60, 0.038], [30, 58, 0.025], [75, 52, 0.035]]), { ...opt, width: 0.14, seed: 52 });
  swatch(F, locks, k([[-38, 34, 0.008], [-14, 42, 0.05], [12, 41, 0.055], [36, 37, 0.04], [52, 28, 0.022]]), { ...opt, width: 0.085, seed: 53 });
  swatch(F, locks, k([[-52, 38, 0.012], [-62, 52, 0.04], [-90, 58, 0.04], [-140, 52, 0.035]]), { ...opt, width: 0.12, seed: 54 });
  // Sideburns running down into the beard.
  for (const s of [1, -1]) for (const [a, w] of [[69, 0.075], [75, 0.055]]) {
    ribbon(F, locks, curve(F, [[(a - 8) * s, 24, 0.02], [a * s, 6, 0.028], [(a + 2) * s, -12, 0.02], [(a + 1) * s, -30, 0.012]]), { width: w, segs: opt.segs, cols: 3, window: [0.5, 0.75], tip: 0.7 });
  }
}
