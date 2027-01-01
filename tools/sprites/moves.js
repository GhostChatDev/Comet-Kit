// How a person moves: walk and run after the angles that real hips, knees and feet go through, arms that swing late in
// the elbow and the wrist, and a hand that finds its place on what the other one holds. The body carries its weight over
// the standing leg, the shoulders turn against the hips, and in a blow the hips go first, then the chest, then the arm.
import { MOVES, stand } from "/smooth/sculpt/person-moves.js";

const RAD = Math.PI / 180, TAU = Math.PI * 2, { sin, cos, min, max, hypot, acos, asin } = Math, NONE = [0, 0, 0, 1];
export const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const about = (k, d) => { const q = [0, 0, 0, cos((d * RAD) / 2)]; q[k] = sin((d * RAD) / 2); return q; };
export const turn = (x = 0, y = 0, z = 0) => mul(about(0, x), mul(about(1, y), about(2, z)));
export const back = (q) => [-q[0], -q[1], -q[2], q[3]], turned = (q, v) => mul(mul(q, [...v, 0]), back(q)).slice(0, 3);
const less = (a, b) => a.map((v, i) => v - b[i]), more = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), unit = (v) => { const l = hypot(...v) || 1; return v.map((x) => x / l); };
/** The shortest turn from one direction to another. */
const between = (a, b) => { const q = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0], 1 + dot(a, b)], l = hypot(...q); return l < 1e-5 ? [0, 0, 1, 0] : q.map((v) => v / l); };
const blend = (a, b, k) => { const s = dot(a, b) < 0 ? -k : k, q = a.map((v, i) => v * (1 - k) + b[i] * s), l = hypot(...q); return q.map((v) => v / l); };

/** A closed curve through [when, value], soft at every point. */
const curve = (points) => (t) => {
  const n = points.length, u = ((t % 1) + 1) % 1, at = (i) => { const k = ((i % n) + n) % n; return [points[k][0] + Math.floor(i / n), points[k][1]]; };
  let i = n - 1; while (i >= 0 && points[i][0] > u) i -= 1;
  const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], w = c[0] - b[0], q = (u - b[0]) / w, m = ((c[1] - a[1]) / (c[0] - a[0])) * w, e = ((d[1] - b[1]) / (d[0] - b[0])) * w;
  return (2 * q ** 3 - 3 * q * q + 1) * b[1] + (q ** 3 - 2 * q * q + q) * m + (3 * q * q - 2 * q ** 3) * c[1] + (q ** 3 - q * q) * e;
};
// 0 is the heel's touch. The hip and the knee bend forward, the sole tips toes down. While a foot stands, the hip turns
// just so fast that the sole goes back at one speed: it does not slide.
const WALK = { hip: curve([[0, 27], [0.12, 23.7], [0.18, 17.7], [0.24, 10.2], [0.3, 3], [0.36, -3.5], [0.42, -8.6], [0.5, -13], [0.62, -5], [0.75, 21], [0.88, 31]]), knee: curve([[0, 4], [0.13, 17], [0.3, 8], [0.42, 5], [0.52, 14], [0.63, 42], [0.73, 61], [0.84, 40], [0.95, 6]]), sole: curve([[0, -19], [0.09, -1], [0.2, 0], [0.38, 2], [0.5, 20], [0.62, 46], [0.73, 32], [0.85, 0], [0.94, -17]]) };
const RUN = { hip: curve([[0, 40], [0.12, 32], [0.18, 21.3], [0.24, 7.8], [0.3, -4.2], [0.36, -14], [0.48, -8], [0.62, 28], [0.78, 58], [0.9, 52]]), knee: curve([[0, 20], [0.14, 42], [0.34, 18], [0.46, 52], [0.6, 104], [0.74, 92], [0.88, 36], [0.95, 20]]), sole: curve([[0, -6], [0.1, 0], [0.2, 6], [0.36, 48], [0.48, 88], [0.62, 104], [0.76, 46], [0.9, -8]]) };
const legs = (p, t, by) => { for (const [side, late, s] of [["l", 0, 1], ["r", 0.5, -1]]) { const u = t + late, hip = by.hip(u), knee = by.knee(u); p[`thigh_${side}`] = turn(-hip, 0, s * 1.5); p[`shin_${side}`] = turn(knee); p[`foot_${side}`] = turn(by.sole(u) + hip - knee, 0, -s * 1.5); } };
/** From a loose hand (0) to a fist (1). */
export const fingers = (p, side, k) => { const s = side === "l" ? 1 : -1; ["index", "middle", "ring", "little"].forEach((f, i) => { p[`${f}_${side}`] = turn(0, 0, -s * (9 + 5 * i + (71 - 5 * i) * k)); p[`${f}2_${side}`] = turn(0, 0, -s * (16 + 6 * i + (82 - 6 * i) * k)); }); p[`thumb_${side}`] = turn(8 + 15 * k, 0, -s * (10 + 28 * k)); p[`thumb2_${side}`] = turn(6 + 34 * k, 0, -s * (8 + 28 * k)); };
/** swing (minus is forward and up), elbow, out from the side, turned in, wrist. */
const arm = (p, side, swing, elbow, out = 0, inward = 0, wrist = 0) => { const s = side === "l" ? 1 : -1; p[`upperarm_${side}`] = turn(swing, 0, -s * (31 - out)); p[`forearm_${side}`] = mul(turn(0, -s * inward), mul(turn(-elbow), turn(0, 0, s * 5))); p[`hand_${side}`] = turn(wrist, 0, s * 5); };

