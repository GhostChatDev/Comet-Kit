// The medieval wardrobe: tunics, gowns, belts, pouches, boots and shoes, capes.
import { skin, slab, add, unit, pair } from "./kit.js";
import { band, block, disc, hangs, wraps, onTrunk } from "./wear.js";
import { trunk } from "./hero-body.js";
import { loft } from "./medieval-kit.js";
import { WOMAN, cuffs } from "./heroine-body.js";

const clamp = (v) => Math.min(1, Math.max(0, v));
/** Cloth below the hips goes with the thighs, its sides apart; low down a little with the shins. */
export function robeBones({ spine: Y, joints: J }, { most = 0.74, shin = 0.32, wide = 0.15 } = {}) {
  return (p) => {
    if (p[1] >= Y.hips) return trunk(p[1], Y);
    // Behind, low down, it goes with the shin, so the heel that kicks back stays under it.
    const k = clamp((Y.hips - p[1]) / 0.26) * most, low = clamp((J.knee[1] + 0.12 - p[1]) / 0.34) * (shin + 0.55 * clamp(-p[2] / 0.14)), left = clamp(p[0] / (2 * wide) + 0.5), side = left >= 0.5 ? "shin_l" : "shin_r", s = k * low * Math.abs(2 * left - 1);
    return [["hips", 1 - k], ["thigh_l", k * left - (left >= 0.5 ? s : 0)], ["thigh_r", k * (1 - left) - (left < 0.5 ? s : 0)], [side, s]].filter(([, v]) => v > 1e-9);
  };
}
/** Cloth that hangs from the belt, as wear.js draws it, its shares made whole again. */
export const hung = (Y, J) => { const own = hangs(Y, J); return (p) => { const list = own(p), sum = list.reduce((s, [, v]) => s + v, 0); return list.map(([b, v]) => [b, v / sum]); }; };
/** A long gown or robe from the waist down: rows of [height, half width, half depth, middle z, fold]; its hem turns in. */
export function gown(F, rows, colour, { n = 16, hem, bones } = {}) {
  const [y, w, d, z = 0, f = 0] = rows[rows.length - 1], before = rows[rows.length - 2], k = Math.min(0.6, 0.085 / (before[0] - y)), edge = rows[rows.length - 1].map((v, i) => v + ((before[i] || 0) - v) * k);
  // The hem is a band of its own, no higher than a hand.
  // The turned-in part ends under the top row: on a belt it would else stand out of the bodice above.
  const drawn = hem ? [...rows.slice(0, -1), edge, rows[rows.length - 1]] : rows, all = [...drawn, [y, w - 0.022, d - 0.022, z, f], [Math.min(y + 0.1, rows[0][0] - 0.006), w - 0.035, d - 0.035, z, f]];
  return loft(all, bones || robeBones(F), { n, top: false, bottom: false, colour: hem ? (r) => (r === drawn.length - 2 || r === drawn.length - 1 ? hem : colour) : colour });
}
/** Legs under a long gown: unseen until a kick lifts it, or the foot would fly off alone. Thinner than a boot, so they stay
 *  inside it; down to the knee they lag a little behind the thigh, as the cloth does, or a bent knee would show through. */
