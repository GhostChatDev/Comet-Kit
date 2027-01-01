// Hair and beards of the medieval people, in shares of the head's height.
import { skin, whole } from "./kit.js";
import { lock, placer } from "./hero-head.js";
import { disc } from "./wear.js";

const MAN_CAP = [
  [[0, 0.79, 0.4], [0.09, 0.8, 0.39], [0.19, 0.78, 0.34], [0.275, 0.72, 0.22], [0.332, 0.6, 0.075], [0.345, 0.5, -0.11], [0.2, 0.34, -0.45], [0, 0.32, -0.5]],
  [[0, 0.93, 0.34], [0.09, 0.935, 0.33], [0.19, 0.91, 0.28], [0.285, 0.86, 0.16], [0.34, 0.77, 0.03], [0.355, 0.72, -0.15], [0.235, 0.62, -0.5], [0, 0.6, -0.55]],
  [[0, 1.05, 0.12], [0.08, 1.045, 0.12], [0.16, 1.02, 0.09], [0.22, 0.98, 0.03], [0.25, 0.95, -0.05], [0.24, 0.92, -0.19], [0.16, 0.9, -0.4], [0, 0.9, -0.45]],
  [[0, 1.075, -0.06], [0.03, 1.075, -0.07], [0.06, 1.07, -0.09], [0.08, 1.06, -0.11], [0.08, 1.055, -0.14], [0.07, 1.05, -0.17], [0.04, 1.045, -0.2], [0, 1.045, -0.21]],
];
const WOMAN_CAP = [
  [[0, 0.8, 0.392], [0.08, 0.8, 0.38], [0.21, 0.74, 0.31], [0.298, 0.6, 0.17], [0.322, 0.46, -0.02], [0.3, 0.3, -0.2], [0.18, 0.2, -0.44], [0, 0.18, -0.49]],
  [[0, 0.92, 0.33], [0.08, 0.92, 0.32], [0.2, 0.88, 0.25], [0.3, 0.76, 0.12], [0.345, 0.66, -0.04], [0.34, 0.58, -0.25], [0.22, 0.56, -0.52], [0, 0.56, -0.58]],
  [[0, 1.06, 0.16], [0.07, 1.06, 0.15], [0.17, 1.03, 0.1], [0.25, 0.96, 0.01], [0.275, 0.92, -0.09], [0.26, 0.92, -0.27], [0.16, 0.92, -0.48], [0, 0.92, -0.53]],
  [[0, 1.12, -0.08], [0.05, 1.12, -0.08], [0.1, 1.11, -0.1], [0.13, 1.1, -0.14], [0.13, 1.09, -0.2], [0.11, 1.08, -0.26], [0.06, 1.07, -0.32], [0, 1.07, -0.33]],
];
const put = (to, piece) => ({ ...piece, points: piece.points.map(to) });
export const cap = (H, rows = MAN_CAP, colour = "hair") => put(placer(H), skin(whole(rows), "head", { colour, flip: true, bottom: true }));
/** A lock and its twin on the other side. */
const both = (H, line, how = {}) => [1, -1].map((s) => lock(H, line.map(([x, ...rest]) => [s * x, ...rest]), how.side ? { ...how, side: [s * how.side[0], how.side[1], how.side[2]] } : how));
/** Long hair moves a little with the chest, low down. */
export const low = ([, y]) => { const k = Math.min(0.7, Math.max(0, (0.4 - y) * 1.0)); return k > 0.02 ? [["head", 1 - k], ["chest", k]] : [["head", 1]]; };