/** Where the hips are beside their place, in metres [to his left, forward]: over the leg that carries him, back from a blow. */
export const SHIFT = { idle: (t) => [0.034 * sin(TAU * t), 0], walk: (t) => [0.03 * sin(TAU * (t - 0.05)), 0], run: (t) => [0.013 * sin(TAU * (t + 0.05)), 0], hurt: (t) => [0, -0.15 * HIT(t)], cheer: (t) => [0.02 * sin(TAU * t), 0] };
/** The feet stay where they are when the hips go aside, back or tilt: the legs give way against it. */
const plant = (p, [aside, on] = [0, 0], tilt = 0) => { for (const side of ["l", "r"]) { const x = asin(on / 0.85) / RAD, z = -asin(aside / 0.85) / RAD - tilt; p[`thigh_${side}`] = mul(turn(x, 0, z), p[`thigh_${side}`]); p[`foot_${side}`] = mul(p[`foot_${side}`], turn(-x, 0, -z)); } };
/** The trunk in a step: `yaw` hips against shoulders, `tilt` the free side drops, `lean` forward, `nod` after each heel. The head looks ahead. */
const trunk = (p, t, { yaw, turned: far, tilt, lean, nod }) => {
  const c = cos(TAU * t), s = sin(TAU * (t - 0.02)), n = nod * cos(2 * TAU * (t - 0.12));
  Object.assign(p, { hips: turn(lean * 0.3, -yaw * c, tilt * s), spine: turn(lean * 0.35 + n * 0.3, (yaw + far) * 0.35 * c, -tilt * 0.9 * s), chest: turn(lean * 0.35 + n * 0.4, (yaw + far) * 0.65 * c, -tilt * 0.8 * s), neck: turn(-lean * 0.45, -far * 0.5 * c, tilt * 0.3 * s), head: turn(-lean * 0.5 + n * 0.6, -far * 0.5 * c, tilt * 0.4 * s) });
};

