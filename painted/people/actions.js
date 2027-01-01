// Run, strike, hit and wave. A blow is a few drawn key poses: slowly back, quick into the hit, a moment still, and home.
import { lerp, cl } from "./brush.js";
import { GROUND } from "./bones.js";
import { soft, strideOf, legTo, need, armSwing, grip, PLANTED } from "./pose.js";

const TAU = Math.PI * 2, { sin, cos, max, abs, atan2, hypot } = Math, RAD = Math.PI / 180;
export const RUN = { stance: .36, front: .8 };
const runA = (J) => strideOf(J) * lerp(1.18, .95, J.old);

// One foot over a running step: down in front of the body, pushed off far behind, the heel thrown up, the knee brought through.
export function runStep(u) {
  u = ((u % 1) + 1) % 1; const { stance: s, front } = RUN;
  if (u < s) return { x: front - (1 + front) * u / s, lift: 0, pitch: u < .06 ? -9 * (1 - soft(u / .06)) : u > .17 ? 44 * soft((u - .17) / (s - .17)) : 0 };
  const q = (u - s) / (1 - s), m = -.9;
  return { x: -(2 * q ** 3 - 3 * q * q + 1) + (q ** 3 - 2 * q * q + q) * m + (3 * q * q - 2 * q ** 3) * front + (q ** 3 - q * q) * m, lift: sin(Math.PI * q ** .8) ** 1.15, pitch: q < .35 ? lerp(44, 74, soft(q / .35)) : lerp(74, -9, soft((q - .35) / .65)) };
}
export const runSpeed = (J) => runA(J) * (1 + RUN.front) / RUN.stance;         // how far one round goes

// Hips, back, shoulders and head: moved by dx, dy, leaning by `lean` at the neck, the chest turned by `twist`.
function trunk(J0, J, { dx = 0, dy = 0, lean = 0, twist = 0, nod = 0, near = 0, far = 0 }) {
  const go = (p, k, x = 0, y = 0) => [p[0] + dx + lean * k + x, p[1] + dy + abs(lean) * .1 + y];
  J.hip = [J0.hip[0] + dx, J0.hip[1] + dy]; J.neck = go(J0.neck, 1); J.chin = go(J0.chin, 1.22); J.nod = J0.nod + nod;
  J.near.shoulder = go(J0.near.shoulder, 1, twist * .6, near); J.far.shoulder = go(J0.far.shoulder, 1, twist, far);
}

export function run(J0, J, r, t) {
  const long = GROUND - J0.hip[1], A = runA(J0), w = J0.w[3], c = cos(TAU * t), calm = lerp(1, .5, J0.old), heavy = r.build.style === "stout" || r.build.style === "strong" ? 1.3 : 1;
  const LEGS = [["nearLeg", 0, -1], ["farLeg", .5, 1]].map(([side, late, s]) => ({ side, f: runStep(t + late), hx: J0.hip[0] + s * w * .14, x: J0.hip[0] + s * w * .05 - 14 }));
  const high = long * .3 * calm;
  // lowest over the leg that catches him, highest in the air
  const drop = max(long * (.012 + .07 * calm * cos(2 * TAU * (t - RUN.stance / 2))), ...LEGS.map((l) => need(J0, r, l.side, l.hx, l.x + A * l.f.x, l.f.pitch, .985, l.f.lift * high)));
  trunk(J0, J, { dy: drop, lean: long * lerp(.19, .06, J0.old), twist: -9 * c, nod: .05 + .025 * sin(2 * TAU * (t - .1)), near: 3 * c, far: -3 * c });
  for (const l of LEGS) { J[l.side].hip = [l.hx, J0[l.side].hip[1] + drop]; legTo(J0, J, r, l.side, l.x + A * l.f.x, l.f.lift * high, l.f.pitch, 36); }
  const a = TAU * t, front = max(0, -cos(a - .4));
  if (r.other.style === "basket") { armSwing(J, "near", -12 * c - 24, 26 + 10 * front); J.sway = .13 * sin(a - .9); } else { armSwing(J, "near", -44 * c - 8 * heavy, 58 + 20 * front); J.free = "loose"; }
  const s = 9 * sin(2 * TAU * t + .7) + 8 * c, x = J0.grip[0] + long * .1 * calm + s * .7;
  if (PLANTED.includes(r.item.style)) { const turn = r.item.style === "peel" ? .32 : .5, tall = GROUND - J0.grip[1]; grip(J, [x + 12, GROUND - 46 - tall * cos(turn) + s * .6], turn + .05 * c); }
  else grip(J, [x, J0.grip[1] + drop + s], J0.angle + .12 + .07 * c);
  J.wind = t; J.gust = 1.35; J.spin = 2 * TAU * t; J.cloth = { x: -9 * heavy - 6 * sin(a * 2 - .6), spread: abs(J.nearLeg.ankle[0] - J.farLeg.ankle[0]) * .42 };
}