/** Short and swept to one side. */
export function short(H, { colour = "hair" } = {}) {
  const at = { colour };
  return [cap(H, MAN_CAP, colour), ...[[-0.2, 0.0, -0.02], [-0.07, 0.05, 0.04], [0.07, 0.06, 0.08], [0.2, 0.01, 0.08]].map(([x, lift, to]) => lock(H, [[x * 0.8, 0.98, -0.05, 0.1, 0.05], [x, 1.04 + lift, 0.18, 0.12, 0.075], [x + to * 0.7, 0.98 + lift, 0.38, 0.1, 0.07], [x + to * 1.4, 0.86 + lift, 0.45, 0.02, 0.015]], at)),
    ...both(H, [[0.2, 1.03, -0.02, 0.11, 0.04], [0.34, 0.86, -0.03, 0.13, 0.05], [0.37, 0.66, -0.06, 0.08, 0.04], [0.35, 0.5, -0.02, 0.02, 0.02]], { ...at, side: [0, 0, 1] }),
    ...[-0.14, 0.14].map((x) => lock(H, [[x * 0.6, 1.04, -0.14, 0.13, 0.05], [x, 0.93, -0.46, 0.15, 0.07], [x, 0.68, -0.56, 0.13, 0.05], [x * 0.8, 0.44, -0.5, 0.03, 0.02]], at))];
}
/** Falls to the shoulders from a parting. */
export function flowing(H, { colour = "hair", long = 0 } = {}) {
  const at = { colour, bone: low };
  return [cap(H, MAN_CAP, colour), ...both(H, [[0.03, 1.07, 0.16, 0.1, 0.05], [0.2, 0.99, 0.34, 0.13, 0.07], [0.34, 0.73, 0.25, 0.1, 0.06], [0.39, 0.4, 0.08, 0.11, 0.07], [0.38, 0.05 - long, 0.02, 0.09, 0.05], [0.42, -0.2 - long, 0.08, 0.015, 0.015]], at),
    ...both(H, [[0.1, 1.08, -0.08, 0.1, 0.06], [0.3, 0.95, -0.12, 0.15, 0.08], [0.4, 0.55, -0.2, 0.14, 0.08], [0.39, 0.1 - long, -0.3, 0.12, 0.07], [0.38, -0.25 - long, -0.3, 0.02, 0.02]], { ...at, side: [0, 0, 1] }),
    ...[-0.19, 0, 0.19].map((x, i) => lock(H, [[x * 0.6, 1.07, -0.2, 0.13, 0.06], [x, 0.9, -0.55, 0.16, 0.08], [x * 1.2, 0.45, -0.66, 0.14, 0.08], [x * 1.3, -0.05 - long, -0.62, 0.11, 0.06], [x * 1.3, -0.36 - long - (i % 2) * 0.08, -0.55, 0.02, 0.02]], at))];
}
/** A ring of hair round a bare crown. */
export function ring(H, { colour = "hair" } = {}) {
  const half = [[[0.3, 0.64, 0.24], [0.34, 0.62, 0.08], [0.35, 0.56, -0.12], [0.22, 0.42, -0.45], [0, 0.4, -0.5]], [[0.315, 0.8, 0.2], [0.355, 0.8, 0.06], [0.37, 0.78, -0.14], [0.245, 0.72, -0.51], [0, 0.72, -0.56]]];
  const loop = (h) => [...h, ...[...h].slice(0, 4).reverse().map(([x, y, z]) => [-x, y, z])];
  const rows = half.map(loop), inner = rows.map((row) => row.map(([x, y, z]) => [x * 0.86, y, (z + 0.03) * 0.86 - 0.03])), points = [...rows.flat(), ...inner.flat()], wide = rows[0].length, faces = [];
  for (let c = 0; c + 1 < wide; c += 1) for (const [a, b] of [[0, wide], [wide, 3 * wide], [3 * wide, 2 * wide], [2 * wide, 0]]) faces.push({ v: [a + c, b + c, b + c + 1, a + c + 1], c: colour });
  for (const c of [0, wide - 1]) faces.push({ v: c ? [c, wide + c, 3 * wide + c, 2 * wide + c] : [2 * wide, 3 * wide, wide, 0], c: colour });
  return [put(placer(H), { points, faces, bones: points.map(() => [["head", 1]]) })];
}
/** Tight curls: little knots all over the head. */
export function curls(H, { colour = "hair", rows = MAN_CAP, size = 1, lift = 0 } = {}) {
  const to = placer(H), list = [cap(H, rows, colour)];
  for (let i = 0; i < 30; i += 1) {
    const up = 1 - (i + 0.5) / 30, a = i * 2.39996, r = Math.sqrt(1 - up * up), d = [Math.cos(a) * r, up, Math.sin(a) * r], p = [d[0] * 0.33, 0.68 + lift + d[1] * 0.4, -0.08 + d[2] * 0.44];
    if (p[2] > 0.2 && p[1] < 0.84) continue;
    list.push(disc(to(p), [d[0], d[1] + 0.15, d[2]], [[0.026 * size, -0.01], [0.028 * size, 0.01], [0.014 * size, 0.024]], colour, "head", { n: 5 }));
  }
  return list;
}

