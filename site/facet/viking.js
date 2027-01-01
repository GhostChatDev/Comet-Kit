// The northman: broad and heavy, a mantle of fur spikes, a leather chest with crossed straps, a long cape, fur on his boots.
import { TORSO, trunk, fist } from "./hero-body.js";
import { head, lock, placer } from "./hero-head.js";
import { skin, slab, pair, whole, limb, along, add, sub, dot, cross, mix, mirrored, unit } from "./kit.js";
import { wraps, band, strap, strip, hangs, block, disc, spike, onTrunk } from "./wear.js";
import { sword, shield, axe } from "./viking-props.js";

export const palette = {
  skin: [226, 158, 118], skinDeep: [186, 112, 84], eyeWhite: [236, 230, 218], pupil: [34, 26, 30], hair: [138, 62, 38], fur: [222, 206, 170],
  leather: [120, 66, 46], dark: [66, 46, 44], moss: [66, 92, 62], linen: [112, 124, 134], bronze: [206, 146, 70], steel: [182, 188, 196],
};
// The face is drawn in finer names; he has twelve colours in all.
const PLAIN = { socket: "skinDeep", earIn: "skinDeep", lipUp: "skinDeep", lipLow: "skinDeep", iris: "pupil", light: "eyeWhite", lash: "pupil", brow: "hair" };

/** His own frame: wide shoulders, arms that stand off the body, feet apart. */
export const FRAME = {
  joints: { shoulder: [0.238, 1.43, -0.01], elbow: [0.45, 1.232, -0.016], wrist: [0.632, 1.048, 0.014], hip: [0.118, 0.93, -0.006], knee: [0.165, 0.49, 0.006], ankle: [0.202, 0.085, -0.02] },
  spine: { hips: 0.93, spine: 1.08, chest: 1.27, neck: 1.5, head: 1.57 }, head: { at: [0, 1.556, 0.046], high: 0.25 }, foot: { long: 0.31 },
};
const BIG = TORSO.map((row) => row.map(([x, y, z]) => [x * 1.2, y, z * (y < 1.2 ? 1.42 : 1.2)]));

