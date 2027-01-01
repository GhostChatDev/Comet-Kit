// What every move is built from: a leg to its foot, an arm to its hand, a grip on a thing, inside human limits.
import { lerp, cl } from "./brush.js";
import { GROUND, twoBones, footAt, footSize } from "./bones.js";

const RAD = Math.PI / 180, { sin, cos, atan2, hypot } = Math;
export const soft = (k) => k * k * (3 - 2 * k);
// The same limits as our pixel people (tests/sprite_joints.test.mjs there), in degrees.
export const LIMITS = { elbow: 150, knee: 150, wrist: 75 };
export const STANCE = .6;                                            // this part of a step the foot is on the ground


// One foot over a step: x from 1 (in front) to -1, lift 0..1, pitch of the sole in degrees (plus = heel up).
export function footStep(u) {
  u = ((u % 1) + 1) % 1;
  if (u < STANCE) return { x: 1 - 2 * u / STANCE, lift: 0, pitch: u < .1 ? -16 * (1 - soft(u / .1)) : u > .36 ? 34 * soft((u - .36) / (STANCE - .36)) : 0 };
  const q = (u - STANCE) / (1 - STANCE), m = -.7, h = (2 * q ** 3 - 3 * q * q + 1) * -1 + (q ** 3 - 2 * q * q + q) * m + (3 * q * q - 2 * q ** 3) + (q ** 3 - q * q) * m;
  return { x: h, lift: sin(Math.PI * q) ** 1.2, pitch: lerp(34, -16, soft(q)) };
}
export const strideOf = (J) => (GROUND - J.hip[1]) * lerp(.36, .2, J.old);      // half a step


// `limp`: how high the foot is when its toes hang.
export const legTo = (J0, J, r, side, x, lift, pitch, limp = 12) => {
  const l0 = J0[side], l = J[side], f = footSize(r, J0);
  l.ankle = [x, GROUND - lift]; l.pitch = pitch * RAD; l.toe = cl(1 - lift / limp);
  const end0 = footAt(l0, f)(0, 60), end = footAt(l, f)(0, 60), a = hypot(l0.knee[0] - l0.hip[0], l0.knee[1] - l0.hip[1]), b = hypot(end0[0] - l0.knee[0], end0[1] - l0.knee[1]);
  [l.knee] = twoBones(l.hip, end, a, b, -1);
  l.shin = atan2(l.knee[1] - end[1], l.knee[0] - end[0]) - atan2(l0.knee[1] - end0[1], l0.knee[0] - end0[0]); l.far = hypot(end[0] - l.hip[0], end[1] - l.hip[1]) / (a + b);
};
// How far the hip may sink or rise so that the leg, its foot flat or tipped at x, is stretched to q of its length.
export const need = (J0, r, side, hx, x, pitch, q, lift = 0) => {
  const l = J0[side], f = footSize(r, J0), e0 = footAt(l, f)(0, 60), e = footAt({ ankle: [x, GROUND - lift], pitch: pitch * RAD, toe: 1 }, f)(0, 60);
  const long = q * (hypot(l.knee[0] - l.hip[0], l.knee[1] - l.hip[1]) + hypot(e0[0] - l.knee[0], e0[1] - l.knee[1]));
  return e[1] - Math.sqrt(Math.max(1, long * long - (e[0] - hx) ** 2)) - l.hip[1];
};
export const armTo = (J, side, goal, bend) => { const a = J[side]; [a.elbow, a.wrist] = twoBones(a.shoulder, goal, J.upper, J.fore, bend); };
// an arm that hangs: how far it swings forward and how far the elbow is bent, in degrees
export const armSwing = (J, side, swing, bent) => {
  const a = J[side], u = swing * RAD, v = (swing + bent) * RAD;
  a.elbow = [a.shoulder[0] + sin(u) * J.upper, a.shoulder[1] + cos(u) * J.upper]; a.wrist = [a.elbow[0] + sin(v) * J.fore, a.elbow[1] + cos(v) * J.fore];
};
// The far hand goes to where the thing is held; what is out of reach comes to the hand instead, and no wrist is wrung.
export const grip = (J, [x, y], angle) => {
  for (let i = 0; i < 6; i++) {
    armTo(J, "far", [x - J.palm * cos(angle), y - J.palm * sin(angle) + 2], J.bendFar);
    const { elbow: e, wrist: w } = J.far, fore = atan2(w[1] - e[1], w[0] - e[0]), d = atan2(sin(angle - fore), cos(angle - fore)), most = (LIMITS.wrist - .5) * RAD;
    J.angle = angle; if (Math.abs(d) <= most) break; J.angle = angle = fore + Math.sign(d) * most;
  }
  const [a, b] = J.far.wrist; J.grip = [a + J.palm * cos(J.angle), b + J.palm * sin(J.angle) - 2];
};
// What stands on the ground beside them.
export const PLANTED = ["peel", "stick"];