const OWN = {
  idle(p, t) { // breath lifts the ribs and the arms, the weight goes from leg to leg, the eyes wander
    const breath = 0.5 - 0.5 * cos(TAU * t), look = sin(TAU * t);
    const over = sin(TAU * t); p.hips = mul(p.hips, turn(0, 3 * over, 3.2 * over)); p.spine = mul(p.spine, turn(2 - 4 * breath, 0, -4 * over)); p.chest = mul(p.chest, turn(2 - 6.5 * breath, -5 * over, -2.4 * over)); p.head = mul(turn(5 * breath, 10 * look, 3 * over), p.head);
    for (const [side, s] of [["l", 1], ["r", -1]]) p[`upperarm_${side}`] = mul(turn(5 * breath, 0, s * 7 * breath), p[`upperarm_${side}`]);
    plant(p, SHIFT.idle(t), 3.2 * over);
  },
  walk(p, t) {
    legs(p, t, WALK); trunk(p, t, { yaw: 8, turned: 12, tilt: 3.4, lean: 6, nod: 2.4 }); plant(p, SHIFT.walk(t), 3.4 * sin(TAU * (t - 0.02)));
    for (const [side, late] of [["l", 0], ["r", 0.5]]) { const a = TAU * (t + late), front = max(0, -cos(a - 0.5)); arm(p, side, 24 * cos(a) + 1, 19 + 22 * front, 4, 10 * front, -9 * sin(a - 0.3)); fingers(p, side, 0.18); }
  },
  run(p, t) {
    legs(p, t, RUN); trunk(p, t, { yaw: 9, turned: 19, tilt: 3, lean: 34, nod: 2 }); plant(p, SHIFT.run(t), 3 * sin(TAU * (t - 0.02)));
    for (const [side, late] of [["l", 0], ["r", 0.5]]) { const a = TAU * (t + late), c = cos(a), front = max(0, -c); arm(p, side, 46 * c + 6, 84 + 20 * front - 14 * max(0, c), 7 - 6 * front, 26 * front, -7 * sin(a - 0.3)); fingers(p, side, 0.75); }
  },
  cheer(p, t) { // both arms thrown up, the elbows pump, he springs in the knees
    const w = 0.5 - 0.5 * cos(2 * TAU * t), dip = 1 - w, tuck = w ** 6, over = sin(TAU * t); // two springs in a round, turned one way and then the other
    for (const side of ["l", "r"]) { arm(p, side, -160 + 62 * dip + (side === "l" ? 26 : -26) * over * w, 12 + 104 * dip + 50 * max(0, side === "l" ? over : -over) * w, side === "l" ? 20 : 22, -8, 6 * dip); fingers(p, side, 0.9); }
    for (const [side, s] of [["l", 1], ["r", -1]]) { const more = tuck * (1 + 0.35 * s * over), hip = 3 + 31 * dip + 36 * more, knee = 2 + 60 * dip + 78 * more; p[`thigh_${side}`] = turn(-hip, 0, s * 4); p[`shin_${side}`] = turn(knee); p[`foot_${side}`] = turn(hip - knee + 26 * w ** 3, 0, -s * 4); }
    Object.assign(p, { hips: turn(6 * dip, 14 * over, 2.5 * sin(TAU * t)), spine: turn(9 * dip - 5, 0, -2 * sin(TAU * t)), chest: turn(3 * dip - 7), neck: turn(-3), head: turn(-9 + 5 * dip, 0, 3 * sin(TAU * t)) });
    plant(p, SHIFT.cheer(t), 2.5 * sin(TAU * t));
  },
};
const HIT = curve([[0, 0], [0.17, 0.85], [0.3, 1], [0.46, 0.55], [0.62, 0.08], [0.78, 0], [0.96, 0]]), FOLD = curve([[0, 0], [0.3, 0], [0.46, 0.55], [0.6, 1], [0.74, 0.62], [0.87, 0.18], [0.97, 0]]);
OWN.hurt = (p, t) => { // head and chest are thrown back and the arms fly up; he steps back to catch himself, folds over it, and straightens
  const k = HIT(t), fold = FOLD(t), late = HIT(max(0, t - 0.06));
  for (const side of ["l", "r"]) { arm(p, side, -52 * k - 20 * fold, 14 + 40 * k + 62 * fold, 4 + (side === "l" ? 44 : 34) * k + 4 * fold, 20 * fold, 18 * k); fingers(p, side, 0.25 + 0.5 * fold); }
  Object.assign(p, { hips: turn(-9 * k + 5 * fold, 12 * k), spine: turn(-15 * k + 15 * fold, 7 * k), chest: turn(-14 * k + 13 * fold, 9 * k), neck: turn(-12 * late + 8 * fold), head: turn(-24 * late + 12 * fold, -14 * k, 9 * k) });
  p.thigh_l = turn(-30 * k - 12 * fold, 0, 3); p.shin_l = turn(20 * k + 22 * fold); p.foot_l = turn(2 * k - 10 * fold); p.thigh_r = turn(24 * k + 4 * fold, 0, -4); p.shin_r = turn(16 * k + 26 * fold); p.foot_r = turn(-26 * k - 30 * fold);
};
// Knocked over: the knees give, he sits down hard, the back and then the head come down, the legs fly up and drop,
// and he lies as it happened, one knee up, the arms where they fell.
const DOWN = { hips: curve([[0, 0], [0.1, -10], [0.24, -16], [0.36, -38], [0.46, -62], [0.56, -88], [0.64, -84], [0.74, -90], [0.96, -90]]), back: curve([[0, 0], [0.1, -20], [0.24, 6], [0.36, 26], [0.46, 24], [0.56, 4], [0.66, 5], [0.76, 1], [0.96, 0]]), head: curve([[0, 0], [0.1, -26], [0.24, 10], [0.4, 30], [0.52, 26], [0.6, -8], [0.68, 9], [0.78, 0], [0.96, 0]]),
  l: { hip: curve([[0, 0], [0.1, 10], [0.24, 46], [0.36, 72], [0.46, 64], [0.56, 62], [0.64, 74], [0.74, 52], [0.86, 54], [0.96, 54]]), knee: curve([[0, 0], [0.1, 20], [0.24, 84], [0.36, 92], [0.46, 62], [0.56, 34], [0.64, 50], [0.74, 96], [0.86, 114], [0.96, 114]]) },
  r: { hip: curve([[0, 0], [0.1, -6], [0.24, 38], [0.36, 62], [0.46, 50], [0.56, 44], [0.64, 50], [0.74, 6], [0.86, -6], [0.96, -6]]), knee: curve([[0, 0], [0.1, 16], [0.24, 78], [0.36, 84], [0.46, 46], [0.56, 18], [0.64, 30], [0.74, 16], [0.86, 5], [0.96, 5]]) },
  swing: curve([[0, 0], [0.16, -50], [0.25, -40], [0.36, 26], [0.46, 30], [0.56, -34], [0.66, -40], [0.78, -6], [0.96, -4]]), elbow: curve([[0, 12], [0.16, 44], [0.25, 50], [0.36, 22], [0.5, 30], [0.62, 46], [0.78, 26], [0.96, 26]]), out: curve([[0, 0], [0.16, 30], [0.25, 26], [0.4, 30], [0.56, 50], [0.7, 62], [0.96, 62]]) };