/** A moustache, and `full`: a beard of `long` head heights; "stubble" is only the shell along the jaw. */
export function beard(H, { colour = "hair", style = "full", long = 0.4 } = {}) {
  const to = placer(H), share = ([, y]) => { const k = Math.min(0.45, Math.max(0, (-0.1 - y) * 0.9)); return k > 0.02 ? [["head", 1 - k], ["chest", k]] : [["head", 1]]; }, at = { colour, bone: share };
  const list = [...both(H, [[0.004, 0.268, 0.44, 0.03, 0.022], [0.075, 0.262, 0.41, 0.032, 0.024], [0.145, 0.2, 0.36, 0.026, 0.018], [0.18, 0.11, 0.33, 0.006, 0.006]], { ...at, side: [0, 1, 0] })];
  if (style === "moustache") return list;
  if (style === "goatee") return [...list, lock(H, [[0, 0.135, 0.405, 0.07, 0.02], [0, 0.03, 0.45, 0.095, 0.06], [0, -0.14, 0.47, 0.06, 0.04], [0, -0.14 - long * 0.5, 0.45, 0.008, 0.008]], at)];
  const shell = style === "short" ? 0 : long, drop = shell;
  const mass = skin(whole([[[0, 0.148, 0.412], [0.09, 0.152, 0.392], [0.19, 0.18, 0.3], [0.285, 0.32, 0.12], [0.2, 0.1, 0.06], [0, 0.05, 0.1]], [[0, -0.02, 0.49 + drop * 0.1], [0.11, 0.0, 0.44 + drop * 0.1], [0.22, 0.02, 0.31], [0.29, 0.09, 0.1], [0.17, -0.02, 0.1], [0, -0.03, 0.16]], [[0, -0.06 - drop * 0.55, 0.46 + drop * 0.3], [0.09, -0.05 - drop * 0.5, 0.44 + drop * 0.25], [0.17, -0.03 - drop * 0.4, 0.33 + drop * 0.15], [0.19, -0.03 - drop * 0.25, 0.16], [0.11, -0.05 - drop * 0.3, 0.2], [0, -0.05 - drop * 0.35, 0.24]], [[0, -0.07 - drop, 0.42 + drop * 0.42], [0.025, -0.07 - drop * 0.95, 0.42 + drop * 0.4], [0.045, -0.06 - drop * 0.85, 0.36 + drop * 0.34], [0.045, -0.06 - drop * 0.8, 0.3 + drop * 0.25], [0.025, -0.06 - drop * 0.82, 0.3 + drop * 0.2], [0, -0.06 - drop * 0.85, 0.3 + drop * 0.2]]]), share, { colour, flip: true, bottom: true, top: true });
  list.push(put(to, mass), ...both(H, [[0.315, 0.62, 0.09, 0.045, 0.02], [0.3, 0.38, 0.15, 0.085, 0.04], [0.26, 0.12, 0.26, 0.085, 0.045], [0.17, -0.08 - drop * 0.5, 0.36 + drop * 0.25, 0.015, 0.015]], { ...at, side: [0, 0, 1] }));
  return list;
}

