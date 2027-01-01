// The moves of a painted person: where every joint is at a moment of a clip (t from 0 to 1, then again from 0).
// Always worked out from the standing body, never from the picture before. The foot is placed first, then the knee.
import { cl } from "./brush.js";
import { GROUND } from "./bones.js";
import { STANCE, footStep, strideOf, legTo, need as reach, armTo, armSwing, grip, PLANTED } from "./pose.js";
import { run, strike, hit, wave, beats } from "./actions.js";

const TAU = Math.PI * 2, { sin, cos, max, asin } = Math;
export const CLIPS = ["stand", "walk", "run", "strike", "hit", "wave"];
// The pictures of a move: when in the move each is taken, how many steps of 1/60 s it stands, whether it goes round, and
// `at`, the part of the drawing board it needs (what is swung needs more room).
const even = (n, ticks) => ({ at: Array.from({ length: n }, (_, i) => i / n), ticks: Array(n).fill(ticks) }), WIDE = [-190, -250, 1400, 1310];
export const framesOf = (r, clip) => ({ stand: { ...even(8, 12), loop: true }, walk: { ...even(12, 5), loop: true }, run: { ...even(8, 5), loop: true }, strike: { ...beats(r), loop: false }, hit: { at: [0, .08, .16, .24, .34, .48, .66, .84], ticks: [2, 2, 4, 6, 6, 5, 5, 5], loop: false }, wave: { ...even(14, 6), loop: true } })[clip];
export const boardOf = (clip) => (!clip || clip === "stand" || clip === "walk" ? [-20, 60, 960, 1000] : WIDE);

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
  const LEGS = [["nearLeg", 0, -1], ["farLeg", .5, 1]].map(([side, late, s]) => ({ side, late, hx: J0.hip[0] + s * w * .14, x: J0.hip[0] + s * w * .07 - 8 })), need = (l, u, q) => { const f = footStep(u); return reach(J0, r, l.side, l.hx, l.x + A * f.x, f.pitch, q); };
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
  ({ stand, walk, run, strike, hit, wave })[clip](J0, J, r, ((t % 1) + 1) % 1);
  return J;
}