/** hands: "sword and shield", "axe" or "empty". */
export function viking({ hands = "sword and shield" } = {}) {
  const { joints: J, spine: Y, head: H } = FRAME, out = [], put = (...list) => out.push(...list), hang = hangs(Y, J), front = (y) => 0.155 + (0.98 - Math.max(0.66, y)) * 0.29;
  // Head and neck.
  put(...face(H), ...hair(H), ...beard(H));
  put(skin([[1.45, 0.115, 0.1, -0.02], [1.53, 0.092, 0.085, 0.0], [1.62, 0.076, 0.076, 0.018]].map(([y, w, d, z]) => Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 2 * Math.PI; return [Math.sin(a) * w, y, z + Math.cos(a) * d]; })), (_, r) => [[["chest", 0.6], ["neck", 0.4]], [["neck", 1]], [["neck", 0.4], ["head", 0.6]]][r], { flip: true }));
  // The leather chest, crossed straps with a clasp.
  put(band([[1.5, 0.0], [1.43, 0.014], [1.34, 0.018], [1.25, 0.018], [1.16, 0.016], [1.02, 0.014]], Y, "leather", { table: BIG, top: true }));
  for (const s of [1, -1]) put(strap([[s * 2.35, 1.5], [s * 2, 1.43], [s * 0.4, 1.315], [-s * 2.9, 1.04]], Y, "dark", { table: BIG, off: s > 0 ? 0.026 : 0.017, wide: 0.026, steps: 11 }));
  const chest = onTrunk(0, 1.292, 0.038, BIG); put(disc(chest, [0, 0.1, 1], [[0.05, 0], [0.052, 0.026], [0.036, 0.034], [0.03, 0.026], [0.018, 0.036]], (r) => (r === 2 || r === 3 ? "dark" : "bronze"), "chest"));
  // A plate holds the mantle on each side; studs on the straps.
  put(...pair(disc([0.158, 1.392, 0.214], [0.25, 0.35, 1], [[0.034, 0], [0.036, 0.018], [0.018, 0.03]], "bronze", "chest", { n: 6 })));
  for (const [u, y] of [[1.55, 1.19], [2.35, 1.105]]) put(...pair(disc(onTrunk(u, y, 0.036, BIG), [u * 0.3, 0, 1], [[0.012, 0], [0.007, 0.01]], "bronze", "spine", { n: 4 })));
  // Two sleeves one over the other, bracers, fists.
  put(...wraps(J, "arm", [[0.4, 0], [0.64, 0], [0.9, 0.002], [1.04, 0], [1.3, -0.004]], "skin", { size: 1.28 }));
  put(...wraps(J, "arm", [[0.0, 0.004], [0.5, 0.016], [0.68, 0.024], [0.685, 0.0]], "linen", { size: 1.28 }), ...wraps(J, "arm", [[-0.3, 0.0], [-0.05, 0.02], [0.3, 0.032], [0.46, [0.04, 0.05]], [0.45, 0.01]], "leather", { size: 1.28, top: true }));
  put(...wraps(J, "arm", [[1.1, 0.0], [1.08, [0.026, 0.034]], [1.24, 0.018], [1.25, 0.012], [1.78, 0.012], [1.79, 0.018], [1.93, 0.016], [1.935, 0]], (r) => (r < 2 ? "fur" : r === 3 ? "leather" : "dark"), { size: 1.28 }));
  put(...(hands === "empty" ? fist(J, 1.2) : fist(J, 1.2)).flatMap(pair));
  // Trousers, boots, the fur that falls over them.
  put(...wraps(J, "leg", [[0.5, -0.02], [0.74, 0.008], [0.98, 0.012], [1.2, 0.0]], "dark", { size: 1.26 }));
  put(...wraps(J, "leg", [[1.14, 0.012], [1.36, 0.012], [1.62, 0.008], [1.64, 0.02], [1.74, 0.02], [1.76, 0.012], [1.94, 0.006]], (r) => (r === 3 ? "dark" : "leather"), { size: 1.26 }));
  const cuffs = wraps(J, "leg", [[0.94, 0.004], [0.97, 0.02], [1.18, [0.036, 0.046]], [1.42, [0.066, 0.09]], [1.37, 0.01]], "fur", { size: 1.26 });
  for (const cuff of cuffs) cuff.points = cuff.points.map((p, i) => (i >= 24 ? add(p, [0, 1, 0], i % 2 ? 0.024 : -0.024) : p));
  put(...cuffs, ...boots(J).flatMap(pair));
  // The tunic's skirt, leather strips over it, a flap on each hip.
  const ring = (y, x, z, fold, low = 0) => Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2, k = i % 2 ? 1 : -1; return [Math.sin(a) * (x + fold * k), y + low * k, Math.cos(a) * (z + fold * k)]; });
  put(skin([ring(1.0, 0.2, 0.15, 0), ring(0.82, 0.262, 0.205, 0.012), ring(0.64, 0.322, 0.248, 0.018, 0.004), ring(0.595, 0.336, 0.26, 0.02, 0.006), ring(0.6, 0.31, 0.234, 0.018, 0.006)], hang, { colour: (r) => (r === 2 ? "fur" : "linen"), flip: true }));
  for (const [x, low, w] of [[-0.135, 0.66, 0.03], [-0.07, 0.58, 0.032], [0, 0.53, 0.036], [0.07, 0.58, 0.032], [0.135, 0.66, 0.03]]) { const f = (y) => [x * (1 + (0.95 - y) * 0.7), y, front(y) - x * x * 1.6 + 0.022, w * (1 + (0.95 - y) * 0.5)]; put(strip([f(0.96), f(0.8), f(low + 0.07), f(low + 0.04), f(low)], (r) => (r === 2 ? "bronze" : "leather"), hang, { look: [x * 1.5, 0, 1], thick: 0.014, point: 0.025 })); }
  put(...pair(strip([[0.225, 0.965, 0.03, 0.06], [0.276, 0.84, 0.035, 0.07], [0.318, 0.72, 0.04, 0.074]], "leather", hang, { look: [1, 0, 0.2], thick: 0.016, point: 0.04 })));
  // Belt, buckle, pouch.
  put(band([[1.045, 0.02], [1.046, 0.044], [0.95, 0.05], [0.949, 0.02]], Y, "dark", { table: BIG }));
  put(disc([0, 0.997, 0.182], [0, 0, 1], [[0.056, 0], [0.06, 0.02], [0.046, 0.03], [0.036, 0.03], [0.034, 0.018], [0.014, 0.03]], (r) => (r === 3 || r === 4 ? "dark" : "steel"), "hips", { n: 8 }));
  const side = unit([-0.62, 0, 0.78]), pouch = [-0.2, 0.885, 0.17], w = [0.78, 0, 0.62]; put(block(pouch, [0.062, 0.062, 0.042], "leather", "hips", { x: w, z: side, cut: 0.15 }), block(add(add(pouch, side, 0.012), [0, 1, 0], 0.03), [0.068, 0.03, 0.043], "dark", "hips", { x: w, z: side, cut: 0.12 }), block(add(add(pouch, side, 0.054), [0, 1, 0], 0.008), [0.016, 0.018, 0.009], "bronze", "hips", { x: w, z: side, cut: 0.3 }));
  put(...cape(Y), ...mantle());
  if (hands === "sword and shield") put(...sword(J).map(mirrored), ...shield(J)); if (hands === "axe") put(...axe(J).map(mirrored));
  for (const piece of out) for (const f of piece.faces) f.c = PLAIN[f.c] || f.c;
  return { name: "Viking", frame: FRAME, pieces: out, palette };
}