OWN.fall = (p, now) => {
  const t = min(now, 0.955); // he stays down: after the last key the curves would lead him back to his feet
  const tip = DOWN.hips(t), lie = min(1, t / 0.72) ** 2, back2 = DOWN.back(t);
  Object.assign(p, { hips: turn(tip, 0, 2 * lie), spine: turn(back2 * 0.5), chest: turn(back2 * 0.5, 4 * lie), neck: turn(DOWN.head(t) * 0.4), head: turn(DOWN.head(t) * 0.6, 24 * lie) });
  for (const [side, s] of [["l", 1], ["r", -1]]) {
    const hip = DOWN[side].hip(t), knee = max(0, DOWN[side].knee(t)), flat = min(1, t / 0.45); // the soles stay down until he sits, then the feet hang loose
    p[`thigh_${side}`] = turn(-hip, 0, s * (2 + 9 * lie)); p[`shin_${side}`] = turn(knee); p[`foot_${side}`] = turn((hip - knee - tip) * (1 - flat) + (side === "l" ? 30 : 34) * flat, 0, -s * 14 * lie);
    arm(p, side, DOWN.swing(t) * (side === "l" ? 1 : 0.8), DOWN.elbow(t), DOWN.out(t) * (side === "l" ? 1.15 : 0.9), 0, 12 * lie); fingers(p, side, 0.45 - 0.25 * lie);
  }
};
// In a blow the body throws the arm: feet and hips are ahead of it, then the chest, and the hand comes last, like a whip.
const AHEAD = [[/^(hips|thigh|shin|foot)/, 0.035], [/^(spine|chest|neck|head)/, 0.02], [/^(hand)/, -0.012]];
/** What is left of a stop: he goes past his stand, comes back and is still; 0 before `at` and at the end. */
export const ring = (t, at, turns = 1.25) => { const x = (t - at) / (1 - at); return x <= 0 || x >= 1 ? 0 : sin(TAU * turns * x) * Math.exp(-3 * x) * (1 - x); };
const LUNGE = curve([[0, 0], [0.24, -0.18], [0.36, 0.5], [0.44, 1], [0.56, 1], [0.74, 0.55], [0.9, 0.04]]);
const blow = (pose, t) => {
  const p = pose(t); for (const [names, on] of AHEAD) { const early = pose(min(0.9999, max(0, t + on))); for (const n in p) if (names.test(n)) p[n] = early[n]; }
  const r = ring(t, 0.7), deep = LUNGE(t), up = Math.exp(-(((t - 0.35) / 0.055) ** 2)); // the front foot comes off the ground while it steps
  p.chest = mul(p.chest, turn(-7 * r)); p.head = mul(p.head, turn(4 * r));
  p.thigh_l = mul(turn(-9 * up), p.thigh_l); p.shin_l = mul(p.shin_l, turn(20 * up)); p.foot_l = mul(p.foot_l, turn(-11 * up));
  // A long step into it: the front knee bends over its foot, the back leg drives and its heel comes up, the trunk goes along.
  p.thigh_l = mul(turn(-17 * deep), p.thigh_l); p.shin_l = mul(p.shin_l, turn(24 * deep)); p.foot_l = mul(p.foot_l, turn(-7 * deep));
  p.thigh_r = mul(turn(15 * deep), p.thigh_r); p.shin_r = mul(p.shin_r, turn(4 * deep)); p.foot_r = mul(p.foot_r, turn(9 * deep));
  p.hips = mul(p.hips, turn(5 * deep)); p.spine = mul(p.spine, turn(6 * deep)); p.chest = mul(p.chest, turn(3 * deep)); p.head = mul(p.head, turn(-9 * deep));
  p.upperarm_r = mul(turn(-24 * max(0, deep)), p.upperarm_r); // the fist stays as high as his shoulder although he bends
  return p;
};
// The arms swing back in the crouch, throw the body up, float and come down with it.
const JUMP = { swing: curve([[0, 0], [0.18, 34], [0.4, -74], [0.55, -66], [0.72, -26], [0.86, 6], [0.96, 1]]), elbow: curve([[0, 12], [0.18, 30], [0.4, 40], [0.55, 48], [0.72, 40], [0.86, 24], [0.96, 13]]), out: curve([[0, 0], [0.18, 6], [0.4, 14], [0.55, 24], [0.72, 22], [0.86, 8], [0.96, 1]]) };
// In the air the legs have a shape of their own: stretched at the take-off with the toes down, pulled up at the top, one
// more than the other, reaching for the ground, and deep in the knees when they have it.
const AIR = { l: { hip: curve([[0, 0], [0.16, 52], [0.28, 2], [0.38, 46], [0.5, 76], [0.64, 44], [0.74, 24], [0.82, 62], [0.93, 18]]), knee: curve([[0, 0], [0.16, 92], [0.28, 3], [0.38, 62], [0.5, 98], [0.64, 46], [0.74, 22], [0.82, 106], [0.93, 34]]) },
  r: { hip: curve([[0, 0], [0.16, 52], [0.28, -8], [0.38, -2], [0.5, 40], [0.64, 22], [0.74, 14], [0.82, 58], [0.93, 18]]), knee: curve([[0, 0], [0.16, 92], [0.28, 4], [0.38, 34], [0.5, 92], [0.64, 52], [0.74, 20], [0.82, 102], [0.93, 34]]) }, toes: curve([[0, 0], [0.17, 0], [0.28, 46], [0.4, 40], [0.52, 22], [0.64, 12], [0.74, 4], [0.8, 0]]) };
