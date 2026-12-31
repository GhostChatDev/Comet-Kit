// The woman's body, drawn plane by plane for a height of 1.70 m, seven and a half heads high: the same tables as in hero-body.js.
import { skin, whole, pair, limb, share, add, along, unit, cross } from "./kit.js";
import { around, rowsAt } from "./wear.js";
import { trunk } from "./hero-body.js";

/** Where the joints lie in the drawn woman. */
export const WOMAN = {
  joints: { shoulder: [0.144, 1.36, -0.012], elbow: [0.307, 1.162, -0.022], wrist: [0.436, 0.966, 0.002], hip: [0.083, 0.9, -0.006], knee: [0.088, 0.482, 0.004], ankle: [0.092, 0.078, -0.02] },
  spine: { hips: 0.9, spine: 1.045, chest: 1.21, neck: 1.42, head: 1.485 }, head: { at: [0, 1.473, 0.02], high: 0.227 }, foot: { long: 0.24 },
};

// Half rings, from the middle of the front to the middle of the back.
export const TORSO_W = [
  [[0, 1.412, 0.022], [0.022, 1.414, 0.018], [0.036, 1.424, 0.002], [0.04, 1.432, -0.018], [0.036, 1.438, -0.036], [0.026, 1.444, -0.048], [0.014, 1.447, -0.054], [0, 1.448, -0.056]],
  [[0, 1.372, 0.052], [0.05, 1.386, 0.064], [0.1, 1.386, 0.048], [0.132, 1.376, 0.018], [0.134, 1.38, -0.034], [0.104, 1.4, -0.068], [0.05, 1.414, -0.084], [0, 1.406, -0.08]],
  [[0, 1.318, 0.08], [0.052, 1.326, 0.1], [0.11, 1.33, 0.086], [0.144, 1.318, 0.042], [0.146, 1.3, -0.012], [0.14, 1.318, -0.07], [0.068, 1.33, -0.108], [0, 1.32, -0.088]],
  [[0, 1.25, 0.096], [0.06, 1.246, 0.142], [0.112, 1.254, 0.122], [0.142, 1.262, 0.058], [0.14, 1.245, -0.008], [0.13, 1.24, -0.076], [0.066, 1.236, -0.106], [0, 1.236, -0.084]],
  [[0, 1.188, 0.082], [0.054, 1.18, 0.102], [0.096, 1.188, 0.084], [0.121, 1.196, 0.044], [0.126, 1.176, -0.008], [0.114, 1.166, -0.064], [0.058, 1.164, -0.088], [0, 1.164, -0.068]],
  [[0, 1.08, 0.068], [0.044, 1.078, 0.077], [0.076, 1.082, 0.06], [0.094, 1.078, 0.03], [0.1, 1.068, -0.008], [0.089, 1.06, -0.052], [0.048, 1.058, -0.068], [0, 1.058, -0.052]],
  [[0, 0.98, 0.077], [0.045, 0.978, 0.084], [0.094, 0.98, 0.067], [0.13, 0.975, 0.033], [0.144, 0.966, -0.012], [0.127, 0.962, -0.068], [0.062, 0.96, -0.092], [0, 0.968, -0.07]],
  [[0, 0.9, 0.07], [0.045, 0.892, 0.077], [0.1, 0.885, 0.066], [0.145, 0.885, 0.034], [0.163, 0.88, -0.014], [0.148, 0.862, -0.086], [0.072, 0.846, -0.108], [0, 0.868, -0.078]],
  [[0, 0.82, 0.03], [0.024, 0.815, 0.036], [0.07, 0.805, 0.05], [0.125, 0.8, 0.03], [0.144, 0.8, -0.014], [0.125, 0.79, -0.076], [0.06, 0.78, -0.09], [0, 0.808, -0.055]],
];
// Rings of six: front, front out, back out, back, back in, front in.
export const LEG_W = [
  [-0.04, [0.062, 0.076, 0.082, 0.088, 0.055, 0.054]], [0.1, [0.08, 0.09, 0.096, 0.1, 0.074, 0.068]], [0.42, [0.08, 0.08, 0.074, 0.07, 0.074, 0.078]], [0.8, [0.06, 0.056, 0.05, 0.046, 0.054, 0.06]],
  [1.02, [0.055, 0.046, 0.044, 0.042, 0.044, 0.049]], [1.32, [0.037, 0.047, 0.056, 0.057, 0.05, 0.04]], [2.06, [0.03, 0.03, 0.032, 0.036, 0.032, 0.03]],
];
// The arm grows out of HOLE, a ring drawn on the chest's side, so that the shoulder is one skin in every pose.
const HOLE = [[0.142, 1.32, 0.044], [0.128, 1.379, 0.024], [0.128, 1.384, -0.04], [0.138, 1.32, -0.072], [0.137, 1.272, -0.05], [0.137, 1.272, 0.026]];
export const ARM_W = [
  [0.02, [0.05, 0.053, 0.051, 0.05, 0.04, 0.044]], [0.22, [0.05, 0.055, 0.052, 0.048, 0.04, 0.044]], [0.48, [0.043, 0.042, 0.042, 0.044, 0.037, 0.04]],
  [0.96, [0.034, 0.033, 0.034, 0.037, 0.032, 0.033]], [1.24, [0.039, 0.042, 0.036, 0.034, 0.032, 0.036]], [1.96, [0.024, 0.021, 0.021, 0.024, 0.02, 0.021]],
];
export const armShareW = share([[-9, "upperarm_l"], [1.12, "forearm_l", 0.26]]);
export const legShareW = share([[-9, "hips"], [0.14, "thigh_l", 0.26], [1.1, "shin_l", 0.22], [2.0, "foot_l", 0.1]]);
const calf = (t) => [0, t > 1 ? -0.012 * Math.sin(Math.min(1, t - 1) * Math.PI) : 0];

