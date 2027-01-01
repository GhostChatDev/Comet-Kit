// The moves of a painted person: where every joint is at a moment of a clip (t from 0 to 1, then again from 0).
// Always worked out from the standing body, never from the picture before. The foot is placed first, then the knee.
import { lerp, cl } from "./brush.js";
import { GROUND, twoBones, footAt, footSize } from "./bones.js";

const TAU = Math.PI * 2, RAD = Math.PI / 180, { sin, cos, max, asin, atan2, hypot } = Math, soft = (k) => k * k * (3 - 2 * k);
export const CLIPS = { stand: { frames: 8, fps: 5 }, walk: { frames: 12, fps: 12 } };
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

const legTo = (J0, J, r, side, x, lift, pitch) => {
  const l0 = J0[side], l = J[side], f = footSize(r, J0);
  l.ankle = [x, GROUND - lift]; l.pitch = pitch * RAD; l.toe = cl(1 - lift / 12);
  const end0 = footAt(l0, f)(0, 60), end = footAt(l, f)(0, 60), a = hypot(l0.knee[0] - l0.hip[0], l0.knee[1] - l0.hip[1]), b = hypot(end0[0] - l0.knee[0], end0[1] - l0.knee[1]);
  [l.knee] = twoBones(l.hip, end, a, b, -1);
  l.shin = atan2(l.knee[1] - end[1], l.knee[0] - end[0]) - atan2(l0.knee[1] - end0[1], l0.knee[0] - end0[0]); l.far = hypot(end[0] - l.hip[0], end[1] - l.hip[1]) / (a + b);
};
// How far the hip may sink or rise so that the leg, its foot at moment u of a step, is stretched to q of its length.
const sink = (J0, r, side, hx, x, u, q) => {
  const l = J0[side], f = footSize(r, J0), g = footStep(u), e0 = footAt(l, f)(0, 60), e = footAt({ ankle: [x + strideOf(J0) * g.x, GROUND], pitch: g.pitch * RAD, toe: 1 }, f)(0, 60);
  const long = q * (hypot(l.knee[0] - l.hip[0], l.knee[1] - l.hip[1]) + hypot(e0[0] - l.knee[0], e0[1] - l.knee[1]));
  return e[1] - Math.sqrt(long * long - (e[0] - hx) ** 2) - l.hip[1];
};
const armTo = (J, side, goal, bend) => { const a = J[side]; [a.elbow, a.wrist] = twoBones(a.shoulder, goal, J.upper, J.fore, bend); };
// an arm that hangs: how far it swings forward and how far the elbow is bent, in degrees
const armSwing = (J, side, swing, bent) => {
  const a = J[side], u = swing * RAD, v = (swing + bent) * RAD;
  a.elbow = [a.shoulder[0] + sin(u) * J.upper, a.shoulder[1] + cos(u) * J.upper]; a.wrist = [a.elbow[0] + sin(v) * J.fore, a.elbow[1] + cos(v) * J.fore];
};
// The far hand goes to where the thing is held; what is out of reach comes to the hand instead.
const grip = (J, [x, y], angle) => {
  J.angle = angle; armTo(J, "far", [x - J.palm * cos(angle), y - J.palm * sin(angle) + 2], J.bendFar);
  const [a, b] = J.far.wrist; J.grip = [a + J.palm * cos(angle), b + J.palm * sin(angle) - 2];
};
const PLANTED = ["peel", "stick"];

function stand(J0, J, r, t) {
  const b = .5 - .5 * cos(TAU * t), up = (p, k) => [p[0], p[1] - k * b];
  J.neck = up(J.neck, 4); J.chin = up(J.chin, 5.5); J.nod += .012 * sin(TAU * t); J.near.shoulder = up(J.near.shoulder, 4.5); J.far.shoulder = up(J.far.shoulder, 4.5);
  armTo(J, "near", r.other.style === "hip" ? J0.near.wrist : up(J0.near.wrist, 3), J.bendNear);
  grip(J, PLANTED.includes(r.item.style) ? J0.grip : up(J0.grip, 3), J0.angle);
  J.blink = t > .8 && t < .9; J.wind = t; J.spin = Math.PI * t;
}