// Key poses [when, pose, quick]. reach: where the fist is from its shoulder (part of the arm, degrees: 0 = ahead, minus = up);
// turn: of the thing, 0 = upright, plus = its head forward; lean; low: how deep in the knees; step: of the far foot; near: the other arm.
const SWING = (up, down, { back = -40, over = 80, deep = .7 } = {}) => [[.36, { reach: up, turn: back, lean: -24, low: .25, step: 0, near: [32, 62], nod: -.07, twist: -12 }], [.46, { reach: down, turn: over, lean: 44, low: deep, step: 1, near: [-52, 30], nod: .1, twist: 15 }, 1], [.64, { reach: [down[0] * .94, down[1] + 16], turn: over + 18, lean: 38, low: deep, step: 1, near: [-46, 34], nod: .08, twist: 13 }]];
const BLOWS = {
  sword: SWING([.8, -72], [.98, 6], { back: -32 }), hammer: SWING([.86, -78], [.95, 30], { back: -34, over: 96, deep: 1 }), pinwheel: SWING([.84, -48], [.96, 4], { back: -12, over: 62, deep: .4 }),
  peel: SWING([.62, -12], [.72, 20], { back: -20, over: 58, deep: .5 }),
  stick: [[.36, { reach: [.66, 30], turn: 24, lean: -8, low: .2, step: 0, near: null, nod: -.05, twist: -8 }], [.46, { reach: [.95, -4], turn: -70, lean: 26, low: .3, step: .6, near: null, nod: .05, twist: 10 }, 1], [.64, { reach: [.9, 0], turn: -62, lean: 22, low: .3, step: .6, near: null, nod: .04, twist: 9 }]],
  fist: [[.36, { reach: [.34, 70], turn: -6, lean: -18, low: .35, step: 0, near: [38, 84], nod: -.04, twist: -16 }], [.46, { reach: [1, -4], turn: 0, lean: 40, low: .55, step: 1, near: [-34, 84], nod: .06, twist: 20 }, 1], [.64, { reach: [.94, 0], turn: 0, lean: 34, low: .5, step: 1, near: [-30, 80], nod: .05, twist: 17 }]],
};
const WEIGH = { hammer: 1.35, peel: 1.2, stick: 1.1, pinwheel: .9 };
/** When each picture of the blow is taken and how long it stands (steps of 1/60 s); `hit` is the one that strikes. */
export const beats = (r) => { const k = WEIGH[r.item.style] || 1, n = (v) => Math.max(2, Math.round(v * k)); return { at: [0, .12, .24, .36, .41, .46, .55, .66, .8, .92], ticks: [3, 3, n(4), n(8), 2, n(5), n(7), n(5), 4, 4], hit: 5 }; };

const mix = (a, b, k) => Object.fromEntries(Object.keys(a).map((n) => [n, Array.isArray(a[n]) ? a[n].map((v, i) => lerp(v, (b[n] || a[n])[i], k)) : lerp(a[n], b[n] ?? a[n], k)]));
// The standing pose in the same words as a key pose.
function home(J0) {
  const s = J0.far.shoulder, [x, y] = [J0.grip[0] - s[0], J0.grip[1] - s[1]], { shoulder: a, elbow: e, wrist: w } = J0.near, up = atan2(e[0] - a[0], e[1] - a[1]) / RAD;
  let bent = atan2(w[0] - e[0], w[1] - e[1]) / RAD - up; bent = ((bent + 540) % 360) - 180;
  return { reach: [hypot(x, y) / (J0.upper + J0.fore + J0.palm), atan2(y, x) / RAD], turn: J0.angle / RAD, lean: 0, low: 0, step: 0, near: [up, bent], nod: 0, twist: 0 };
}
const keyed = (keys, rest, t) => {
  const all = [[0, rest], ...keys.map(([at, k, quick]) => [at, { ...rest, ...k, near: k.near || rest.near }, quick]), [1, rest]]; let i = 0; while (i < all.length - 2 && all[i + 1][0] <= t) i++;
  const q = cl((t - all[i][0]) / (all[i + 1][0] - all[i][0])); return mix(all[i][1], all[i + 1][1], all[i + 1][2] ? q ** 1.5 : soft(q));
};
// The body in a key pose: one foot goes `step` ahead (minus: the near one goes back), the hips follow, the knees give way.
function stance(J0, J, r, p, { back = 0, up = 0 } = {}) {
  const long = GROUND - J0.hip[1], size = long / 330, dx = long * (.15 * p.step - .09 * back), to = { nearLeg: [J0.nearLeg.ankle[0] - long * .2 * back, 24 * max(0, p.step)], farLeg: [J0.farLeg.ankle[0] + long * .3 * p.step, 0] };
  const dy = max(long * .085 * p.low, ...Object.entries(to).map(([side, [x, pitch]]) => need(J0, r, side, J0[side].hip[0] + dx, x, pitch, .995)));
  trunk(J0, J, { dx, dy, lean: p.lean * size, twist: p.twist * size, nod: p.nod, far: -14 * size * cl(-p.reach[1] / 70) });
  for (const [side, [x, pitch]] of Object.entries(to)) { J[side].hip = [J0[side].hip[0] + dx, J0[side].hip[1] + dy]; legTo(J0, J, r, side, x, side === (back ? "nearLeg" : "farLeg") ? up * long * .07 : 0, pitch); }
  J.cloth = { x: -p.lean * .25, spread: max(0, (to.farLeg[0] - to.nearLeg[0]) - (J0.farLeg.ankle[0] - J0.nearLeg.ankle[0])) / 2 };
  return size;
}
const hold = (J, p) => { const s = J.far.shoulder, far = p.reach[0] * (J.upper + J.fore + J.palm), a = p.reach[1] * RAD; grip(J, [s[0] + far * cos(a), s[1] + far * sin(a)], p.turn * RAD); };

