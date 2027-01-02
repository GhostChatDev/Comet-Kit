// The man's body, drawn plane by plane for a height of 1.80 m: chest, belly, back, arms, legs, hands and feet.
import { skin, whole, pair, limb, share, add, along, unit, cross } from "./kit.js";

// Half rings, from the middle of the front to the middle of the back.
export const TORSO = [
  [[0, 1.5, 0.045], [0.035, 1.505, 0.042], [0.058, 1.515, 0.014], [0.064, 1.522, -0.018], [0.06, 1.53, -0.05], [0.046, 1.537, -0.072], [0.025, 1.54, -0.086], [0, 1.54, -0.09]],
  [[0, 1.458, 0.07], [0.052, 1.474, 0.092], [0.122, 1.488, 0.078], [0.178, 1.486, 0.03], [0.18, 1.494, -0.024], [0.13, 1.512, -0.075], [0.062, 1.516, -0.104], [0, 1.504, -0.1]],
  [[0, 1.41, 0.1], [0.07, 1.428, 0.13], [0.14, 1.434, 0.12], [0.198, 1.418, 0.066], [0.208, 1.402, -0.01], [0.178, 1.424, -0.098], [0.088, 1.436, -0.142], [0, 1.42, -0.112]],
  [[0, 1.345, 0.112], [0.056, 1.334, 0.16], [0.138, 1.352, 0.158], [0.2, 1.368, 0.092], [0.214, 1.336, 0], [0.198, 1.342, -0.1], [0.106, 1.322, -0.15], [0, 1.33, -0.106]],
  [[0, 1.288, 0.104], [0.062, 1.262, 0.142], [0.13, 1.28, 0.138], [0.184, 1.318, 0.08], [0.2, 1.262, -0.006], [0.182, 1.25, -0.098], [0.09, 1.25, -0.124], [0, 1.25, -0.09]],
  [[0, 1.258, 0.092], [0.056, 1.244, 0.112], [0.108, 1.256, 0.104], [0.158, 1.286, 0.06], [0.18, 1.2, -0.006], [0.156, 1.166, -0.08], [0.078, 1.17, -0.1], [0, 1.17, -0.072]],
  [[0, 1.186, 0.094], [0.05, 1.182, 0.118], [0.098, 1.192, 0.094], [0.138, 1.166, 0.05], [0.152, 1.12, 0], [0.13, 1.098, -0.066], [0.066, 1.104, -0.086], [0, 1.104, -0.06]],
  [[0, 1.112, 0.088], [0.05, 1.106, 0.11], [0.088, 1.114, 0.084], [0.122, 1.09, 0.042], [0.138, 1.06, 0], [0.126, 1.046, -0.066], [0.066, 1.05, -0.084], [0, 1.05, -0.06]],
  [[0, 1.02, 0.086], [0.048, 1.018, 0.1], [0.098, 1.026, 0.086], [0.144, 1.014, 0.044], [0.162, 0.99, -0.006], [0.148, 0.985, -0.08], [0.072, 0.985, -0.102], [0, 0.995, -0.076]],
  [[0, 0.93, 0.084], [0.05, 0.925, 0.09], [0.11, 0.915, 0.078], [0.158, 0.915, 0.038], [0.176, 0.905, -0.012], [0.158, 0.895, -0.094], [0.076, 0.885, -0.128], [0, 0.905, -0.092]],
  [[0, 0.855, 0.03], [0.03, 0.85, 0.034], [0.07, 0.85, 0.034], [0.1, 0.85, 0.02], [0.11, 0.85, -0.01], [0.1, 0.845, -0.05], [0.05, 0.84, -0.07], [0, 0.85, -0.04]],
];
// Rings of eight: front, front out, out, back out, back, back in, in, front in.
export const LEG = [
  [-0.12, [0.075, 0.08, 0.085, 0.085, 0.085, 0.06, 0.04, 0.055]], [0.06, [0.092, 0.094, 0.09, 0.094, 0.1, 0.086, 0.07, 0.078]], [0.32, [0.096, 0.096, 0.088, 0.082, 0.084, 0.08, 0.082, 0.09]],
  [0.58, [0.086, 0.086, 0.076, 0.07, 0.068, 0.068, 0.074, 0.084]], [0.8, [0.07, 0.066, 0.06, 0.054, 0.05, 0.056, 0.064, 0.072]], [0.94, [0.062, 0.054, 0.048, 0.046, 0.042, 0.046, 0.05, 0.056]],
  [1.06, [0.058, 0.05, 0.045, 0.045, 0.046, 0.046, 0.046, 0.05]], [1.26, [0.044, 0.05, 0.057, 0.064, 0.066, 0.064, 0.058, 0.046]], [1.52, [0.04, 0.042, 0.044, 0.05, 0.05, 0.046, 0.044, 0.04]], [1.86, [0.035, 0.034, 0.032, 0.034, 0.038, 0.034, 0.032, 0.034]], [2.02, [0.04, 0.037, 0.035, 0.038, 0.044, 0.038, 0.035, 0.037]],
];
export const ARM = [
  [-0.34, [0.05, 0.022, 0.008, 0.022, 0.05, 0.05, 0.05, 0.05]], [-0.1, [0.074, 0.062, 0.046, 0.056, 0.07, 0.066, 0.06, 0.068]], [0.14, [0.074, 0.084, 0.082, 0.078, 0.07, 0.062, 0.054, 0.066]],
  [0.4, [0.058, 0.06, 0.06, 0.06, 0.06, 0.054, 0.048, 0.054]], [0.64, [0.062, 0.054, 0.048, 0.056, 0.06, 0.052, 0.046, 0.056]], [0.9, [0.046, 0.044, 0.042, 0.046, 0.048, 0.044, 0.042, 0.044]],
  [1.04, [0.046, 0.05, 0.05, 0.046, 0.046, 0.042, 0.042, 0.046]], [1.24, [0.052, 0.056, 0.05, 0.046, 0.046, 0.044, 0.042, 0.05]], [1.56, [0.042, 0.042, 0.038, 0.036, 0.036, 0.034, 0.034, 0.038]], [1.96, [0.031, 0.029, 0.024, 0.027, 0.031, 0.027, 0.022, 0.027]],
];