// ---- Women ----
export const womanCap = (H, colour = "hair") => cap(H, WOMAN_CAP, colour);
/** The sweep over the brow from a parting, and a lock beside each cheek down to `down`. */
export function fringe(H, { colour = "hair", down = -0.1, side = 1, width = 1 } = {}) {
  const at = { colour, bone: low }, m = (line) => line.map(([x, ...rest]) => [side * x, ...rest]);
  return [lock(H, m([[-0.13, 1.03, 0.2, 0.05, 0.04], [-0.01, 0.99, 0.39, 0.13 * width, 0.075], [0.17, 0.84, 0.41, 0.14 * width, 0.085], [0.31, 0.6, 0.27, 0.1, 0.065], [0.35, 0.38, 0.15, 0.02, 0.02]]), at),
    lock(H, m([[-0.11, 1.05, 0.18, 0.05, 0.04], [-0.2, 0.96, 0.34, 0.1, 0.07], [-0.31, 0.74, 0.26, 0.1, 0.065], [-0.36, 0.48, 0.13, 0.02, 0.02]]), at),
    ...both(H, [[0.24, 0.86, 0.22, 0.05, 0.04], [0.345, 0.55, 0.14, 0.09, 0.065], [0.38, 0.22, 0.1, 0.08, 0.06], [0.37, down, 0.16, 0.012, 0.012]], { ...at, side: [0.6, 0, -0.8] }),
    ...both(H, [[0.06, 1.1, 0.0, 0.1, 0.05], [0.28, 0.98, -0.04, 0.16, 0.07], [0.37, 0.65, -0.1, 0.14, 0.06], [0.33, 0.36, -0.2, 0.05, 0.03]], { ...at, side: [0, 0, 1] })];
}
/** A thick braid from the nape: `over` brings it forward over that shoulder, else it hangs down the back. */
export function braid(H, { colour = "hair", tie = "cloth", over = 0 } = {}) {
  const to = placer(H), list = [], path = over ? [[0.14, 0.34, -0.4], [0.34, 0.05, -0.2], [0.44, -0.2, 0.1], [0.46, -0.52, 0.42], [0.42, -0.86, 0.54], [0.4, -1.16, 0.58], [0.38, -1.42, 0.6]].map(([x, y, z]) => [over * x, y, z]) : [[0, 0.4, -0.5], [0, 0.08, -0.6], [0, -0.24, -0.68], [0, -0.55, -0.74], [0, -0.86, -0.76], [0, -1.15, -0.76], [0, -1.42, -0.76]];
  const bone = (y) => { const k = Math.min(0.92, Math.max(0, (0.2 - y) * 0.9)); return k > 0.02 ? [["head", 1 - k], ["chest", k]] : [["head", 1]]; }, one = (p) => bone(p[1]);
  for (let i = 0; i + 1 < path.length; i += 1) {
    const [a, b] = [path[i], path[i + 1]], mid = a.map((v, k) => (v + b[k]) / 2), s = i % 2 ? 1 : -1, w = 0.13 - i * 0.012;
    list.push(lock(H, [[a[0] - s * 0.05, a[1] + 0.08, a[2], w * 0.55, w * 0.45], [mid[0] + s * 0.015, mid[1], mid[2], w, w * 0.72], [b[0] + s * 0.05, b[1] - 0.06, b[2], w * 0.35, w * 0.3]], { colour, bone: one }));
  }
  const end = path[path.length - 1], band = disc(to([end[0], end[1] - 0.04, end[2]]), [0, -1, 0], [[0.022, -0.012], [0.025, 0], [0.022, 0.014]], tie, "chest", { n: 6, up: [0, 0, 1] });
  return [...list, band, lock(H, [[end[0], end[1] - 0.08, end[2], 0.05, 0.04], [end[0], end[1] - 0.22, end[2], 0.085, 0.05], [end[0], end[1] - 0.42, end[2], 0.008, 0.008]], { colour, bone: () => [["chest", 0.92], ["head", 0.08]] })];
}
/** A round bun at the back of the head. */
export function bun(H, { colour = "hair", tie = null, y = 0.72, z = -0.6 } = {}) {
  const to = placer(H), list = [disc(to([0, y, z]), [0, 0.3, -1], [[0.045, -0.02], [0.062, 0.012], [0.055, 0.045], [0.028, 0.064]], colour, "head", { n: 8 })];
  if (tie) list.push(disc(to([0, y, z + 0.06]), [0, 0.3, -1], [[0.052, -0.012], [0.06, 0], [0.052, 0.012]], tie, "head", { n: 8 }));
  return list;
}
