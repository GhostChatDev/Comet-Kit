// Fighting moves for every low poly person: a guard that goes round, and jab, cross, kick, block and hit, which all begin
// and end in that guard, so a game can play one after the other. Feet and hands are set to places (a leg and an arm find
// their own bend), so a foot that stands does not slide, whatever the size of the person.
import { close, mul, spin, turn } from "../smooth/sculpt/person-moves.js";

const RAD = Math.PI / 180, { acos, cos, hypot, max, min, sin } = Math;
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), sub = (a, b) => add(a, b, -1), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], long = (a) => hypot(...a);
const unit = (a) => { const l = long(a) || 1; return a.map((v) => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const back = (q) => [-q[0], -q[1], -q[2], q[3]], off = (a, n) => unit(sub(a, n.map((v) => v * dot(a, n)))), about = (n, d) => { const h = (d * RAD) / 2; return [...n.map((v) => v * sin(h)), cos(h)]; };
const mix = (a, b, k) => { const s = a.reduce((t, v, i) => t + v * b[i], 0) < 0 ? -1 : 1, q = a.map((v, i) => v * (1 - k) + s * b[i] * k), l = hypot(...q); return q.map((v) => v / l); };
/** The turn that brings the direction d with the hinge a to the direction e with the hinge b. */
const bring = (d, a, e, b) => {
  const A = [d, a, cross(d, a)], B = [e, b, cross(e, b)], m = (r, c) => B[0][r] * A[0][c] + B[1][r] * A[1][c] + B[2][r] * A[2][c], t = m(0, 0) + m(1, 1) + m(2, 2);
  const q = t > 0 ? [m(2, 1) - m(1, 2), m(0, 2) - m(2, 0), m(1, 0) - m(0, 1), 1 + t] : m(0, 0) > m(1, 1) && m(0, 0) > m(2, 2) ? [1 + m(0, 0) - m(1, 1) - m(2, 2), m(0, 1) + m(1, 0), m(0, 2) + m(2, 0), m(2, 1) - m(1, 2)]
    : m(1, 1) > m(2, 2) ? [m(0, 1) + m(1, 0), 1 + m(1, 1) - m(0, 0) - m(2, 2), m(1, 2) + m(2, 1), m(0, 2) - m(2, 0)] : [m(0, 2) + m(2, 0), m(1, 2) + m(2, 1), 1 + m(2, 2) - m(0, 0) - m(1, 1), m(1, 0) - m(0, 1)];
  const l = hypot(...q); return q.map((v) => v / l);
};

// A pose. Places of hips and feet count in leg lengths, those of the hands in arm lengths from between the shoulders; x is
// his left, z the front. hips, chest, head: [turned to his left, leaning forward, tilted]. foot: [x, height, z, turned, heel up].
// point 1: a foot in the air that sits straight on its leg with the toes pointed; its place is then that of the ankle.
// knee, elbow: where the joint points. fist 0 to 1, palm: how far the fist turns over (0: the palms look at each other), wrist: bent up.
const GUARD = {
  at: [0, -0.15, 0.02], hips: [-42, 4, 0], chest: [-38, 9, 0], head: [-6, 5, 2],
  footL: [0.1, 0, 0.36, -8, 0], footR: [-0.16, 0, -0.36, -62, 12], kneeL: [0.1, 0, 1], kneeR: [-0.85, 0, 0.6],
  handL: [0.12, 0.02, 0.64], handR: [-0.17, -0.04, 0.38], elbowL: [0.5, -1, 0], elbowR: [-0.7, -1, 0], fist: [0.9, 1], palm: [0, 0], wrist: [0, 0], point: [0, 0],
};
const POINTED = turn(36, 0, 0), guard = (own = {}) => ({ ...GUARD, ...own });
const CHAMBER = { at: [0.07, -0.05, 0.12], hips: [30, -6, 10], chest: [4, 2, 6], head: [0, 4, 0], footL: [0.1, 0, 0.36, 40, 0], footR: [-0.16, 0.72, 0.2, 20, 50], point: [0, 1], kneeL: [0.6, 0, 1], kneeR: [-0.6, 0.35, 1], handL: [0.1, -0.02, 0.5], handR: [-0.16, -0.06, 0.34] };
const FIGHT = {
  guard: { seconds: 1.2, frames: 24, keys: [[0, guard()], [0.5, guard({ at: [0.01, -0.185, 0.035], chest: [-36, 11, 0], handL: [0.13, -0.01, 0.625], handR: [-0.17, -0.065, 0.37] })], [1, guard()]] },
  jab: { seconds: 0.42, frames: 20, keys: [[0, guard()], [0.14, guard({ at: [0, -0.17, -0.02], chest: [-30, 8, 0], handL: [0.06, -0.02, 0.55] })],
    [0.38, guard({ at: [0, -0.17, 0.15], hips: [-54, 7, 0], chest: [-64, 13, 0], head: [-4, 8, 0], footR: [-0.16, 0, -0.36, -62, 24], handL: [-0.02, 0.04, 1.12], handR: [-0.06, -0.02, 0.27], elbowL: [1, -0.5, 0], fist: [1, 1], palm: [12, 0] })],
    [0.5, guard({ at: [0, -0.17, 0.14], hips: [-53, 7, 0], chest: [-62, 13, 0], head: [-4, 8, 0], footR: [-0.16, 0, -0.36, -62, 23], handL: [-0.02, 0.035, 1.1], handR: [-0.06, -0.02, 0.27], elbowL: [1, -0.5, 0], fist: [1, 1], palm: [12, 0] })], [1, guard()]] },
  cross: { seconds: 0.56, frames: 24, keys: [[0, guard()], [0.18, guard({ at: [-0.02, -0.19, -0.05], hips: [-52, 3, 0], chest: [-54, 6, 0], handR: [-0.14, -0.08, 0.24] })],
    [0.42, guard({ at: [0.03, -0.2, 0.17], hips: [18, 8, 0], chest: [42, 17, 0], head: [2, 10, 0], footL: [0.1, 0, 0.36, 6, 0], footR: [-0.16, 0, -0.36, -12, 42], kneeR: [-0.15, -0.2, 1], handL: [0.1, 0, 0.26], handR: [0.03, 0.03, 1.13], elbowR: [-1, -0.5, 0], fist: [1, 1], palm: [0, 12] })],
    [0.52, guard({ at: [0.03, -0.2, 0.165], hips: [17, 8, 0], chest: [40, 17, 0], head: [2, 10, 0], footL: [0.1, 0, 0.36, 6, 0], footR: [-0.16, 0, -0.36, -13, 41], kneeR: [-0.15, -0.2, 1], handL: [0.1, 0, 0.26], handR: [0.03, 0.025, 1.11], elbowR: [-1, -0.5, 0], fist: [1, 1], palm: [0, 12] })], [1, guard()]] },
  kick: { seconds: 0.95, frames: 34, keys: [[0, guard()], [0.14, guard({ at: [0.03, -0.19, 0.1], hips: [-30, 8, 0], chest: [-34, 12, 0] })], [0.32, guard(CHAMBER)],
    [0.46, guard({ ...CHAMBER, at: [0.09, -0.075, 0.16], hips: [62, -18, 22], chest: [34, -14, 16], head: [-2, 2, 4], footL: [0.1, 0, 0.36, 76, 8], kneeL: [0.9, 0, 0.55], footR: [0.02, 1.64, 0.86, 50, 62], kneeR: [-1, 0.6, 0.4], handL: [0.3, 0, 0.5], elbowL: [1, -0.7, 0.1], handR: [-0.52, -0.42, 0.1], elbowR: [-0.5, 0.2, -1] })],
    [0.53, guard({ ...CHAMBER, at: [0.09, -0.075, 0.16], hips: [64, -18, 22], chest: [36, -14, 16], head: [-2, 2, 4], footL: [0.1, 0, 0.36, 78, 8], kneeL: [0.9, 0, 0.55], footR: [0.06, 1.62, 0.86, 52, 62], kneeR: [-1, 0.6, 0.4], handL: [0.3, 0, 0.5], elbowL: [1, -0.7, 0.1], handR: [-0.54, -0.44, 0.08], elbowR: [-0.5, 0.2, -1] })],
    [0.68, guard({ ...CHAMBER, footR: [-0.12, 0.74, 0.28, 24, 50] })], [0.86, guard({ at: [0.02, -0.19, 0.03], footR: [-0.17, 0.03, -0.3, -50, 26] })], [1, guard()]] },
  block: { seconds: 0.6, frames: 22, keys: [[0, guard()], [0.22, guard({ at: [0, -0.24, -0.06], hips: [-36, 8, 0], chest: [-20, 15, 0], head: [-4, 15, 0], handL: [0.12, 0.3, 0.4], handR: [-0.12, 0.25, 0.37], elbowL: [0.25, -1, 0.5], elbowR: [-0.25, -1, 0.5], fist: [1, 1], palm: [0, 0] })],
    [0.34, guard({ at: [0, -0.26, -0.1], hips: [-36, 6, 0], chest: [-20, 11, 0], head: [-4, 13, 0], handL: [0.12, 0.28, 0.35], handR: [-0.12, 0.23, 0.32], elbowL: [0.25, -1, 0.5], elbowR: [-0.25, -1, 0.5], fist: [1, 1], palm: [0, 0] })],
    [0.6, guard({ at: [0, -0.23, -0.05], hips: [-36, 8, 0], chest: [-21, 14, 0], head: [-4, 14, 0], handL: [0.12, 0.29, 0.4], handR: [-0.12, 0.24, 0.37], elbowL: [0.25, -1, 0.5], elbowR: [-0.25, -1, 0.5], fist: [1, 1], palm: [0, 0] })], [1, guard()]] },
  hit: { seconds: 0.62, frames: 24, keys: [[0, guard()], [0.16, guard({ at: [-0.03, -0.14, -0.16], hips: [-50, -8, -3], chest: [-64, -20, -6], head: [-52, -24, -12], footL: [0.1, 0, 0.36, -8, 0], handL: [0.3, -0.16, 0.52], handR: [-0.34, -0.36, 0.3], fist: [0.35, 0.4] })],
    [0.34, guard({ at: [-0.02, -0.2, -0.13], hips: [-48, 2, -2], chest: [-56, -6, -4], head: [-36, -2, -8], handL: [0.24, -0.22, 0.5], handR: [-0.26, -0.3, 0.3], fist: [0.5, 0.6] })], [0.62, guard({ at: [0, -0.2, -0.03], hips: [-44, 8, 0], chest: [-42, 16, 0], head: [-12, 14, 0] })], [1, guard()]] },
};
export const FIGHTS = Object.keys(FIGHT);

/** The drawn numbers at t, on a line that flows through the keys and never swings past one. */
function between(keys, t) {
  let i = 0; while (i < keys.length - 2 && keys[i + 1][0] <= t) i += 1;
  const at = (n, k, j) => (j === null ? keys[n][1][k] : keys[n][1][k][j]), slope = (n, k, j) => {
    if (n === 0 || n === keys.length - 1) return 0;
    const a = (at(n, k, j) - at(n - 1, k, j)) / (keys[n][0] - keys[n - 1][0]), b = (at(n + 1, k, j) - at(n, k, j)) / (keys[n + 1][0] - keys[n][0]);
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  const h = keys[i + 1][0] - keys[i][0], q = (t - keys[i][0]) / h, one = (k, j) => { const a = at(i, k, j), b = at(i + 1, k, j); return a + (b - a) * q * q * (3 - 2 * q) + h * q * (1 - q) * ((1 - q) * slope(i, k, j) - q * slope(i + 1, k, j)); };
  return Object.fromEntries(Object.entries(keys[i][1]).map(([k, v]) => [k, v.map((_, j) => one(k, j))]));
}

/** Two bones that reach from a joint to a place: their turns in the world. side: the way the hinge bends at rest. */
function reach(from, to, pole, first, second, hinge) {
  const a = long(first), b = long(second), way = sub(to, from), far = min(max(long(way), Math.abs(a - b) * 1.02 + 1e-4), (a + b) * 0.995), d = unit(way), p = off(pole, d), k = acos(min(1, max(-1, (a * a + far * far - b * b) / (2 * a * far))));
  const u = add(d.map((v) => v * cos(k)), p, sin(k)), mid = add(from, u, a), f = unit(sub(add(from, d, far), mid)), n = unit(cross(p, d)), fu = unit(first), fs = unit(second);
  return [bring(fu, off(hinge, fu), u, off(n, u)), bring(fs, off(hinge, fs), f, off(n, f))];
}

/** All fighting moves for these bones, ready for the file. arms: turns of an arm that carries something; it keeps them. */
export function fightMoves(bones, { foot, joints: J }, arms = {}) {
  const at = Object.fromEntries(bones.map((b) => [b.name, b.at])), leg = J.hip[1] - J.ankle[1], arm = long(sub(J.elbow, J.shoulder)) + long(sub(J.wrist, J.elbow)), ball = [0, -J.ankle[1], foot.long * 0.45];
  const frame = (p) => {
    const out = {}, W = {}, P = { hips: add(at.hips, p.at, leg) }, body = ([y, x, z]) => mul(turn(0, y, 0), turn(x, 0, z));
    W.hips = body(p.hips); W.chest = body(p.chest); W.head = body(p.head); W.spine = mix(W.hips, W.chest, 0.5); W.neck = mix(W.chest, W.head, 0.5);
    for (const [name, from] of [["spine", "hips"], ["chest", "spine"]]) P[name] = add(P[from], spin(W[from], sub(at[name], at[from])));
    out.hips = W.hips; out.spine = mul(back(W.hips), W.spine); out.chest = mul(back(W.spine), W.chest); out.neck = mul(back(W.chest), W.neck); out.head = mul(back(W.neck), W.head);
    for (const [s, S, k, i] of [["l", "L", 1, 0], ["r", "R", -1, 1]]) {
      const [fx, fy, fz, way, heel] = p[`foot${S}`], sole = mul(turn(0, way, 0), turn(heel, 0, 0)), hip = add(P.hips, spin(W.hips, sub(at[`thigh_${s}`], at.hips)));
      // The ball of the foot stands on its place; the heel turns and lifts round it.
      const ankle = sub([fx * leg, fy * leg, at.hips[2] + fz * leg], spin(sole, ball).map((v) => v * (1 - p.point[i]))), [thigh, shin] = reach(hip, ankle, p[`knee${S}`], sub(at[`shin_${s}`], at[`thigh_${s}`]), sub(at[`foot_${s}`], at[`shin_${s}`]), [1, 0, 0]);
      out[`thigh_${s}`] = mul(back(W.hips), thigh); out[`shin_${s}`] = mul(back(thigh), shin); out[`foot_${s}`] = mix(mul(back(shin), sole), POINTED, p.point[i]);
      if (arms[`upperarm_${s}`]) { for (const b of ["upperarm", "forearm", "hand"]) if (arms[`${b}_${s}`]) out[`${b}_${s}`] = arms[`${b}_${s}`]; close(out, s, k, 0); for (const b of Object.keys(out)) if (arms[b]) out[b] = arms[b]; continue; }
      const mid = add(P.chest, spin(W.chest, sub([0, J.shoulder[1], J.shoulder[2]], at.chest))), joint = add(P.chest, spin(W.chest, sub(at[`upperarm_${s}`], at.chest))), fore = sub(at[`hand_${s}`], at[`forearm_${s}`]);
      const [upper, low] = reach(joint, add(mid, p[`hand${S}`], arm), p[`elbow${S}`], sub(at[`forearm_${s}`], at[`upperarm_${s}`]), fore, [-1, 0, 0]), over = k * p.palm[i];
      out[`upperarm_${s}`] = mul(back(W.chest), upper); out[`forearm_${s}`] = mul(mul(back(upper), low), about(unit(fore), over * 0.55)); out[`hand_${s}`] = mul(about(unit(fore), over * 0.45), turn(0, 0, k * p.wrist[i]));
      close(out, s, k, p.fist[i]);
    }
    return { out, hips: P.hips };
  };
  return FIGHTS.map((name) => {
    const { seconds, frames, keys } = FIGHT[name], all = Array.from({ length: frames + 1 }, (_, i) => frame(between(keys, i / frames)));
    return { name, times: all.map((_, i) => (i / frames) * seconds), tracks: [{ bone: "hips", path: "translation", values: all.flatMap((f) => f.hips) }, ...bones.map((b) => ({ bone: b.name, path: "rotation", values: all.flatMap((f) => f.out[b.name] || [0, 0, 0, 1]) }))] };
  });
}
