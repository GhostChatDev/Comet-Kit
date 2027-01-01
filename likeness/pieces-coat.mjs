// The long coat: wrapped over the chest, half sleeves that widen, caps over the shoulders, a skirt open in front, and its collar.
import { trunk } from "../site/facet/hero-body.js";
import { armShare } from "../site/facet/wear.js";
import { robeBones } from "../site/facet/medieval-wear.js";
import { cloth, drape } from "./fit.mjs";
import { armsOf, limbRings, nearest, oval } from "./pieces-low.mjs";

const { sin, cos, PI, atan2, min, max, sqrt, hypot } = Math, RAD = PI / 180;
/** Rows round the trunk from angle a0 to a1 (0 the front, his left side is plus): [height, a0, a1, half width, half depth, middle z, gap]. */
export const around = (rows, n) => rows.map(([y, a0, a1, w = 0, d = w, z = 0, gap, low]) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + ((a1 - a0) * i) / n) * RAD; return { o: [0, y - (low ? low(a) : 0), z], d: [sin(a), 0, cos(a)], least: w ? oval(a, w, d) : 0, gap }; }));
const layer = (name, rows, under, regions, region, bones, how = {}) => { const net = drape(rows, under, regions, how); return { piece: cloth(name, net, bones, how), rows, net, regions, region, closed: how.closed, most: how.most, both: how.both }; };

/** A band laid along a path [angle, height, about how far out, share of the width] on the trunk: `wide` across, lying over all below it. */
export function bandOn(name, path, { wide, off, thick = 0.006, steps = 4, across = 2, radius = 0.15, regions = ["trunk"], bones, deco }, under) {
  const line = []; for (let i = 0; i + 1 < path.length; i += 1) for (let k = 0; k < steps; k += 1) line.push(path[i].map((v, j) => v + ((path[i + 1][j] - v) * k) / steps));
  line.push(path[path.length - 1]);
  const rows = line.map(([a, y, r = radius, part = 1], i) => {
    const q = line[max(0, i - 1)], s = line[min(line.length - 1, i + 1)], da = (s[0] - q[0]) * RAD * r, dy = s[1] - q[1], l = hypot(da, dy) || 1, side = [-dy / l, da / l];
    return Array.from({ length: across + 1 }, (_, c) => { const k = (c / across - 0.5) * wide * part, turn = a * RAD + (side[0] * k) / r; return { o: [0, y + side[1] * k, 0], d: [sin(turn), 0, cos(turn)], least: 0, gap: off }; });
  });
  return layer(name, rows, under, regions, "trunk", bones, { thick, deco, FINE: 7 });
}