// The mantle from the edge at the chest, over the shoulder, to the middle of the back: collar, slope, shoulder, hem.
const FUR = [
  [[0.075, 1.5, 0.12], [0.11, 1.53, 0.085], [0.13, 1.56, 0.04], [0.135, 1.575, 0], [0.128, 1.585, -0.045], [0.1, 1.59, -0.085], [0.055, 1.6, -0.11], [0, 1.605, -0.12]],
  [[0.1, 1.435, 0.168], [0.17, 1.485, 0.15], [0.235, 1.51, 0.095], [0.27, 1.525, 0.015], [0.26, 1.535, -0.07], [0.2, 1.54, -0.15], [0.11, 1.545, -0.195], [0, 1.55, -0.205]],
  [[0.115, 1.38, 0.19], [0.215, 1.405, 0.192], [0.32, 1.415, 0.135], [0.375, 1.42, 0.02], [0.355, 1.43, -0.105], [0.27, 1.44, -0.2], [0.145, 1.445, -0.25], [0, 1.45, -0.262]],
  [[0.13, 1.32, 0.196], [0.235, 1.325, 0.205], [0.355, 1.335, 0.15], [0.425, 1.32, 0.025], [0.395, 1.335, -0.125], [0.3, 1.33, -0.225], [0.155, 1.34, -0.278], [0, 1.32, -0.29]],
];
// Out on the shoulder the fur goes with the arm; the front stays where the plates hold it.
const furShare = ([x, , z]) => { const k = Math.min(0.6, Math.max(0, (Math.abs(x) - 0.215) * 3)) * Math.min(1, Math.max(0.2, (0.24 - z) / 0.12)); return k ? [["chest", 1 - k], [x > 0 ? "upperarm_l" : "upperarm_r", k]] : [["chest", 1]]; };
function mantle() {
  const from = [0, 1.4, 0], all = FUR.map((row) => [...row, ...row.slice(0, 7).reverse().map(([x, y, z]) => [-x, y, z])]), inner = all.map((row) => row.map((p) => { const d = unit([p[0], p[1] - from[1] + 0.12, p[2]]); return add(p, d, -0.035); }));
  const on = (r, u) => { const a = Math.min(2, Math.floor(r)), i = Math.min(6, Math.floor(u)), k = r - a, row = (n) => mix(FUR[n][i], FUR[n][i + 1], u - i); return mix(row(a), row(a + 1), k); }, list = [slab(all, inner, furShare, { colour: "fur" })];
  // A spike lies on the slope of the mantle and lifts off it towards its tip.
  const tuft = (u, a, b, w, lift, lean = 0) => { const m = (a + Math.min(3, b)) / 2, p = on(a, u), q = on(m, u + lean / 2), e = on(Math.min(3, b), u + lean), slope = unit(cross(sub(on(m + 0.3, u), on(m - 0.3, u)), sub(on(m, Math.min(7, u + 0.4)), on(m, Math.max(0, u - 0.4))))), n = dot(slope, [q[0], 0.2, q[2]]) < 0 ? slope.map((v) => -v) : slope, over = Math.max(0, b - 3); return spike([[add(p, n, -0.016), w * 0.85, 0.02], [add(q, n, lift * 0.5), w, 0.036], [add(add(e, n, lift * 0.8), [0, -1, 0], over * 0.13), 0, 0]], n, "fur", furShare); };
  // Two rows of spikes: the lower one hangs over the hem, the upper one lies on it like tiles.
  for (const [u, b, lean] of [[0.35, 3.2, 0.1], [1.35, 3.45, 0], [2.35, 3.2, 0.2], [3.3, 3.5, 0.1], [4.3, 3.25, 0.2], [5.3, 3.5, 0], [6.3, 3.3, 0.1]]) list.push(...pair(tuft(u, 1.4, b, 0.096, 0.026, lean)));
  for (const [u, b, lean] of [[0.6, 2.2, 0.1], [1.7, 2.35, 0.1], [2.8, 2.3, 0.2], [3.9, 2.4, 0.1], [5.1, 2.2, 0.2], [6.3, 2.4, 0]]) list.push(...pair(tuft(u, 0.15, b, 0.1, 0.034, lean)));
  return list;
}