/** Cloth round the arms or legs of the woman: rows of [t, how far off the limb, or six distances]. `side`: "l" or "r" makes one only. */
export function cuffs(J, which, rows, colour, { side, ...how } = {}) {
  const leg = which === "leg", base = leg ? LEG_W : ARM_W, joints = leg ? [J.hip, J.knee, J.ankle] : [J.shoulder, J.elbow, J.wrist], table = rows.map(([t, off]) => [t, rowsAt(base, [t])[0][1].map((v, i) => v + (Array.isArray(off) ? off[i] : off))]);
  const own = leg ? legShareW : armShareW, both = pair(skin(limb(joints, table, leg ? calf : undefined), (_, r) => own(table[r][0]), { colour, ...how }));
  return side ? [both[side === "l" ? 0 : 1]] : both;
}
/** Cloth that hangs from the hips and goes with the thighs: `long` how far down it is held, `most` how much it follows, `split` how much its sides differ. */
export const follows = ({ spine: Y }, { long = 0.17, most = 0.74, split = 0.5, wide = 0.12 } = {}) => (p) => { const down = Math.min(1, Math.max(0, (Y.hips - p[1]) / long)) * most, left = 0.5 + Math.min(split, Math.max(-split, p[0] / wide)); return [["hips", 1 - down], ["thigh_l", down * left], ["thigh_r", down * (1 - left)]].filter(([, v]) => v > 0); };
/** Cloth round the trunk of the woman. A row: [height, how far off]; each may be 8 numbers (front to back, both sides alike) or 14 (all round, first her left). `hang`: it moves with the legs. */
export function wrap(rows, F, colour, { hang = false, ...how } = {}) {
  const all = (v) => (Array.isArray(v) ? (v.length === 8 ? [...v, ...v.slice(1, 7).reverse()] : v) : Array(14).fill(v)), moves = follows(F);
  return skin(rows.map(([y, off]) => { const ys = all(y), offs = all(off); return ys.map((h, c) => { const [x, , z] = around(hang ? Math.max(h, 0.885) : h, offs[c], TORSO_W)[c]; return [x, h, z]; }); }), hang ? moves : (p) => trunk(p[1], F.spine), { colour, ...how });
}

