// Hair, beards and glasses of today, in shares of the head's height as in hero-head.js.
import { skin, whole } from "./kit.js";
import { lock, placer } from "./hero-head.js";
import { tube } from "./modern-wear.js";

// Caps: half rows from the hairline to the top, the man's and the woman's skull.
const CAP_M = [
  [[0, 0.8, 0.412], [0.09, 0.81, 0.4], [0.19, 0.79, 0.35], [0.278, 0.73, 0.23], [0.335, 0.6, 0.08], [0.348, 0.5, -0.11], [0.2, 0.34, -0.47], [0, 0.32, -0.52]],
  [[0, 0.95, 0.34], [0.09, 0.95, 0.33], [0.19, 0.92, 0.28], [0.29, 0.87, 0.16], [0.345, 0.78, 0.03], [0.36, 0.72, -0.15], [0.235, 0.62, -0.52], [0, 0.6, -0.57]],
  [[0, 1.06, 0.12], [0.08, 1.055, 0.12], [0.16, 1.03, 0.09], [0.23, 0.99, 0.03], [0.26, 0.96, -0.05], [0.25, 0.93, -0.2], [0.165, 0.91, -0.43], [0, 0.91, -0.48]],
  [[0, 1.085, -0.06], [0.03, 1.085, -0.07], [0.06, 1.08, -0.09], [0.08, 1.07, -0.11], [0.08, 1.065, -0.14], [0.07, 1.06, -0.17], [0.04, 1.055, -0.2], [0, 1.055, -0.21]],
];
const CAP_W = [
  [[0, 0.81, 0.4], [0.08, 0.81, 0.388], [0.2, 0.76, 0.32], [0.295, 0.63, 0.18], [0.325, 0.48, -0.01], [0.31, 0.32, -0.2], [0.18, 0.2, -0.45], [0, 0.18, -0.5]],
  [[0, 0.93, 0.34], [0.08, 0.93, 0.33], [0.2, 0.89, 0.26], [0.3, 0.77, 0.13], [0.345, 0.66, -0.04], [0.34, 0.58, -0.25], [0.22, 0.56, -0.52], [0, 0.56, -0.58]],
  [[0, 1.05, 0.16], [0.07, 1.05, 0.15], [0.17, 1.02, 0.1], [0.25, 0.96, 0.01], [0.275, 0.92, -0.09], [0.26, 0.92, -0.27], [0.16, 0.92, -0.48], [0, 0.92, -0.53]],
  [[0, 1.11, -0.08], [0.05, 1.11, -0.08], [0.1, 1.1, -0.1], [0.13, 1.09, -0.14], [0.13, 1.08, -0.2], [0.11, 1.07, -0.26], [0.06, 1.06, -0.32], [0, 1.06, -0.33]],
];
const HEAD = [["head", 1]];
const placed = (p, piece) => ({ ...piece, points: piece.points.map(placer(p.H)), bones: piece.points.map(() => HEAD) });
/** The close cap under all hair. puff: how far it stands off; low: cut off below this height at the back. */
export function cap(p, { puff = 1, low = 0, colour = "hair" } = {}) {
  const rows = whole((p.woman ? CAP_W : CAP_M).map((half) => half.map(([x, y, z]) => [x * puff, Math.max(low && z < -0.3 ? low : -1, y > 0.7 ? 0.7 + (y - 0.7) * puff : y), z * (z < 0 ? puff : 1)])));
  p.put(placed(p, skin(rows, "head", { colour, flip: true, bottom: true })));
}
/** A lump of hair: a twenty-sided stone. */
export function lump(p, at, [a, b, c], { colour = "hair", turn = 0 } = {}) {
  const g = 1.618, k = 1 / 1.902, raw = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]];
  const faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const s = Math.sin(turn), cs = Math.cos(turn), points = raw.map(([x, y, z]) => { const X = x * cs - y * s, Y = x * s + y * cs; return [at[0] + X * k * a, at[1] + Y * k * b, at[2] + z * k * c]; });
  p.put(placed(p, { points, faces: faces.map((v) => ({ v, c: colour })) }));
}
const locks = (p, lines, how = {}) => lines.forEach((line) => p.put(lock(p.H, line, how)));
const both = (line) => [1, -1].map((s) => line.map(([x, ...r]) => [s * x, ...r]));