/** The cape: a thin solid sheet in folds, held under the mantle; low down it follows the legs a little. */
function cape(Y) {
  const HALF = [
    [[0.27, 1.45, -0.12], [0.21, 1.46, -0.17], [0.14, 1.46, -0.195], [0.07, 1.46, -0.21], [0, 1.46, -0.21]], [[0.32, 1.18, -0.225], [0.25, 1.18, -0.3], [0.17, 1.18, -0.265], [0.085, 1.18, -0.32], [0, 1.18, -0.28]],
    [[0.35, 0.86, -0.28], [0.275, 0.86, -0.365], [0.185, 0.86, -0.32], [0.093, 0.86, -0.385], [0, 0.86, -0.335]], [[0.385, 0.5, -0.335], [0.3, 0.44, -0.44], [0.2, 0.5, -0.385], [0.1, 0.43, -0.465], [0, 0.5, -0.405]],
    [[0.395, 0.43, -0.345], [0.307, 0.36, -0.455], [0.205, 0.43, -0.395], [0.102, 0.35, -0.48], [0, 0.42, -0.415]],
  ].map((row) => [...row, ...row.slice(0, 4).reverse().map(([x, y, z]) => [-x, y, z])]);
  const own = (p) => { if (p[1] > Y.hips) { const arm = p[1] < 1.4 ? 0.22 * Math.min(1, Math.max(0, (Math.abs(p[0]) - 0.2) / 0.1)) : 0; return arm ? [...trunk(p[1], Y).map(([n, v]) => [n, v * (1 - arm)]), [p[0] > 0 ? "upperarm_l" : "upperarm_r", arm]] : trunk(p[1], Y); } const k = 0.3 * Math.min(1, (Y.hips - p[1]) / 0.4), m = 0.2 * Math.min(1, Math.max(0, (0.6 - p[1]) / 0.35)), l = Math.min(1, Math.max(0, p[0] / 0.4 + 0.5)); const low = m * Math.abs(2 * l - 1); return [["hips", 1 - k - low], ["thigh_l", k * l], ["thigh_r", k * (1 - l)], [l > 0.5 ? "shin_l" : "shin_r", low]].filter(([, s]) => s > 0); };
  return [slab(HALF, HALF.map((row) => row.map(([x, y, z]) => [x * 0.985, y, z + 0.016])), own, { colour: (row) => (row === 3 ? "bronze" : "moss"), lining: "moss" })];
}