function walk(J0, J, r, t) {
  const long = GROUND - J0.hip[1], A = strideOf(J0), c = cos(TAU * t), w = J0.w[3], heavy = r.build.style === "stout" || r.build.style === "strong" ? 1.3 : 1;
  // highest over the standing leg, which is then nearly straight; lowest when both feet are down
  const LEGS = [["nearLeg", 0, -1], ["farLeg", .5, 1]].map(([side, late, s]) => ({ side, late, hx: J0.hip[0] + s * w * .14, x: J0.hip[0] + s * w * .07 - 8 })), need = (l, u, q) => sink(J0, r, l.side, l.hx, l.x, u, q);
  const high = max(...LEGS.map((l) => need(l, .3, .99))), low = cl(max(...LEGS.map((l) => need(l, 0, .975))), high + long * .02, high + long * .07);
  for (const l of LEGS) l.tilt = cl(need(l, .3, .99) - high, -9, 0);    // the pelvis is not level: the recipe's legs differ a little
  const wave = (high + low) / 2 + (low - high) / 2 * cos(2 * TAU * t), drop = max(wave, ...LEGS.filter((l) => (t + l.late) % 1 < STANCE).map((l) => need(l, t + l.late, .995) - l.tilt)), lean = long * .035, aside = 3 * heavy * sin(TAU * t);
  J.hip = [J0.hip[0] + aside, J0.hip[1] + drop]; const go = (p, k = 1, dy = 0) => [p[0] + aside + lean * k, p[1] + drop + dy];
  J.neck = go(J0.neck); J.chin = go(J0.chin, 1.25, long * .008 * cos(2 * TAU * (t - .1))); J.nod += .02 * sin(2 * TAU * (t - .05)) + .01;
  const twist = 7 * c; J.near.shoulder = go(J0.near.shoulder, 1, 1.5 * c); J.near.shoulder[0] -= twist; J.far.shoulder = go(J0.far.shoulder, 1, -1.5 * c); J.far.shoulder[0] += twist;
  for (const l of LEGS) {                                            // walking, one foot comes nearly in front of the other
    const f = footStep(t + l.late);
    J[l.side].hip = [l.hx + aside, J0[l.side].hip[1] + drop + l.tilt]; legTo(J0, J, r, l.side, l.x + A * f.x, f.lift * long * .1, f.pitch);
  }
  // the arm swings against the leg of its side, late in the elbow
  const a = TAU * t, front = max(0, -cos(a - .5)), out = heavy > 1 ? 16 : 9, light = r.other.style === "basket";
  if (light) { armSwing(J, "near", -7 * c - 20, 20 + 6 * front); J.sway = .05 * sin(a - .9); } else { armSwing(J, "near", -(24 * c + 1) - out, 19 + 22 * front); J.free = "loose"; }
  if (PLANTED.includes(r.item.style)) {                              // a staff is set down with the near foot and lifted with it
    const f = footStep(t), tall = GROUND - J0.grip[1], tip = [J0.grip[0] + 10 + A * .8 * f.x, GROUND - f.lift * 22], x = J0.grip[0] + 10 + A * .3 * f.x, turn = asin(cl((x - tip[0]) / tall, -.5, .5));
    grip(J, [x, tip[1] - tall * cos(turn)], turn);
  } else { const s = 6 * sin(2 * TAU * t + .7) + 5 * c; grip(J, [J0.grip[0] + aside + lean + s * .6 + twist * .6, J0.grip[1] + drop + s], J0.angle + .03 * c); }
  J.wind = t; J.spin = TAU * t; J.cloth = { x: -5 * heavy * sin(a * 2 - .6), spread: Math.abs(J.nearLeg.ankle[0] - J.farLeg.ankle[0]) / 2 };
}

/** The joints at a moment; without a clip the body as the recipe stands it. */
export function poseAt(J0, r, clip, t = 0) {
  if (!clip) return J0;
  const J = structuredClone(J0); J.cloth = { x: 0, spread: 0 };
  ({ stand, walk })[clip](J0, J, r, ((t % 1) + 1) % 1);
  return J;
}