/** Short cuts for men: "crop", "part" (swept to one side), "quiff" (up at the front), "hat" (close, under a hat). */
export function shortHair(p, kind = "crop") {
  cap(p); // "hat" has nothing on top.
  if (kind === "crop") for (const [x, w] of [[-0.19, 0.075], [-0.07, 0.085], [0.06, 0.085], [0.18, 0.075]]) locks(p, [[[x, 1.0, 0.12, w, 0.04], [x * 1.05, 0.955, 0.33, w, 0.05], [x * 1.08 + 0.02, 0.83, 0.43, w * 0.35, 0.02]]]);
  if (kind === "part") locks(p, [
    [[-0.17, 1.0, 0.1, 0.06, 0.035], [-0.06, 1.015, 0.3, 0.1, 0.06], [0.14, 0.945, 0.42, 0.11, 0.06], [0.3, 0.79, 0.34, 0.03, 0.025]],
    [[-0.16, 1.03, -0.08, 0.07, 0.035], [0.0, 1.075, 0.08, 0.13, 0.05], [0.22, 1.0, 0.18, 0.12, 0.05], [0.37, 0.78, 0.14, 0.03, 0.03]],
    [[-0.14, 1.03, -0.22, 0.07, 0.035], [0.02, 1.065, -0.18, 0.13, 0.045], [0.22, 0.99, -0.14, 0.12, 0.06], [0.34, 0.8, -0.14, 0.04, 0.03]],
    [[-0.2, 1.0, 0.16, 0.05, 0.04], [-0.29, 0.93, 0.25, 0.08, 0.05], [-0.34, 0.74, 0.17, 0.03, 0.03]],
  ]);
  if (kind === "quiff") for (const [x, w, up] of [[-0.19, 0.085, 0], [-0.065, 0.1, 0.06], [0.07, 0.1, 0.07], [0.19, 0.08, 0.01]]) locks(p, [[[x * 0.8, 1.0, -0.12, w, 0.04], [x, 1.07 + up, 0.12, w * 1.1, 0.07], [x * 1.05, 1.08 + up, 0.36, w, 0.08], [x, 0.93 + up * 0.6, 0.47, w * 0.35, 0.03]]]);
  // Sideburns.
  for (const line of both([[0.335, 0.66, 0.1, 0.035, 0.015], [0.333, 0.5, 0.09, 0.03, 0.018], [0.318, 0.38, 0.08, 0.012, 0.01]])) locks(p, [line], { side: [0, 0, 1] });
}
/** Tight curls in lumps: high is how much stands on top. */
export function curls(p, { high = 1, size = 1 } = {}) {
  cap(p);
  const R = 0.125 * size, ring = [[0, 0.97, 0.3], [0.18, 0.93, 0.26], [0.29, 0.83, 0.12], [0.33, 0.73, -0.08], [0.31, 0.63, -0.3], [0.17, 0.56, -0.47], [0, 0.55, -0.52]];
  ring.forEach(([x, y, z], i) => { for (const s of x ? [1, -1] : [1]) lump(p, [s * x, y + 0.01 * (high - 1), z], [R, R * 0.9, R], { turn: i * s }); });
  [[0, 1.06, 0.14], [0.17, 1.02, 0.05], [0.23, 0.94, -0.18], [0, 1.07, -0.1], [0.13, 1.02, -0.3], [0, 0.92, -0.44], [0.19, 0.76, -0.44], [0, 0.73, -0.53]].forEach(([x, y, z], i) => { for (const s of x ? [1, -1] : [1]) lump(p, [s * x, y + 0.06 * (high - 1) * (y > 0.9 ? 1 : 0), z], [R * 1.08, R, R * 1.08], { turn: i * 1.7 * s }); });
}
/** A woman's swept front: two big locks from a parting on her right. */
export function sweep(p, { long = false } = {}) {
  locks(p, [
    [[-0.13, 1.03, 0.2, 0.05, 0.04], [-0.01, 0.98, 0.38, 0.14, 0.075], [0.18, 0.82, 0.41, 0.14, 0.08], [0.31, 0.63, 0.28, 0.09, 0.055], [0.345, 0.47, 0.17, 0.02, 0.02]],
    [[-0.11, 1.07, 0.04, 0.06, 0.04], [0.07, 1.09, 0.22, 0.15, 0.07], [0.27, 0.93, 0.22, 0.14, 0.07], [0.37, 0.7, 0.07, 0.09, 0.06], [0.375, 0.52, 0.0, 0.02, 0.02]],
    [[-0.11, 1.05, 0.18, 0.05, 0.04], [-0.21, 0.95, 0.31, 0.1, 0.065], [-0.31, 0.74, 0.25, 0.1, 0.06], [-0.35, 0.52, 0.13, 0.02, 0.02]],
  ]);
  if (long) for (const [s, w] of [[-1, 0.11], [1, 0.11]]) locks(p, [[[s * 0.26, 0.86, 0.2, 0.06, 0.04], [s * 0.35, 0.5, 0.13, w, 0.075], [s * 0.39, 0.12, 0.12, w, 0.07], [s * 0.33, -0.16, 0.2, 0.02, 0.02]]], { side: [s * 0.6, 0, -0.8] });
}
const sides = (p) => { for (const line of [[[0.27, 0.82, 0.16, 0.07, 0.04], [0.34, 0.83, -0.08, 0.15, 0.055], [0.27, 0.87, -0.32, 0.13, 0.055], [0.07, 0.9, -0.5, 0.06, 0.04]], [[0.31, 0.6, 0.0, 0.07, 0.04], [0.35, 0.6, -0.2, 0.15, 0.055], [0.26, 0.66, -0.43, 0.14, 0.06], [0.06, 0.74, -0.54, 0.06, 0.04]]]) for (const s of [1, -1]) locks(p, [line.map(([x, ...r]) => [s * x, ...r])], { side: [0, 1, 0.2] }); };
/** A knot of hair high at the back. */
export function bun(p, { y = 0.84, z = -0.62, size = 1 } = {}) {
  cap(p); sweep(p); sides(p);
  lump(p, [0, y, z], [0.24 * size, 0.23 * size, 0.2 * size]); lump(p, [0.04, y + 0.07, z - 0.1], [0.16 * size, 0.15 * size, 0.14 * size], { turn: 0.6 });
  p.put(placed(p, turnRing([0, y - 0.04, z + 0.12], 0.14 * size, "dark")));
}
const turnRing = ([x, y, z], r, colour) => skin([0.05, -0.05].map((d) => Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * 2 * Math.PI; return [x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8 + d * 0.4, z + Math.sin(a) * r * 0.5 - d]; })), "head", { colour });
/** A high tail that falls behind; tie: its band's colour. */
export function ponytail(p, { tie = "dark", end = -0.2, hat = false } = {}) {
  cap(p); if (!hat) { sweep(p); sides(p); }
  p.put(placed(p, turnRing([0, 0.88, -0.56], 0.13, tie)));
  const soft = (_, r) => { const k = [0, 0, 0.1, 0.35, 0.5][r]; return k ? [["head", 1 - k], ["chest", k]] : HEAD; };
  for (const [x, w, low, back] of [[0, 0.17, end, 0], [0.13, 0.12, end + 0.2, -0.05], [-0.13, 0.12, end + 0.3, -0.04]]) p.put(lock(p.H, [[x * 0.3, 0.9, -0.55, 0.07, 0.07], [x, 1.02, -0.74 - back, w, 0.13], [x * 1.3, 0.68, -0.86 - back, w, 0.12], [x * 1.3, 0.28, -0.8 - back, w * 0.75, 0.09], [x, low, -0.72, 0.012, 0.012]], { bone: soft }));
}
/** A bob to the chin, the ends turned in. */
export function bob(p) {
  cap(p); sweep(p);
  for (const s of [1, -1]) for (const [z, w, low] of [[0.08, 0.12, 0.02], [-0.16, 0.15, 0.0], [-0.38, 0.15, 0.04]]) locks(p, [[[s * 0.22, 0.98, z, w * 0.7, 0.04], [s * 0.38, 0.68, z, w, 0.085], [s * 0.41, 0.3, z, w, 0.09], [s * 0.3, low, z + 0.05, w * 0.6, 0.04]]], { side: [0, 0, 1] });
  for (const x of [-0.16, 0, 0.16]) locks(p, [[[x * 0.8, 0.98, -0.4, 0.1, 0.05], [x * 1.3, 0.62, -0.62, 0.14, 0.09], [x * 1.3, 0.24, -0.56, 0.13, 0.08], [x, 0.03, -0.38, 0.06, 0.03]]]);
}
/** Beards: "full", "short" (close to the jaw), "moustache". */
export function beard(p, kind = "short", colour = "hair") {
  const low = kind === "full" ? 0.14 : 0;
  if (kind !== "moustache") {
    const rows = [[[0, 0.1, 0.425], [0.09, 0.1, 0.4], [0.17, 0.14, 0.315], [0.262, 0.23, 0.155], [0.318, 0.36, 0.025], [0.33, 0.5, 0.04]], [[0, -0.04 - low, 0.45 + low * 0.4], [0.095, -0.035 - low, 0.41 + low * 0.3], [0.19, 0.02 - low, 0.29], [0.262, 0.1 - low * 0.5, 0.12], [0.295, 0.22, -0.04], [0.332, 0.5, -0.02]], [[0, -0.05 - low, 0.3], [0.08, -0.045 - low, 0.27], [0.15, 0.0 - low * 0.6, 0.17], [0.2, 0.06, 0.05], [0.25, 0.18, -0.06], [0.32, 0.46, -0.03]]];
    for (const s of [1, -1]) p.put(placed(p, skin(rows.map((r) => r.map(([x, y, z]) => [s * x, y, z])), "head", { closed: false, colour, flip: s > 0 })));
  }
  for (const line of both([[0.004, 0.278, 0.435, 0.03, 0.022], [0.075, 0.262, 0.405, 0.03, 0.022], [0.14, 0.2, 0.352, 0.024, 0.016], [0.165, 0.12, 0.33, 0.01, 0.008]])) locks(p, [line], { side: [0, 1, 0], colour });
}
/** Glasses: two frames, a bridge and the sides to the ears. */
export function glasses(p, colour = "dark", { round = false } = {}) {
  const to = placer(p.H), y = p.woman ? 0.458 : 0.497, z = 0.462, x = 0.15, a = 0.092, b = p.woman ? 0.076 : 0.066;
  for (const s of [1, -1]) {
    const loop = (round ? [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [Math.cos((i / 8) * 2 * Math.PI + 0.39), Math.sin((i / 8) * 2 * Math.PI + 0.39)]) : [[1, 0.55], [0.7, 1], [-0.7, 1], [-1, 0.55], [-0.9, -0.7], [-0.55, -1], [0.55, -1], [0.9, -0.7]]).map(([u, v]) => to([s * (x + u * a), y + v * b, z - Math.max(0, u) * 0.035]));
    p.put(tube([...loop, loop[0]], 0.0034, colour, "head", { n: 4, cap: false }));
    p.put(tube([[x + a, y + 0.02, z - 0.04], [0.34, 0.52, 0.18], [0.35, 0.53, -0.02], [0.34, 0.45, -0.08]].map(([u, v, w]) => to([s * u, v, w])), 0.0028, colour, "head", { n: 3 }));
  }
  p.put(tube([[-x + a, y + 0.025, z], [0, y + 0.045, z + 0.008], [x - a, y + 0.025, z]].map(to), 0.003, colour, "head", { n: 4 }));
}