OWN.jump = (p, t) => { for (const side of ["l", "r"]) { const hip = AIR[side].hip(t), knee = AIR[side].knee(t); p[`thigh_${side}`] = turn(-hip, 0, side === "l" ? 2 : -2); p[`shin_${side}`] = turn(max(0, knee)); p[`foot_${side}`] = turn(hip - max(0, knee) + AIR.toes(t)); arm(p, side, JUMP.swing(t), JUMP.elbow(t), JUMP.out(t), 6, -0.1 * JUMP.swing(t)); fingers(p, side, 0.4); } };
// Who has both hands full still throws one of them up.
const FREE = { chef: "l", rogue: "r", mechanic: "r", teacher: "r", clerk: "r", rider: "r", herbalist: "r" };
// Small things go along with the pumping arm of a runner; a box or a bag is held clear of the legs (degrees).
const LIGHT = { runner: "r", rogue: "r", officer: "r", teacher: "r" }, CLEAR = { nurse: ["r", 13], mechanic: ["l", 13], merchant: ["l", 14], clerk: ["l", 5] };
const SWAY = { idle: 1.3, walk: 4.5, run: 9, cheer: 5, hurt: 0, jump: 0, fall: 0 };

/** Puts one person's own moves into the shared table; `hold` is what the model keeps still in each. */
export function movesFor(id, hold) {
  for (const [name, move] of Object.entries(MOVES)) {
    const first = move.pose, keep = { ...((hold || {})[name] || {}) }, free = name === "cheer" ? FREE[id] || "r" : ["run", "walk"].includes(name) && LIGHT[id], [away, wide] = (["walk", "run", "strike", "jump"].includes(name) && CLEAR[id]) || [];
    if (["hurt", "fall"].includes(name) && id !== "bard") for (const b of Object.keys(keep)) if (/arm_/.test(b)) delete keep[b]; // nobody holds his things nicely then
    if (free) for (const b of Object.keys(keep)) if (id === "rogue" || b.endsWith(`_${free}`)) delete keep[b];
    move.pose = (t) => {
      const p = name === "strike" ? blow(first, t) : first(t); OWN[name]?.(p, t); Object.assign(p, keep);
      if (away) { const a = away === "l" ? wide : -wide; p[`upperarm_${away}`] = mul(turn(0, 0, a), p[`upperarm_${away}`]); p[`hand_${away}`] = mul(p[`hand_${away}`] || NONE, turn(0, 0, -a * 0.8)); }
      // A held thing is carried, not nailed on: the arm gives with every step and the hand keeps it level.
      if (id !== "bard" && SWAY[name]) for (const [side, late] of [["l", 0], ["r", 0.5]]) if (keep[`upperarm_${side}`]) {
        const a = SWAY[name] * (0.6 * sin(2 * TAU * t + 0.7) + 0.6 * cos(TAU * (t + late)));
        p[`upperarm_${side}`] = mul(turn(a), p[`upperarm_${side}`]); p[`forearm_${side}`] = mul(p[`forearm_${side}`], turn(-a * 0.5)); p[`hand_${side}`] = mul(turn(-a * 0.4), p[`hand_${side}`] || NONE);
      }
      return p;
    };
  }
}