/** Boots: a dark sole, a broad foot, a strap over the instep. */
function boots(J) {
  const [x, , z] = J.ankle, turn = 0.24, at = (s, y, f) => [x + s * Math.cos(turn) + f * Math.sin(turn), y, z + f * Math.cos(turn) - s * Math.sin(turn)], edge = [[0.03, -0.088], [0.052, -0.06], [0.05, 0.02], [0.066, 0.12], [0.05, 0.2], [0.012, 0.225], [-0.034, 0.21], [-0.056, 0.13], [-0.046, 0.02], [-0.048, -0.06], [-0.028, -0.088]];
  const sole = skin([0.034, 0.0].map((y) => edge.map(([s, f]) => at(s * 1.1, y, f * 1.03))), "foot_l", { colour: "dark", top: true, bottom: true });
  const row = (f, y, w) => [at(0, y, f), at(w * 0.7, y * 0.86, f), at(w, 0.03, f), at(-w, 0.03, f), at(-w * 0.7, y * 0.86, f)], upper = skin([row(-0.086, 0.12, 0.03), row(-0.06, 0.16, 0.052), row(0.045, 0.15, 0.052), row(0.12, 0.1, 0.062), row(0.19, 0.075, 0.05), row(0.215, 0.05, 0.03)], "foot_l", { colour: (r) => (r >= 3 ? "dark" : "leather"), top: true, bottom: true, flip: true });
  return [sole, upper];
}

/** The drawn head with bigger planes at the side: the thin rows of the cheek and of the back of the head are drawn together. */
function face(H) {
  const [skull, ...rest] = head(H, { kind: "man", frown: 1.5, brow: 1.4 }), wide = 14, to = { 4: 3, 5: 3, 6: 7, 8: 7 };
  const points = skull.points.map((p, i) => { const c = i % wide, r = Math.floor(i / wide); return c > 2 && c < 12 && r in to ? skull.points[to[r] * wide + c] : p; });
  return [{ ...skull, points }, ...rest];
}

/** Hair swept back in long locks to a tied tuft; the rest falls over the fur. */
function hair(H) {
  const to = placer(H), list = [], put = (line, how) => list.push(lock(H, line, how)), both = (line, how) => { put(line, how); put(line.map(([x, ...r]) => [-x, ...r]), how); };
  const cap = whole([[[0, 0.8, 0.4], [0.09, 0.81, 0.39], [0.2, 0.78, 0.33], [0.285, 0.7, 0.21], [0.335, 0.56, 0.06], [0.345, 0.46, -0.12], [0.2, 0.3, -0.45], [0, 0.28, -0.5]], [[0, 0.98, 0.27], [0.09, 0.975, 0.26], [0.19, 0.94, 0.21], [0.285, 0.86, 0.1], [0.35, 0.76, 0.0], [0.375, 0.7, -0.16], [0.265, 0.62, -0.51], [0, 0.6, -0.56]], [[0, 1.06, 0.02], [0.08, 1.055, 0.02], [0.15, 1.03, 0], [0.21, 0.99, -0.05], [0.24, 0.95, -0.1], [0.23, 0.92, -0.2], [0.15, 0.9, -0.4], [0, 0.9, -0.45]]]), shell = skin(cap, "head", { flip: true, bottom: true, colour: "hair" });
  list.push({ ...shell, points: shell.points.map(to) });
  put([[0, 0.8, 0.41, 0.08, 0.03], [0, 0.985, 0.285, 0.1, 0.065], [0, 1.085, -0.05, 0.1, 0.055], [0, 1.05, -0.42, 0.05, 0.04]]);
  both([[0.14, 0.79, 0.375, 0.08, 0.03], [0.155, 0.975, 0.25, 0.1, 0.065], [0.15, 1.065, -0.06, 0.1, 0.06], [0.05, 1.03, -0.44, 0.045, 0.04]]);
  both([[0.25, 0.73, 0.27, 0.07, 0.03], [0.295, 0.89, 0.12, 0.1, 0.06], [0.285, 0.95, -0.14, 0.11, 0.06], [0.09, 0.96, -0.5, 0.05, 0.04]]);
  const back = ([, y]) => { const k = Math.min(0.75, Math.max(0, (0.5 - y) * 1.1)); return k > 0.02 ? [["head", 1 - k], ["chest", k]] : [["head", 1]]; };
  both([[0.32, 0.66, 0.09, 0.07, 0.03], [0.375, 0.66, -0.12, 0.1, 0.05], [0.33, 0.44, -0.45, 0.11, 0.07], [0.32, 0.0, -0.9, 0.09, 0.05], [0.3, -0.25, -1.12, 0.02, 0.02]], { side: [0, 1, 0.5], bone: back });
  put([[0, 0.9, -0.48, 0.1, 0.06], [0, 0.58, -0.66, 0.13, 0.09], [0, 0.1, -0.98, 0.12, 0.07], [0, -0.38, -1.3, 0.03, 0.02]], { bone: back }); both([[0.15, 0.84, -0.44, 0.09, 0.05], [0.18, 0.5, -0.62, 0.12, 0.08], [0.18, 0.08, -0.92, 0.11, 0.06], [0.16, -0.18, -1.12, 0.03, 0.02]], { bone: back });
  // The tuft and its bronze ring.
  put([[0, 1.03, -0.4, 0.05, 0.05], [0, 1.13, -0.58, 0.085, 0.06], [0, 1.15, -0.86, 0.015, 0.01]]); both([[0.02, 1.03, -0.42, 0.04, 0.04], [0.11, 1.07, -0.6, 0.075, 0.05], [0.2, 1.02, -0.84, 0.012, 0.01]]); list.push(disc(to([0, 0.99, -0.42]), [0, 0.8, -0.5], [[0.021, 0], [0.024, 0.008], [0.021, 0.02]], "bronze", "head", { n: 6, up: [0, 0.5, 0.8] }));
  return list;
}