/** A hand of few planes: palm, four fingers and a thumb with three sides, all with their two joints. */
export function handW(J, { palm = "skin", fingers = "skin" } = {}) {
  const { p: W, d, out, fore } = along([J.elbow, J.wrist], 1), at = (a, s, u) => add(add(add(W, d, a), fore, s), out, u), list = [];
  const ring = (a, s0, s1, t, lift = 0) => [at(a, s1, lift + t), at(a, s1, lift - t), at(a, s0, lift - t), at(a, s0, lift + t)], tri = (a, s, h, t, lift) => [at(a, s + h, lift + t), at(a, s, lift - t), at(a, s - h, lift + t)];
  list.push(skin([ring(-0.012, -0.021, 0.022, 0.015), ring(0.07, -0.035, 0.037, 0.012, 0.002)], (_, r) => (r ? [["hand_l", 1]] : [["hand_l", 0.6], ["forearm_l", 0.4]]), { colour: palm, top: true, bottom: true }));
  [["index", 0.027, 0.068], ["middle", 0.0095, 0.077], ["ring", -0.0085, 0.071], ["little", -0.026, 0.056]].forEach(([name, s, long]) => list.push(skin([tri(0.064, s, 0.0098, 0.011, 0.002), tri(0.066 + long * 0.52, s, 0.0088, 0.0095, 0.002), tri(0.068 + long, s, 0.004, 0.004, 0)], (_, r) => [[`${name}${r ? 2 : ""}_l`, 1]], { colour: fingers, bottom: true })));
  const t = [at(0.004, 0.018, -0.006), at(0.046, 0.05, -0.012), at(0.078, 0.06, -0.015)], side = unit(cross(unit([0, 1, 2].map((k) => t[1][k] - t[0][k])), out)), thumb = (p, r, k) => [add(add(p, side, r), out, k), add(p, out, -k), add(add(p, side, -r), out, k)];
  return [...list, skin([thumb(t[0], 0.016, 0.013), thumb(t[1], 0.0115, 0.01), thumb(t[2], 0.005, 0.005)], (_, r) => [[r ? "thumb2_l" : "thumb_l", 1]], { colour: fingers, bottom: true })];
}

/** A foot or a shoe: rows of [to the front, top, half width at the sole, height of the sole, half width of the top], turned out a little. */
export const BARE = [[-0.052, 0.09, 0.028, 0, 0.022], [0.024, 0.1, 0.032, 0, 0.024], [0.11, 0.036, 0.043, 0, 0.03], [0.17, 0.014, 0.028, 0, 0.022]];
export function footW(J, rows = BARE, colour = "skin", { turn = 0.14, inner = 0.85 } = {}) {
  const [x, , z] = J.ankle, at = (s, y, f) => [x + s * Math.cos(turn) + f * Math.sin(turn), y, z + f * Math.cos(turn) - s * Math.sin(turn)];
  return skin(rows.map(([f, top, w, low, up]) => [at(up, top * 0.94, f), at(w, low, f), at(-w * inner, low, f), at(-up, top, f)]), "foot_l", { colour, top: true, bottom: true, flip: true });
}

/** Neck: from inside the chest to inside the head. */
export const neckW = (colour = "skin") => skin([[1.405, 0.054, 0.05, -0.016], [1.44, 0.044, 0.045, -0.012], [1.51, 0.043, 0.046, 0]].map(([y, w, d, z]) => Array.from({ length: 6 }, (_, i) => { const a = ((i + 0.5) / 6) * 2 * Math.PI; return [Math.sin(a) * w, y - Math.cos(a) * 0.012, z + Math.cos(a) * d]; })), (_, r) => [[["chest", 0.5], ["neck", 0.5]], [["neck", 1]], [["neck", 0.4], ["head", 0.6]]][r], { colour, flip: true });

/** The whole bare body without a head; a colour may be a name or (row, column) => name, null leaves the plane out. */
export function bodyW({ joints: J, spine: Y }, { torso = "skin", arm = "skin", leg = "skin", palm = "skin", feet = "skin" } = {}) {
  const arms = [J.shoulder, J.elbow, J.wrist], legs = [J.hip, J.knee, J.ankle];
  return [
    skin(whole(TORSO_W), (p) => trunk(p[1], Y), { colour: torso, bottom: true }), neckW(),
    ...pair(skin([HOLE, ...limb(arms, ARM_W)], (_, r) => (r === 0 ? [["chest", 1]] : r === 1 ? [["upperarm_l", 0.75], ["chest", 0.25]] : armShareW(ARM_W[r - 1][0])), { colour: arm })), ...pair(skin(limb(legs, LEG_W, calf), (_, r) => legShareW(LEG_W[r][0]), { colour: leg })),
    ...handW(J, { palm }).flatMap(pair), ...(feet ? pair(footW(J, BARE, feet)) : []),
  ];
}