/** Shares of the spine's bones by height. */
export function trunk(y, Y) {
  const steps = [["hips", Y.hips], ["spine", Y.spine], ["chest", Y.chest], ["neck", Y.neck]];
  for (let i = 0; i < 3; i += 1) { const [a, from] = steps[i], [b, to] = steps[i + 1]; if (y <= to || i === 2) { const k = Math.min(1, Math.max(0, (y - from) / (to - from || 1))), s = k * k * (3 - 2 * k); return s <= 0.02 ? [[a, 1]] : s >= 0.98 ? [[b, 1]] : [[a, 1 - s], [b, s]]; } }
  return [["chest", 1]];
}

/** A hand of blocks: palm, four fingers of two pieces, a thumb. Along the arm, its thumb to the front. */
export function hand(J, size = 1, colour = "skin", lean = false) {
  const { p: W, d, out, fore } = along([J.elbow, J.wrist], 1), at = (a, s, u) => add(add(add(W, d, a * size), fore, s * size), out, u * size), out4 = [];
  const box = (list, bones, c = colour) => skin(list, bones, { colour: c, top: true, bottom: true });
  const ring = (a, s0, s1, t, lift = 0) => [at(a, s1, lift + t), at(a, s1, lift - t), at(a, s0, lift - t), at(a, s0, lift + t)];
  out4.push(box([ring(-0.012, -0.027, 0.029, 0.019), ring(0.03, -0.037, 0.04, 0.019, 0.001), ring(0.082, -0.042, 0.044, 0.015, 0.003)], (_, r) => (r ? [["hand_l", 1]] : [["hand_l", 0.6], ["forearm_l", 0.4]])));
  [["index", 0.033, 0.074], ["middle", 0.0115, 0.084], ["ring", -0.0105, 0.077], ["little", -0.0315, 0.06]].forEach(([name, s, long]) => {
    const a = 0.076, h = 0.0098;
    if (lean) { out4.push(box([ring(a, s - h, s + h, 0.0115, 0.003), ring(a + long, s - h * 0.75, s + h * 0.75, 0.007, -0.001)], (_, i) => [[i ? `${name}2_l` : `${name}_l`, 1]])); return; }
    const r = [ring(a, s - h, s + h, 0.0115, 0.003), ring(a + long * 0.52, s - h, s + h, 0.0105, 0.002), ring(a + long, s - h * 0.7, s + h * 0.7, 0.0065, -0.001)];
    out4.push(box(r, (_, i) => [[i ? `${name}2_l` : `${name}_l`, 1]]));
  });
  const t0 = at(0.006, 0.026, -0.008), t1 = at(0.052, 0.06, -0.014), t2 = at(0.088, 0.073, -0.016), side = unit(cross(unit([t1[0] - t0[0], t1[1] - t0[1], t1[2] - t0[2]]), out));
  const thumb = (p, r, k = 0.012) => [add(add(p, side, r), out, k), add(add(p, side, r), out, -k), add(add(p, side, -r), out, -k), add(add(p, side, -r), out, k)];
  out4.push(box(lean ? [thumb(t0, 0.02, 0.015), thumb(t2, 0.009, 0.008)] : [thumb(t0, 0.02, 0.015), thumb(t1, 0.0125), thumb(t2, 0.008, 0.007)], (_, i) => [[i === 0 ? "thumb_l" : i === 1 ? "thumb2_l" : "thumb2_l", 1]]));
  return out4;
}