export function strike(J0, J, r, t) {
  const rest = home(J0), p = keyed(BLOWS[r.item.style] || BLOWS.fist, rest, t), stepping = t > .36 && t < .46 ? (t - .36) / .1 : t > .72 && t < 1 ? (t - .72) / .28 : 0;
  stance(J0, J, r, p, { up: sin(Math.PI * stepping) }); hold(J, p); armSwing(J, "near", ...p.near);
  if (r.other.style !== "basket" && t > .07 && t < .94) J.free = "loose"; else J.sway = -.004 * p.lean;
  J.behind = p.turn < -22 && p.reach[1] < -40; J.wind = t; J.gust = 1 + .5 * sin(Math.PI * t); J.spin = TAU * soft(t);
}

// Struck from the front: thrown back at once, the arms fly up, the eyes shut, a step to catch it, and home.
const STRUCK = [[.16, { lean: -46, low: .35, back: 1, nod: -.2, twist: -10, fly: 1 }, 1], [.3, { lean: -40, low: .55, back: 1, nod: -.1, twist: -8, fly: .8 }], [.62, { lean: 8, low: .3, back: .7, nod: .06, twist: 2, fly: .15 }]];
export function hit(J0, J, r, t) {
  const rest = { ...home(J0), back: 0, fly: 0 }, p = keyed(STRUCK, rest, t), calm = lerp(1, .6, J0.old); p.lean *= calm;
  stance(J0, J, r, p, { back: p.back * calm, up: t < .16 ? sin(Math.PI * t / .16) : t > .7 ? sin(Math.PI * (t - .7) / .3) : 0 });
  const k = p.fly * calm, { near, reach } = rest;
  if (PLANTED.includes(r.item.style)) { const tall = GROUND - J0.grip[1], x = J0.grip[0] - 26 * k, turn = Math.asin((x - J0.grip[0]) / tall); grip(J, [x, GROUND - tall * cos(turn)], turn); } else hold(J, { reach: [lerp(reach[0], .92, k), reach[1] - 46 * k], turn: rest.turn - 16 * k });
  if (r.other.style === "basket") { armSwing(J, "near", near[0] - 26 * k, near[1] - 6 * k); J.sway = .3 * k; } else { armSwing(J, "near", lerp(near[0], -68, k), lerp(near[1], 48, k)); if (t > .04 && t < .9) J.free = "loose"; }
  J.pain = t > .03 && t < .6; J.wind = t; J.gust = 1 + .6 * k; J.spin = -TAU * soft(t); J.cloth.x = 12 * k;
}

// The near hand goes up, waves twice beside the head and comes down; a basket slides to the elbow meanwhile.
export function wave(J0, J, r, t) {
  const rest = home(J0), k = soft(cl(t / .29)) * soft(cl((1 - t) / .29)), w = sin(TAU * 2 * cl((t - .2) / .6)), b = .5 - .5 * cos(TAU * t), size = (GROUND - J0.hip[1]) / 330;
  trunk(J0, J, { dy: 0, lean: 6 * k * size, twist: 0, nod: .05 * k + .02 * k * w, near: -12 * k * size }); J.neck[1] -= 3 * b; J.chin[1] -= 4 * b;
  const [up, bent] = rest.near; armSwing(J, "near", lerp(up, -74 - 4 * w, k), lerp(bent, -91 - 19 * w, k));
  if (k > .12) J.free = k > .5 ? "open" : "loose";
  if (r.other.style === "basket") { const { wrist: a, elbow: e } = J.near, q = soft(cl(k * 1.4)) * .82; J.basket = [lerp(a[0], e[0], q), lerp(a[1], e[1], q) + 20 * (1 - q)]; J.sway = .07 * sin(TAU * 2 * t) * k; }
  grip(J, PLANTED.includes(r.item.style) ? J0.grip : [J0.grip[0] + 5 * k, J0.grip[1] - 4 * k], J0.angle);
  J.wind = t; J.spin = TAU * t; J.blink = t > .45 && t < .52;
}