export function coat(c, b, under) {
  const Y = b.frame.spine, k = b.wide, h = (v) => b.at(v), chest = (p) => trunk(p[1], Y), robe = robeBones(b.frame), list = [], arm = armsOf(b), sleeveOwn = nearest(arm, armShare);
  // The upper part: open in a V over the chest. Its front edges lie a little over each other.
  const V = [[1.542, 64], [1.515, 52], [1.48, 32], [1.44, 15], [1.395, -2], [1.32, -3], [1.24, -3], [1.16, -3], [1.08, -3], [1.03, -3]];
  const size = { 1.542: [0.088, 0.078, -0.012], 1.515: [0.115, 0.088, -0.01], 1.48: [0.15, 0.108, -0.005], 1.44: [0.17, 0.134], 1.395: [0.172, 0.15], 1.32: [0.168, 0.161], 1.24: [0.158, 0.172], 1.16: [0.143, 0.16, 0.003], 1.08: [0.134, 0.138, 0.006], 1.03: [0.134, 0.138, 0.006] };
  const upper = layer("bodice", around(V.map(([y, a]) => { const [w = 0, d = 0, z = 0] = size[y] || []; return [h(y), a, 360 - a, w * k, d * k, z, 0.003]; }), 18), under, ["trunk"], "trunk", chest, { thick: 0.005, deco: { folds: "wrap", planes: "bodice" } });
  list.push(upper); under.add("trunk", [upper.piece]);
  // The collar: first the edge that lies below, then the one round the neck and over the chest to his right hip.
  const at = (a, y, r, part = 1) => [a, h(y), r * k, part], own = { wide: 0.056 * k, bones: chest, deco: { edge: true, planes: "band" } };
  const below = bandOn("lapel", [at(-84, 1.572, 0.088, 0.35), at(-52, 1.522, 0.115, 0.9), at(-26, 1.448, 0.14), at(-8, 1.395, 0.15), at(0, 1.365, 0.15)], { ...own, off: 0.006 }, under);
  under.add("trunk", [below.piece]);
  const over = bandOn("collar", [at(-74, 1.575, 0.088, 0.3), at(-115, 1.576, 0.085), at(-180, 1.58, 0.085), at(-245, 1.574, 0.085), at(-280, 1.565, 0.088), at(-308, 1.518, 0.115), at(-335, 1.445, 0.14), at(-356, 1.395, 0.15), at(-369, 1.33, 0.155), at(-385, 1.246, 0.158), at(-403, 1.163, 0.158), at(-414, 1.07, 0.158)], { ...own, off: 0.004, steps: 2 }, under);
  under.add("trunk", [over.piece]); list.push(below, over);
  // The skirt: it opens in front by `slit`, hangs lowest at its front corners, and covers the trousers.
  const half = c.width, slit = c.slit ?? 0.1, hem = c.to * 1.8, open = (w, d, x) => atan2(min(x, w * 0.95), d * sqrt(1 - min(0.9, x / w) ** 2)) / RAD;
  const S = [[1.09, 0.134, 0.136, 0.006], [0.99, 0.15, 0.142, 0.002], [0.89, 0.18, 0.148, -0.006], [0.76, 0.212, 0.153, -0.014], [0.62, 0.238, 0.162, -0.021], [hem + 0.045, 0.252, 0.168, -0.025], [hem, 0.258, 0.17, -0.027]].map(([y, w, d, z], i) => [y, (w * half) / 0.258 * k, d * k, z, i]);
  const low = (a) => 0.034 * max(0, cos(a)) ** 2;
  const skirt = layer("skirt", around(S.map(([y, w, d, z, i]) => { const a = open(w, d, slit * k * (i < 2 ? 0.92 : 0.98)); return [h(y), a, 360 - a, w, d, z, 0.006, i > 4 ? low : undefined]; }), 20), under, ["trunk", "legs"], "trunk", robe, { thick: 0.008, deco: { folds: "fall", hem: true, planes: "skirt" } });
  list.push(skirt);
  // The sleeves, from inside the shoulder to just below the elbow.
  const wide = c.sleeveWidth * k, T = c.sleeve ?? 1.15, sleeve = layer("sleeve", limbRings(arm, [[-0.26, 0.045 * k], [-0.06, 0.06 * k], [0.12, 0.07 * k], [0.36, wide * 0.82], [0.66, wide * 0.9], [0.94, wide * 0.97], [T - 0.04, wide * 1.06], [T, wide * 1.09]], 14), under, ["arms"], "arms", sleeveOwn, { thick: 0.007, closed: true, both: true, most: 0.3, deco: { folds: "elbow", hem: true, planes: "sleeve" } });
  list.push(sleeve); under.add("arms", [sleeve.piece]);
  if (c.caps) { const cap = caps(b, under); list.push(cap); under.add("trunk", [cap.piece, mirror(cap.piece)]); }
  under.add("trunk", [skirt.piece]);
  return list;
}

const mirror = (piece) => ({ ...piece, points: piece.points.map(([x, y, z]) => [-x, y, z]) });
/** A stiff cap over each shoulder: it runs over the shoulder from front to back and ends in a corner outside. */
function caps(b, under) {
  const k = b.wide, J = b.frame.joints, x0 = J.shoulder[0], y0 = J.shoulder[1] - 0.075, tip = J.shoulder[1] + 0.08;
  const rows = [0, 0.34, 0.68, 1].map((u) => Array.from({ length: 9 }, (_, i) => { const a = (-82 + (164 * i) / 8) * RAD, end = x0 + 0.072 * k * cos(a) ** 2.4 - 0.026 * (1 - cos(a)), x = x0 - 0.035 * k + (end - x0 + 0.035 * k) * u; return { o: [x, y0, -0.012], d: [0, cos(a), sin(a)], least: u === 1 ? (tip - y0) * cos(a) ** 3 : 0, gap: 0.003 + 0.004 * u }; }));
  const own = (p) => { const s = min(0.4, max(0, (Math.abs(p[0]) - x0 + 0.03) * 6)); return s > 0.02 ? [["chest", 1 - s], ["upperarm_l", s]] : [["chest", 1]]; };
  return layer("cap", rows, under, ["trunk", "arms"], "trunk", own, { thick: 0.006, both: true, most: 0.25, deco: { edge: true } });
}
export { layer };
