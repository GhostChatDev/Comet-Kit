// Hats, helms, hoods and crowns, in shares of the head's height.
import { skin, slab, whole } from "./kit.js";
import { placer, lock } from "./hero-head.js";
import { disc } from "./wear.js";
import { headLoft } from "./medieval-kit.js";

const inHead = (H, piece) => { const to = placer(H); return { ...piece, points: piece.points.map(to), bones: piece.points.map(() => [["head", 1]]) }; };

/** A hood: a thick sheet round the head, open at the face, with a point behind. `wide` makes room for hair. */
export function hood(H, { colour, edge = colour, lining = colour, wide = 1, down = -0.1 } = {}) {
  // Rows from the neck to the crown, each from the front edge to the middle of the back.
  const HALF = [
    [[0.11, down, 0.3], [0.33, down, 0.16], [0.42, down + 0.03, -0.1], [0.36, down + 0.02, -0.46], [0, down, -0.6]],
    [[0.3, 0.14, 0.4], [0.415, 0.2, 0.2], [0.43, 0.24, -0.1], [0.36, 0.24, -0.5], [0, 0.22, -0.66]],
    [[0.37, 0.55, 0.46], [0.45, 0.58, 0.22], [0.47, 0.6, -0.12], [0.37, 0.56, -0.56], [0, 0.54, -0.72]],
    [[0.31, 0.87, 0.5], [0.4, 0.9, 0.24], [0.42, 0.89, -0.12], [0.31, 0.82, -0.56], [0, 0.78, -0.74]],
    [[0.17, 1.06, 0.48], [0.26, 1.1, 0.21], [0.27, 1.07, -0.15], [0.19, 0.98, -0.52], [0, 0.93, -0.69]],
    [[0, 1.13, 0.47], [0, 1.2, 0.18], [0, 1.17, -0.18], [0, 1.06, -0.5], [0, 0.86, -0.86]],
  ].map((row) => row.map(([x, y, z]) => [x * wide, y, z]));
  const rows = HALF.map((row) => [...row, ...row.slice(0, 4).reverse().map(([x, y, z]) => [-x, y, z])]);
  const inner = rows.map((row) => row.map(([x, y, z]) => [x * 0.9, y < 0.2 ? y : 0.55 + (y - 0.55) * 0.9, (z + 0.06) * 0.92 - 0.06]));
  return [inHead(H, slab(rows, inner, "head", { colour: (r, c) => (c === 0 || c === 7 ? edge : colour), lining }))];
}
/** A tall pointed hat with a wide brim, its tip bent back. */
export function pointed(H, { colour, band, buckle, tall = 1 } = {}) {
  const brim = headLoft(H, [[0.82, 0.72, 0.76, -0.1], [0.875, 0.73, 0.77, -0.1], [0.93, 0.38, 0.46, -0.07], [0.86, 0.38, 0.46, -0.07]], { colour, n: 12, top: false, bottom: false });
  const rows = [[0.88, 0.385, 0.465, -0.07], [1.02, 0.34, 0.42, -0.08], [1.03, 0.33, 0.41, -0.08], [1.34 * tall, 0.22, 0.27, -0.13], [1.66 * tall, 0.13, 0.16, -0.22], [1.9 * tall, 0.07, 0.085, -0.42], [1.92 * tall, 0.012, 0.015, -0.66]];
  const list = [brim, headLoft(H, rows, { colour: (r) => (r === 0 ? band : colour), n: 10 })];
  if (buckle) list.push(disc(placer(H)([0, 0.955, 0.385]), [0, 0.15, 1], [[0.022, -0.008], [0.026, 0.006], [0.012, 0.012]], buckle, "head", { n: 4 }));
  return list;
}
/** A crown: a band with points, gems on the front points. */
export function crown(H, { colour, gem, points = 8, tall = 0.24, y = 0.9, wide = 0.345, deep = 0.435, z = -0.05 }) {
  const n = points * 2, ring = (h, k, lift = false) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI; return [Math.sin(a) * wide * k, y + h + (lift && i % 2 === 0 ? tall : 0), z + Math.cos(a) * deep * k]; });
  const list = [inHead(H, skin([ring(-0.02, 0.97), ring(-0.02, 1.05), ring(0.1, 1.07), ring(0.13, 1.09, true), ring(0.13, 1.02, true), ring(0.09, 0.97)], "head", { colour }))];
  for (const k of [-1, 0, 1]) { const a = (k * 2 * Math.PI) / points; list.push(disc(placer(H)([Math.sin(a) * wide * 1.09, y + 0.055, z + Math.cos(a) * deep * 1.09]), [Math.sin(a), 0, Math.cos(a)], [[0.012, -0.004], [0.015, 0.006], [0.006, 0.014]], gem, "head", { n: 4 })); }
  return list;
}
/** A wide straw hat. */
export function straw(H, { colour, band }) {
  return [headLoft(H, [[0.8, 0.66, 0.74, -0.04], [0.85, 0.67, 0.75, -0.04], [0.95, 0.39, 0.5, -0.04], [0.86, 0.39, 0.5, -0.04]], { colour, n: 12, top: false, bottom: false }), headLoft(H, [[0.88, 0.385, 0.495, -0.04], [1.02, 0.36, 0.47, -0.04], [1.18, 0.31, 0.41, -0.04], [1.24, 0.19, 0.26, -0.04]], { colour: (r) => (r === 0 ? band : colour), n: 10 })];
}
/** A helmet with a brim all round, as a guard wears it. */
export function kettle(H, { colour, rim }) {
  return [headLoft(H, [[0.7, 0.55, 0.66, -0.05], [0.725, 0.57, 0.68, -0.05], [0.86, 0.39, 0.51, -0.05], [0.78, 0.38, 0.5, -0.05]], { colour: rim, n: 12, top: false, bottom: false }), headLoft(H, [[0.8, 0.39, 0.51, -0.05], [0.86, 0.395, 0.515, -0.05], [1.04, 0.35, 0.46, -0.06], [1.17, 0.24, 0.32, -0.07], [1.23, 0.08, 0.1, -0.07]], { colour: (r) => (r === 0 ? rim : colour), n: 10 }),
    inHead(H, skin([[[-0.02, 1.2, 0.2], [0, 1.25, 0.2], [0.02, 1.2, 0.2]], [[-0.02, 1.24, -0.06], [0, 1.31, -0.07], [0.02, 1.24, -0.06]], [[-0.02, 1.17, -0.32], [0, 1.22, -0.34], [0.02, 1.17, -0.32]]], "head", { colour: rim, top: true, bottom: true }))];
}
/** A knight's open helmet: skull, cheek and neck guard, the visor lifted over the brow, a crest of plumes. */
export function helm(H, { colour, dark, trim, plume }) {
  const HALF = [
    [[0.19, -0.04, 0.3], [0.36, -0.02, 0.12], [0.42, 0.0, -0.14], [0.34, -0.02, -0.46], [0, -0.04, -0.6]],
    [[0.27, 0.22, 0.34], [0.37, 0.24, 0.17], [0.4, 0.26, -0.12], [0.32, 0.26, -0.48], [0, 0.24, -0.6]],
    [[0.32, 0.5, 0.36], [0.39, 0.5, 0.2], [0.41, 0.52, -0.1], [0.33, 0.54, -0.5], [0, 0.54, -0.62]],
    [[0.3, 0.76, 0.43], [0.4, 0.76, 0.22], [0.42, 0.76, -0.1], [0.33, 0.76, -0.52], [0, 0.76, -0.63]],
  ];
  const sides = HALF.map((row) => [...row, ...row.slice(0, 4).reverse().map(([x, y, z]) => [-x, y, z])]), inner = sides.map((row) => row.map(([x, y, z]) => [x * 0.9, y, (z + 0.06) * 0.9 - 0.06]));
  const list = [inHead(H, slab(sides, inner, "head", { colour: (r, c) => (r === 0 ? dark : colour), lining: dark }))];
  list.push(headLoft(H, [[0.73, 0.43, 0.54, -0.07], [0.8, 0.44, 0.555, -0.07], [0.95, 0.39, 0.5, -0.07], [1.11, 0.28, 0.37, -0.08], [1.2, 0.1, 0.14, -0.09]], { colour: (r) => (r === 0 ? trim : colour), n: 10, turn: 0 }));
  // The visor, up on the brow.
  list.push(headLoft(H, [[0.82, 0.3, 0.1, 0.45], [0.93, 0.34, 0.14, 0.44], [1.04, 0.26, 0.12, 0.38], [1.1, 0.08, 0.04, 0.32]], { colour, n: 8 }), headLoft(H, [[0.915, 0.35, 0.15, 0.44], [0.95, 0.35, 0.15, 0.44]], { colour: dark, n: 8 }));
  for (const s of [1, -1]) list.push(disc(placer(H)([s * 0.43, 0.76, 0.14]), [s, 0, 0.1], [[0.024, -0.01], [0.027, 0.006], [0.012, 0.018]], trim, "head", { n: 6 }));
  // Plumes that stand up and fall back.
  for (const [x, lift, w] of [[0, 0.1, 0.13], [-0.07, 0, 0.1], [0.07, 0, 0.1]]) list.push(lock(H, [[x * 0.4, 1.14, 0.02, 0.05, 0.05], [x, 1.45 + lift, -0.14, w, 0.1], [x * 1.4, 1.46 + lift, -0.48, w * 1.1, 0.11], [x * 1.8, 1.2 + lift, -0.76, w * 0.8, 0.07], [x * 2, 0.86 + lift, -0.84, 0.012, 0.012]], { colour: plume }));
  list.push(headLoft(H, [[1.16, 0.07, 0.09, 0], [1.25, 0.05, 0.065, -0.01]], { colour: trim, n: 6 }));
  return list;
}
/** A soft cap with a turned brim and a long feather. */
export function feathered(H, { colour, brim, feather, side = 1 }) {
  return [headLoft(H, [[0.8, 0.41, 0.52, -0.05], [0.93, 0.44, 0.55, -0.05], [0.935, 0.41, 0.52, -0.05]], { colour: brim, n: 10 }), headLoft(H, [[0.91, 0.4, 0.5, -0.05], [1.06, 0.46, 0.55, -0.1], [1.19, 0.34, 0.42, -0.13], [1.23, 0.1, 0.12, -0.14]], { colour, n: 10 }),
    lock(H, [[side * 0.4, 0.93, 0.14, 0.03, 0.02], [side * 0.54, 1.18, -0.08, 0.11, 0.025], [side * 0.6, 1.34, -0.42, 0.13, 0.025], [side * 0.6, 1.38, -0.78, 0.09, 0.02], [side * 0.56, 1.3, -1.02, 0.008, 0.008]], { colour: feather, side: [0, 1, 0] }),
    disc(placer(H)([side * 0.42, 0.9, 0.16]), [side, 0.1, 0.4], [[0.02, -0.008], [0.024, 0.006], [0.01, 0.012]], feather, "head", { n: 5 })];
}
/** A cloth tied over the hair, knotted at the nape with two tails. */
export function kerchief(H, { colour, edge = colour }) {
  const half = [
    [[0, 0.86, 0.45], [0.12, 0.85, 0.43], [0.24, 0.79, 0.37], [0.35, 0.66, 0.2], [0.385, 0.54, -0.02], [0.37, 0.42, -0.24], [0.22, 0.34, -0.56], [0, 0.33, -0.6]],
    [[0, 0.93, 0.44], [0.12, 0.92, 0.42], [0.24, 0.87, 0.36], [0.36, 0.75, 0.2], [0.4, 0.64, -0.03], [0.39, 0.55, -0.27], [0.25, 0.5, -0.61], [0, 0.5, -0.66]],
    [[0, 1.1, 0.24], [0.09, 1.1, 0.23], [0.19, 1.07, 0.18], [0.28, 1.0, 0.08], [0.32, 0.94, -0.08], [0.3, 0.9, -0.3], [0.19, 0.88, -0.55], [0, 0.88, -0.61]],
    [[0, 1.16, -0.08], [0.05, 1.16, -0.08], [0.1, 1.15, -0.1], [0.14, 1.14, -0.14], [0.15, 1.13, -0.2], [0.12, 1.12, -0.28], [0.07, 1.11, -0.34], [0, 1.11, -0.35]],
  ];
  return [inHead(H, skin(whole(half), "head", { colour: (r) => (r === 0 ? edge : colour), flip: true, bottom: true })), disc(placer(H)([0, 0.38, -0.63]), [0, 0, -1], [[0.02, -0.02], [0.03, 0.006], [0.016, 0.028]], edge, "head", { n: 6 }),
    ...[1, -1].map((s) => lock(H, [[s * 0.03, 0.38, -0.64, 0.05, 0.03], [s * 0.14, 0.18, -0.74, 0.1, 0.035], [s * 0.19, -0.06, -0.72, 0.008, 0.008]], { colour: s > 0 ? colour : edge }))];
}
/** A tall wrap of cloth wound round the head, with a jewel or without. */
export function wrapHead(H, { colour, stripe, jewel }) {
  const list = [headLoft(H, [[0.76, 0.375, 0.5, -0.05], [0.82, 0.41, 0.535, -0.05], [0.96, 0.44, 0.56, -0.07], [1.0, 0.4, 0.52, -0.08], [1.14, 0.42, 0.53, -0.12], [1.3, 0.3, 0.38, -0.18], [1.37, 0.1, 0.13, -0.21]], { colour: (r) => (r === 2 ? stripe : colour), n: 10 })];
  if (jewel) list.push(disc(placer(H)([0, 0.91, 0.5]), [0, 0.2, 1], [[0.018, -0.008], [0.022, 0.006], [0.009, 0.016]], jewel, "head", { n: 6 }));
  return list;
}
