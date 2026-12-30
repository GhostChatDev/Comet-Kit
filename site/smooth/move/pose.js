// From a few plain numbers ("right arm forward 90, hips down a quarter") to a pose of the bones.
// Feet are placed by two bone inverse kinematics, so a standing foot stays exactly where it is put.
import { IDENTITY, about, add, back, between, cross, dot, euler, scaled, sub, times, turned, unit } from "./turn.js";
import { place } from "./skeleton.js";

const { acos, hypot, max, min, sin, cos, PI } = Math;

/** Turns the two bones of a leg so that its end comes to `target`; returns the knee's place. */
function solve(pose, leg, placed, target, footPitch) {
  const [hipRest, kneeRest, footRest] = leg.at;
  const parent = placed.get(leg.upper + "^");
  const hip = add(parent.at, turned(parent.turn, sub(hipRest, parent.rest)));
  const a = hypot(...sub(kneeRest, hipRest)), b = hypot(...sub(footRest, kneeRest));
  const to = sub(target, hip), far = max(Math.abs(a - b) + 1e-3, min(a + b - 1e-4, hypot(...to)));
  const way = unit(to);
  const pole = [0, 0, leg.pole];
  const side = unit(sub(pole, scaled(way, dot(pole, way))));
  const bend = acos(max(-1, min(1, (a * a + far * far - b * b) / (2 * a * far))));
  const knee = add(hip, add(scaled(way, cos(bend) * a), scaled(side, sin(bend) * a)));
  const end = add(hip, scaled(way, far));
  const restSide = cross(sub(kneeRest, hipRest), sub(footRest, kneeRest));
  const normal = hypot(...restSide) > 1e-6 ? restSide : [1, 0, 0];
  const now = cross(sub(knee, hip), sub(end, knee));
  const upper = between(sub(kneeRest, hipRest), normal, sub(knee, hip), hypot(...now) > 1e-6 ? now : normal);
  const lower = between(sub(footRest, kneeRest), normal, sub(end, knee), hypot(...now) > 1e-6 ? now : normal);
  const foot = about([1, 0, 0], footPitch);
  pose.turn[leg.upper] = times(back(parent.turn), upper);
  pose.turn[leg.lower] = times(back(upper), lower);
  pose.turn[leg.foot] = times(back(lower), foot);
  // What the bones cannot reach, the foot goes by itself: the sole is exactly where it was put.
  pose.shift[leg.foot] = turned(back(lower), sub(target, end));
}

/** The pose of the numbers `c` on a body (see body.js). Anything not said is at rest. */
export function poseOf(body, c) {
  const v = (name) => c[name] ?? 0;
  const pose = { turn: {}, shift: {}, grow: {} };
  const turn = (bone, q) => { if (body.has(bone)) pose.turn[bone] = pose.turn[bone] ? times(q, pose.turn[bone]) : q; };
  const U = body.reach;
  const squash = v("sq");
  pose.shift.hips = [v("hx") * U, v("hy") * U + body.hips[1] * squash, v("hz") * U];
  if (squash) pose.grow.hips = [1 - squash * 0.45, 1 + squash, 1 - squash * 0.45];
  turn("hips", euler(v("lean"), v("turn"), v("roll")));
  turn("chest", euler(v("chest"), v("chestTurn"), v("chestRoll")));
  // The head keeps looking ahead while the body tips.
  turn("head", euler(v("head") - (v("lean") + v("chest")) * v("steady"), v("headTurn") - (v("turn") + v("chestTurn")) * v("steady"), v("headRoll")));
  for (const arm of body.arms) {
    const k = `a${arm.S}`;
    turn(arm.upper, times(about([1, 0, 0], -v(k)), about([0, 0, 1], v(`${k}o`) * arm.side)));
    if (arm.lower !== arm.upper && arm.lower !== arm.hand) turn(arm.lower, about([1, 0, 0], -v(`${k}b`)));
    if (arm.hand !== arm.upper) turn(arm.hand, about([1, 0, 0], -v(`${k}w`) - (arm.lower === arm.hand ? v(`${k}b`) : 0)));
    if (arm.lone) pose.shift[arm.hand] = [v(`${k}o`) * 0.002 * arm.side, v(k) * 0.002 * U * 3, v(k) * 0.001];
  }
  for (const wing of body.wings) {
    wing.bones.forEach((bone, i) => {
      const flap = i ? v("wingTip") : v("wing");
      turn(bone, euler(0, -v("wingBack") * wing.side * (i ? 0.5 : 1), flap * wing.side));
    });
  }
  body.tail.forEach((bone, i) => {
    const lag = i * 0.9;
    turn(bone, euler(v("tail") * (i ? 0.6 : 1), v("tailSwing") * sin(v("tailAt") - lag), 0));
  });
  for (const ear of body.ears) turn(ear.bone, euler(v("ear"), 0, -v("earOut") * ear.side));
  for (const fin of body.fins) turn(fin.bone, euler(0, v("fin") * fin.side, v("finUp") * fin.side));
  body.capes.forEach((bone, i) => turn(bone, about([1, 0, 0], v("cape") * [0.6, 0.3, 0.3][i])));
  turn("plume", euler(v("ear") * 1.5, 0, 0));
  for (const t of body.tentacles) {
    const axis = cross(t.out, [0, 1, 0]), front = t.i === 1 ? "t1" : t.i === 8 ? "t8" : null;
    const phase = v("crawlAt") - (t.i % 2 ? 0 : PI) - t.i * 0.35;
    t.bones.forEach((bone, k) => {
      const wave = sin(phase - k * 1.1);
      const lift = v("tentacle") * wave * [0.6, 0.8, 1][k] + v("curl") * [0.2, 0.6, 1][k] + (front ? v(front) * [0.6, 0.7, 0.8][k] : 0);
      turn(bone, times(about(axis, lift), about([0, 1, 0], v("tentacleSwing") * cos(phase - k * 0.6) * [1, 0.5, 0.5][k])));
    });
  }
  for (const lid of body.made.lids) {
    const axis = turned(about([0, 1, 0], lid.yaw * lid.side), [1, 0, 0]);
    turn(lid.name, about(axis, lid.shut * v("blink")));
    turn(lid.half, about(axis, lid.shut * v("blink") * 0.5));
  }
  // Legs last: they reach for their places wherever the hips and the chest have gone.
  const trunk = place(body.made.bones, pose);
  for (const leg of body.legs) {
    const up = body.bones.get(leg.upper).parent;
    trunk.set(leg.upper + "^", trunk.get(up));
    const rest = leg.at[2];
    solve(pose, leg, trunk, [rest[0] + v(`${leg.key}x`) * U, rest[1] + v(`${leg.key}y`) * U, rest[2] + v(`${leg.key}z`) * U], v(`${leg.key}p`));
  }
  return pose;
}

export { IDENTITY };