/** A long full beard cut in planes, drawn together by a bronze ring. */
function beard(H) {
  const to = placer(H), share = ([, y]) => { const k = Math.min(0.4, Math.max(0, (-0.1 - y) * 0.9)); return k > 0.02 ? [["head", 1 - k], ["chest", k]] : [["head", 1]]; }, list = [], both = (line, how) => { list.push(lock(H, line, { bone: share, ...how })); list.push(lock(H, line.map(([x, ...r]) => [-x, ...r]), { bone: share, ...how })); };
  const mass = skin(whole([[[0, 0.145, 0.41], [0.09, 0.15, 0.39], [0.19, 0.18, 0.3], [0.285, 0.32, 0.12], [0.2, 0.1, 0.06], [0, 0.05, 0.1]], [[0, -0.03, 0.53], [0.12, -0.01, 0.47], [0.235, 0.0, 0.33], [0.29, 0.08, 0.1], [0.17, -0.05, 0.1], [0, -0.06, 0.16]], [[0, -0.27, 0.7], [0.12, -0.25, 0.63], [0.225, -0.22, 0.46], [0.215, -0.17, 0.26], [0.11, -0.2, 0.28], [0, -0.2, 0.3]], [[0, -0.5, 0.8], [0.06, -0.49, 0.77], [0.1, -0.47, 0.69], [0.09, -0.46, 0.6], [0.045, -0.46, 0.57], [0, -0.46, 0.57]]]), share, { colour: "hair", flip: true, bottom: true, top: true });
  list.push({ ...mass, points: mass.points.map(to) });
  both([[0.315, 0.62, 0.09, 0.05, 0.02], [0.295, 0.36, 0.16, 0.1, 0.045], [0.26, 0.05, 0.27, 0.1, 0.05], [0.19, -0.32, 0.46, 0.02, 0.02]], { side: [0, 0, 1] });
  both([[0.01, 0.285, 0.44, 0.035, 0.03], [0.09, 0.255, 0.435, 0.045, 0.045], [0.17, 0.08, 0.42, 0.045, 0.045], [0.17, -0.16, 0.5, 0.012, 0.01]], { side: [0.6, 1, 0] });
  list.push(disc(to([0, -0.47, 0.68]), [0, -1, 0.22], [[0.026, -0.006], [0.031, 0.004], [0.031, 0.018], [0.024, 0.026]], "bronze", "head", { n: 6, up: [0, 0, 1] }), lock(H, [[0, -0.52, 0.69, 0.07, 0.06], [0, -0.68, 0.74, 0.1, 0.08], [0, -0.86, 0.75, 0.02, 0.02]], { bone: share }));
  list[list.length - 2].bones = list[list.length - 2].bones.map(() => share([0, -0.5]));
  return list;
}