export function hose(F, colour) {
  const knee = F.joints.knee[1], draw = F.joints === WOMAN.joints ? cuffs : wraps;
  const lag = (p, own) => (p[1] > knee - 0.08 ? own.map(([b, v]) => [b, b.startsWith("thigh") ? v * 0.62 : v]).concat([["hips", own.reduce((s, [b, v]) => s + (b.startsWith("thigh") ? v * 0.38 : 0), 0)]]) : own);
  return draw(F.joints, "leg", [[0.6, -0.028], [0.9, -0.03], [1.04, -0.032], [1.3, -0.006], [1.55, -0.002], [1.9, -0.01]], colour).map((q) => ({ ...q, bones: q.bones.map((own, i) => lag(q.points[i], own)),
    points: q.points.map(([x, y, z]) => [x, y, z - 0.03 * Math.max(0, 1 - Math.abs(y - knee) / 0.22)]) })); // the knee a little back
}
/** The skirt of a tunic: from the belt to `low`, `flare` wider at the hem. */
export function skirt(F, { colour, hem = colour, low = 0.64, wide = 0.19, deep = 0.135, flare = 0.11, z = 0, fold = 0.05 }) {
  const Y = F.spine, row = (y, k, f) => [y, wide + flare * k, deep + flare * 0.8 * k, z, f], h = 1.0 - low;
  return gown(F, [row(1.01, 0, 0), row(1.0 - h * 0.45, 0.55, fold * 0.6), row(low + 0.05, 0.93, fold), row(low + 0.045, 0.96, fold), row(low, 1, fold)], colour, { hem, bones: hung(Y, F.joints) });
}
/** The cloth of a man's trunk, from the collar to under the belt. */
export const shirt = (Y, table, colour, { top = 1.5, off = 0.012, low = 0.97 } = {}) => band([[top, 0.0], [1.43, off], [1.34, off + 0.004], [1.25, off + 0.004], [1.16, off + 0.002], [1.02, off], [low, off]], Y, colour, { table, top: true });
/** A belt round the waist with a buckle in front. */
export function belt(Y, table, colour, buckle, { y = 0.95, high = 0.085, off = 0.026, size = 1 } = {}) {
  const front = onTrunk(0, y + high / 2, off + 0.024, table), out = [band([[y + high + 0.001, off - 0.02], [y + high, off], [y, off + 0.006], [y - 0.001, off - 0.02]], Y, colour, { table })];
  if (buckle) out.push(disc(front, [0, 0, 1], [[0.042 * size, -0.01], [0.046 * size, 0.012], [0.032 * size, 0.022], [0.026 * size, 0.012], [0.01 * size, 0.022]], (r) => (r === 2 || r === 3 ? colour : buckle), "hips", { n: 6 }));
  return out;
}
/** A pouch with a flap and a stud, at a place, turned by `angle` round the body. */
export function pouch(at, colour, flap, stud, { angle = 0.6, size = 1, bone = "hips" } = {}) {
  const z = [Math.sin(angle), 0, Math.cos(angle)], x = [Math.cos(angle), 0, -Math.sin(angle)], s = size;
  return [block(at, [0.058 * s, 0.06 * s, 0.038 * s], colour, bone, { x, z, cut: 0.18 }), block(add(add(at, z, 0.01), [0, 1, 0], 0.03 * s), [0.063 * s, 0.03 * s, 0.038 * s], flap, bone, { x, z, cut: 0.14 }), block(add(add(at, z, 0.05 * s), [0, 1, 0], 0.008), [0.014 * s, 0.017 * s, 0.009], stud, bone, { x, z, cut: 0.3 })];
}

/** A boot: a shaft from `top` (in leg parts, 1 the knee) and a shoe on a sole. `cuff`: a turned edge. */
export function boots(F, { colour, sole = "dark", cuff = null, top = 1.38, size = 1.15, point = 0, turn = 0.2 }) {
  const J = F.joints, [x, , z] = J.ankle, at = (s, y, f) => [x + s * Math.cos(turn) + f * Math.sin(turn), y, z + f * Math.cos(turn) - s * Math.sin(turn)], k = size / 1.15;
  const edge = [[0.03, -0.088], [0.052, -0.06], [0.05, 0.02], [0.064, 0.115], [0.048, 0.185], [0.012, 0.215 + point], [-0.032, 0.195], [-0.054, 0.125], [-0.046, 0.02], [-0.048, -0.06], [-0.028, -0.088]];
  const plate = skin([0.032, 0.0].map((y) => edge.map(([s, f]) => at(s * 1.08 * k, y, f * 1.02))), "foot_l", { colour: sole, top: true, bottom: true });
  const row = (f, y, w) => [at(0, y, f), at(w * 0.7 * k, y * 0.86, f), at(w * k, 0.028, f), at(-w * k, 0.028, f), at(-w * 0.7 * k, y * 0.86, f)];
  const upper = skin([row(-0.084, 0.115, 0.03), row(-0.06, 0.158, 0.05), row(0.04, 0.146, 0.05), row(0.115, 0.098, 0.06), row(0.18, 0.072, 0.048), row(0.208 + point, 0.046 + point * 0.4, 0.022)], "foot_l", { colour, top: true, bottom: true, flip: true });
  // A low boot begins below the calf: its third ring stays under its edge, or the shaft would fold back on itself.
  const shaft = wraps(J, "leg", [[top, 0.002], [top + 0.01, 0.02], [Math.max(1.7, top + 0.05), 0.012], [1.99, 0.014]], colour, { size, top: true });
  const list = [...shaft, ...[plate, upper].flatMap(pair)];
  if (cuff) list.push(...wraps(J, "leg", [[top - 0.04, 0.008], [top - 0.03, 0.03], [top + 0.14, 0.036], [top + 0.15, 0.008]], cuff, { size }));
  return list;
}