/** A bare foot with a split between the big toe and the rest. */
export function foot(J, colour = "skin", lean = false) {
  const [x, , z] = J.ankle, turn = 0.16, at = (s, y, f) => [x + s * Math.cos(turn) + f * Math.sin(turn), y, z + f * Math.cos(turn) - s * Math.sin(turn)];
  const row = (f, y, wide, low, inn = wide) => [at(0, y, f), at(wide * 0.72, y * 0.86 + low * 0.14, f), at(wide, low + (y - low) * 0.3, f), at(wide * 0.9, low, f), at(-inn * 0.9, low, f), at(-inn, low + (y - low) * 0.3, f), at(-inn * 0.72, y * 0.88 + low * 0.12, f)];
  if (lean) return [skin([row(-0.062, 0.05, 0.022, 0.006), row(-0.05, 0.088, 0.034, 0), row(0.012, 0.105, 0.037, 0), row(0.115, 0.052, 0.049, 0), row(0.19, 0.026, 0.044, 0)], "foot_l", { colour, top: true, bottom: true, flip: true })];
  const f = skin([row(-0.062, 0.05, 0.022, 0.006), row(-0.05, 0.085, 0.034, 0), row(0.01, 0.105, 0.037, 0), row(0.06, 0.076, 0.041, 0.006), row(0.115, 0.05, 0.049, 0), row(0.15, 0.034, 0.05, 0)], (p, r) => [["foot_l", 1]], { colour, top: true, bottom: true, flip: true }), toes = [];
  for (const [s, wide, long, h] of [[-0.031, 0.018, 0.05, 0.026], [-0.0045, 0.0085, 0.046, 0.02], [0.0135, 0.0085, 0.04, 0.019], [0.03, 0.0085, 0.032, 0.018], [0.0445, 0.007, 0.022, 0.016]]) {
    const r = (f, k, y) => [at(s + wide * k, y, f), at(s + wide * k, 0, f), at(s - wide * k, 0, f), at(s - wide * k, y, f)];
    toes.push(skin([r(0.142, 1, h + 0.006), r(0.142 + long * 0.6, 1, h), r(0.142 + long, 0.7, h * 0.45)], "foot_l", { colour, bottom: true }));
  }
  return [f, ...toes];
}

// The rows that the lean body keeps: about 970 triangles without the head.
const KEEP = { torso: [0, 1, 2, 3, 4, 5, 6, 8, 9, 10], arm: [0, 2, 3, 5, 6, 7, 9], leg: [0, 1, 3, 5, 6, 7, 9, 10] };
const rowsOf = (table, keep, lean) => (lean ? keep.map((i) => table[i]) : table), named = (colour, keep, lean) => (lean && typeof colour === "function" ? (r, c) => colour(keep[r], c) : colour);