/** Bends one arm so that the palm comes to `goal`; k: how much of it. */
export function reach(bones, p, side, goal, k = 1, pole = [side === "l" ? 0.5 : -0.5, -1, -0.35]) {
  const at = (n) => bones.find((b) => b.name === `${n}_${side}`).at, W = stand(bones, p), chest = W.get("chest").q, from = W.get(`upperarm_${side}`).at;
  const u = less(at("forearm"), at("upperarm")), f = less(at("hand"), at("forearm")), a = hypot(...u), b = hypot(...f) + 0.078, way = less(goal, from), far = min(hypot(...way), (a + b) * 0.985), d = unit(way);
  const c = max(-1, min(1, (a * a + far * far - b * b) / (2 * a * far))), side2 = unit(more(pole, d, -dot(pole, d))), elbow = more(more(from, d, a * c), side2, a * Math.sqrt(1 - c * c)), hand = more(from, d, far);
  const upper = mul(between(turned(chest, unit(u)), unit(less(elbow, from))), chest), fore = mul(between(turned(upper, unit(f)), unit(less(hand, elbow))), upper);
  p[`upperarm_${side}`] = blend(p[`upperarm_${side}`] || NONE, mul(back(chest), upper), k); p[`forearm_${side}`] = blend(p[`forearm_${side}`] || NONE, mul(back(upper), fore), k); p[`hand_${side}`] = blend(p[`hand_${side}`] || NONE, NONE, k);
  return p;
}