/** A cape: a thin solid sheet in folds from the shoulders down to `hem`; `edge` colours its lowest band. */
export function cape(F, { colour, lining = colour, edge = colour, hem = 0.34, wide = 0.27, spread = 0.13, top = 1.46, back = -0.15, out = -0.2, zig = 0.05 }) {
  const Y = F.spine, ys = [top, 1.18, 0.86, hem + (0.86 - hem) * 0.45, hem + 0.08, hem], half = ys.map((y, r) => {
    const t = clamp((top - y) / (top - hem)), w = wide + spread * t + (r ? 0.05 : 0), z = back + out * Math.sqrt(t), fold = r ? 0.03 + 0.03 * t : 0.008;
    return [1, 0.76, 0.51, 0.26, 0].map((k, i) => [w * k, r >= 4 ? y + (i % 2 ? -zig : 0) : y, z + (r ? 0 : -0.06 * (1 - k)) + (i % 2 ? -fold : fold * 0.4) + (r ? 0.05 * k * k : 0.07 * k * k)]);
  }), rows = half.map((row) => [...row, ...row.slice(0, 4).reverse().map(([x, y, z]) => [-x, y, z])]);
  const own = (p) => { if (p[1] > Y.hips) { const arm = p[1] < 1.4 ? 0.22 * clamp((Math.abs(p[0]) - 0.2) / 0.1) : 0; return arm ? [...trunk(p[1], Y).map(([n, v]) => [n, v * (1 - arm)]), [p[0] > 0 ? "upperarm_l" : "upperarm_r", arm]] : trunk(p[1], Y); } const k = 0.3 * clamp((Y.hips - p[1]) / 0.4), m = 0.2 * clamp((0.6 - p[1]) / 0.35), l = clamp(p[0] / 0.4 + 0.5), low = m * Math.abs(2 * l - 1); return [["hips", 1 - k - low], ["thigh_l", k * l], ["thigh_r", k * (1 - l)], [l > 0.5 ? "shin_l" : "shin_r", low]].filter(([, s]) => s > 0); };
  return slab(rows, rows.map((row) => row.map(([x, y, z]) => [x * 0.985, y, z + 0.018])), own, { colour: (r) => (r === 4 ? edge : colour), lining });
}
/** A rope or cord that hangs from the belt with a knot at its end. */
export function cord(F, [x, z], colour, { low = 0.55, wide = 0.012 } = {}) {
  const own = hung(F.spine, F.joints), rows = [[0.98, 0], [0.82, 0.03], [low, 0.05], [low - 0.001, 0.05], [low - 0.05, 0.053]].map(([y, f], i) => { const w = i > 2 ? wide * 1.9 : wide; return [[x - w, y, z + f], [x, y, z + f + w], [x + w, y, z + f], [x, y, z + f - w]]; });
  return skin(rows, own, { colour, top: true, bottom: true });
}
/** A man's sleeves that widen to a bell at the wrist. */
export const bells = (F, colour, trim = colour, { size = 1.18, wide = 0.062 } = {}) => wraps(F.joints, "arm", [[-0.25, 0.0], [0.05, 0.016], [0.6, 0.02], [1.1, 0.024], [1.5, wide * 0.7], [1.74, wide], [1.86, wide * 1.08], [1.85, wide * 0.85], [1.55, 0.014]], (r) => (r === 5 || r === 6 ? trim : colour), { size, top: true });
/** The front of a gown drawn by gown(): a place on it at a height, `a` radians round from the front. */
export function onGown(rows, y, a = 0, off = 0.008) {
  let i = 0; while (i < rows.length - 2 && rows[i + 1][0] > y) i += 1;
  const [p, q] = [rows[i], rows[i + 1]], k = clamp((p[0] - y) / (p[0] - q[0])), m = (n) => (p[n] || 0) + ((q[n] || 0) - (p[n] || 0)) * k;
  return [Math.sin(a) * (m(1) + off), y, m(3) + Math.cos(a) * (m(2) + off)];
}
/** A flat four pointed star lying on a gown. */
export function star(rows, y, a, size, colour, bones) {
  const out = [Math.sin(a), 0.2, Math.cos(a)], side = unit([Math.cos(a), 0, -Math.sin(a)]), c = onGown(rows, y, a, 0.024);
  const pts = [[0, 1], [0.24, 0.24], [0.75, 0], [0.24, -0.24], [0, -1], [-0.24, -0.24], [-0.75, 0], [-0.24, 0.24]].map(([u, v]) => add(add(c, side, u * size), [0, 1, 0], v * size));
  return { points: [...pts, add(c, out, 0.01)], faces: pts.map((_, i) => ({ v: [8, (i + 1) % 8, i], c: colour })), bones: Array(9).fill(bones(c)), open: true };
}
/** A mantle round the shoulders, its lower edge cut in tongues. */
export function mantle(colour, { y = 1.5, wide = 0.29, deep = 0.185, drop = 0.16, edge = colour, z = -0.02 } = {}) {
  const own = (p) => { const k = Math.min(0.55, Math.max(0, (Math.abs(p[0]) - 0.19) * 3.2)); return k ? [["chest", 1 - k], [p[0] > 0 ? "upperarm_l" : "upperarm_r", k]] : [["chest", 1]]; };
  const piece = loft([[y + 0.04, 0.1, 0.092, z + 0.01], [y - 0.02, wide * 0.72, deep * 0.82, z], [y - drop * 0.62, wide * 0.97, deep, z], [y - drop, wide * 1.04, deep * 1.06, z], [y - drop + 0.012, wide * 0.96, deep * 0.96, z]], own, { colour: (r) => (r >= 2 ? edge : colour), n: 16, top: false, bottom: false });
  piece.points = piece.points.map(([x, h, q], i) => (i >= 48 ? [x, h + (i % 2 ? 0.035 : -0.012), q] : [x, h, q]));
  return [piece];
}