/** The whole bare body without a head. `lean`: fewer rows, simple hands and feet. colours: names for { torso(row, column), arm(row, column), leg(row, column) }. */
export function body(J, Y, { torso = "skin", arm = "skin", leg = "skin", hands = "skin", feet = "skin", lean = false } = {}) {
  const T = rowsOf(TORSO, KEEP.torso, lean), A = rowsOf(ARM, KEEP.arm, lean), L = rowsOf(LEG, KEEP.leg, lean);
  const arms = [J.shoulder, J.elbow, J.wrist], legs = [J.hip, J.knee, J.ankle], armShare = share([[-9, "chest"], [0.02, "upperarm_l", 0.2], [1.1, "forearm_l", 0.24]]), legShare = share([[-9, "hips"], [0.16, "thigh_l", 0.26], [1.1, "shin_l", 0.22], [2.02, "foot_l", 0.1]]);
  return [
    skin(whole(T), (p) => trunk(p[1], Y), { colour: named(torso, KEEP.torso, lean), top: false, bottom: true }),
    ...pair(skin(limb(arms, A), (_, r) => armShare(A[r][0]), { colour: named(arm, KEEP.arm, lean) })), ...pair(skin(limb(legs, L, (t) => [0, t > 1 ? -0.012 * Math.sin(Math.min(1, t - 1) * Math.PI) : 0]), (_, r) => legShare(L[r][0]), { colour: named(leg, KEEP.leg, lean) })),
    ...hand(J, 1, hands, lean).flatMap(pair), ...foot(J, feet, lean).flatMap(pair),
  ];
}

/** The middle of a closed hand and its own directions: along the arm, out (the back of the hand), fore (the thumb's side). */
export function gripOf(J, size = 1) { const g = along([J.elbow, J.wrist], 1); return { ...g, p: add(add(g.p, g.d, 0.078 * size), g.out, -0.026 * size) }; }
/** A closed fist that holds something: it stays shut in every move, so all of it hangs on the hand's bone. */
export function fist(J, size = 1, colour = "skin") {
  const { p: W, d, out, fore } = along([J.elbow, J.wrist], 1), at = (a, s, u) => add(add(add(W, d, a * size), fore, s * size), out, u * size), list = [];
  const box = (rows, bones = "hand_l", how = {}) => list.push(skin(rows, bones, { colour, top: true, bottom: true, ...how })), ring = (a, w, lift, t, s = 0) => [at(a, s + w, lift + t), at(a, s + w, lift - t), at(a, s - w, lift - t), at(a, s - w, lift + t)];
  box([ring(-0.02, 0.029, 0, 0.022), ring(0.03, 0.043, 0.004, 0.02), ring(0.094, 0.047, 0.004, 0.017)], (_, r) => (r ? [["hand_l", 1]] : [["hand_l", 0.6], ["forearm_l", 0.4]]));
  // Each finger: over the knuckle, round the front and back into the palm.
  for (const [s, k] of [[0.0355, 1], [0.012, 1.06], [-0.0115, 1], [-0.0345, 0.88]]) {
    const w = 0.0112, f = (a0, u0, a1, u1) => [at(a0, s + w, u0), at(a1, s + w * 0.8, u1), at(a1, s - w * 0.8, u1), at(a0, s - w, u0)];
    box([f(0.082, 0.024, 0.076, 0.0), f(0.114 * k, 0.012, 0.094, -0.012), f(0.112 * k, -0.05, 0.092, -0.036), f(0.058, -0.064, 0.064, -0.04)], "hand_l", { top: false });
  }
  const t = (a, s, u, w, h) => [at(a - w, s, u - h), at(a + w, s, u - h), at(a + w, s, u + h), at(a - w, s, u + h)];
  box([[at(0.0, 0.03, 0.016), at(0.05, 0.034, 0.014), at(0.05, 0.034, -0.016), at(0.0, 0.03, -0.016)], [at(0.03, 0.062, -0.012), at(0.062, 0.06, -0.012), at(0.06, 0.05, -0.04), at(0.028, 0.05, -0.036)], t(0.066, 0.036, -0.072, 0.014, 0.01), t(0.07, 0.004, -0.076, 0.009, 0.007)]);
  return list;
}