/** The long thing in a hand as a line: its grip and the direction of its heavy end, both as the hand's bone sees them. */
export function shaftOf(person, bones, side = "r") {
  const h = bones.find((b) => b.name === `hand_${side}`).at, points = person.pieces.filter((x) => x.bones.every((b) => b.length === 1 && b[0][0] === `hand_${side}`)).flatMap((x) => x.points);
  let best = [0]; for (const a of points) for (const b of points) { const l = hypot(...less(a, b)); if (l > best[0]) best = [l, a, b]; }
  if (best[0] < 0.4) return null;
  let [, a, b] = best; const d = unit(less(b, a)), near = (e) => points.filter((x) => hypot(...less(x, e)) < best[0] * 0.25).length, way = near(b) >= near(a) ? d : d.map((v) => -v);
  const grip = more(h, unit(less(h, bones.find((x) => x.name === `forearm_${side}`).at)), 0.078);
  return { at: less(grip, h), way };
}
/** Turns the wrist until the long thing in the hand points along `goal`. */
export function aim(bones, p, side, way, goal, k = 1) {
  const W = stand(bones, p), hand = W.get(`hand_${side}`).q, fore = W.get(`forearm_${side}`).q;
  p[`hand_${side}`] = blend(p[`hand_${side}`] || NONE, mul(back(fore), mul(between(turned(hand, way), unit(goal)), hand)), k);
}
/** Turns a thing in the hand about its own length until its `edge` looks to `goal`: the string of a bow to the archer. */
export function roll(bones, p, side, way, edge, goal, k = 1) {
  const W = stand(bones, p), hand = W.get(`hand_${side}`).q, axis = turned(hand, way), flat = (v) => unit(more(v, axis, -dot(v, axis)));
  p[`hand_${side}`] = blend(p[`hand_${side}`] || NONE, mul(back(W.get(`forearm_${side}`).q), mul(between(flat(turned(hand, edge)), flat(goal)), hand)), k);
}
/** Where a place on a hand's thing stands in a pose. */
export const placeOf = (bones, p, side, v) => { const w = stand(bones, p).get(`hand_${side}`); return more(w.at, turned(w.q, v)); };

const inside = (v) => max(0, 1 - ((v[0] / 0.17) ** 2 + (v[2] / 0.12) ** 2)) * (v[1] > -0.5 && v[1] < 0.16 ? 1 : 0);
/** What a real arm does: hand and thing stay where they are, the elbow swings round until the wrist is easy and the body is free;
 *  what the wrist still cannot do, it does not do. */
export function settle(bones, p, side, round = 70, most = 68) {
  const at = (n) => bones.find((b) => b.name === `${n}_${side}`).at, W = stand(bones, p), chest = W.get("chest"), [U, F, H] = ["upperarm", "forearm", "hand"].map((n) => W.get(`${n}_${side}`)), f = unit(less(at("hand"), at("forearm")));
  const axis = unit(less(H.at, U.at)), out = less(F.at, U.at), hand = turned(H.q, f), free = (v) => inside(turned(back(chest.q), less(v, chest.at)));
  let sum = 0, all = 0;
  for (let a = -round; a <= round; a += round / 16) {
    const h = (a * RAD) / 2, e = more(U.at, turned([axis[0] * sin(h), axis[1] * sin(h), axis[2] * sin(h), cos(h)], out)), way = unit(less(H.at, e)), wrist = acos(max(-1, min(1, dot(way, hand)))) / RAD, middle = e.map((v, i) => (v + H.at[i]) / 2);
    const w = Math.exp(-(((wrist / 48) ** 4) + (a / 65) ** 2 + 14 * free(e) + 8 * free(middle) + max(0, e[1] - max(U.at[1] - 0.1, H.at[1] - 0.12)) * 22)); sum += w * a; all += w;
  }
  const h = all ? ((sum / all) * RAD) / 2 : 0, e = more(U.at, turned([axis[0] * sin(h), axis[1] * sin(h), axis[2] * sin(h), cos(h)], out)), upper = mul(between(unit(out), unit(less(e, U.at))), U.q), fore = mul(between(unit(less(H.at, F.at)), unit(less(H.at, e))), F.q);
  p[`upperarm_${side}`] = mul(back(chest.q), upper); p[`forearm_${side}`] = mul(back(upper), fore);
  const way = turned(fore, f), bent = acos(max(-1, min(1, dot(way, hand)))) / RAD, held = bent > most ? mul(blend(NONE, between(hand, way), 1 - most / bent), H.q) : H.q;
  p[`hand_${side}`] = mul(back(fore), held);
  return p;
}
/** The same move without a jerk: every pose takes a little of the one before and the one after. */
export const softly = (pose, wide) => (t) => { const a = pose((t - wide + 1) % 1), b = pose(t), c = pose((t + wide) % 1), out = {}; for (const n of Object.keys(b)) out[n] = blend(b[n], blend(a[n] || b[n], c[n] || b[n], 0.5), 0.5); return out; };
