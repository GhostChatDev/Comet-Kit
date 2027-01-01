// More moves on the same bones, for the sprite sheets: run, jump, hurt, fall and cheer.
// Import this before build(): it adds to the shared table of moves.
import { MOVES } from "../smooth/sculpt/person-moves.js";

const RAD = Math.PI / 180, { sin, cos, PI, max, min } = Math;
const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const about = (k, d) => { const q = [0, 0, 0, cos((d * RAD) / 2)]; q[k] = sin((d * RAD) / 2); return q; };
const turn = (x = 0, y = 0, z = 0) => mul(about(0, x), mul(about(1, y), about(2, z)));
const smooth = (t) => { const q = min(1, max(0, t)); return q * q * (3 - 2 * q); };
const rest = () => ({ ...MOVES.idle.pose(0) });
/** An arm: swing forward is minus, `out` lifts it away from the side, elbow bends forward. */
const arm = (pose, side, swing, elbow, out = 31) => { const s = side === "l" ? 1 : -1; pose[`upperarm_${side}`] = turn(swing, 0, -s * out); pose[`forearm_${side}`] = turn(-elbow, 0, s * 5); };
const leg = (pose, side, thigh, shin) => { pose[`thigh_${side}`] = turn(thigh); pose[`shin_${side}`] = turn(shin); pose[`foot_${side}`] = turn(-thigh - shin); };

MOVES.run = { seconds: 0.62, frames: 24, pose(t) {
  const p = rest(), c = cos(t * 2 * PI);
  for (const [side, late, s] of [["l", 0, 1], ["r", 0.5, -1]]) {
    const u = (t + late) * 2 * PI, thigh = -(42 * cos(u)) - 12, shin = 22 + 78 * max(0, -sin(u));
    leg(p, side, thigh, shin); arm(p, side, s * 52 * c, 88, 36);
  }
  return Object.assign(p, { hips: turn(8, -8 * c), spine: turn(8, 4 * c), chest: turn(6, 10 * c), neck: turn(-8, -5 * c), head: turn(-9, -5 * c) });
} };

// Crouch, spring, tuck, land.
MOVES.jump = { seconds: 0.9, frames: 24, pose(t) {
  const p = rest(), crouch = smooth(t / 0.22) * (1 - smooth((t - 0.22) / 0.14)) + smooth((t - 0.72) / 0.1) * (1 - smooth((t - 0.84) / 0.16)), air = smooth((t - 0.26) / 0.16) * (1 - smooth((t - 0.66) / 0.14));
  for (const [side, more] of [["l", 1], ["r", 0.6]]) { leg(p, side, -48 * crouch - 34 * air * more, 88 * crouch + 62 * air * more); arm(p, side, 28 * crouch - 118 * air, 18 + 30 * air, 31 + 18 * air); }
  return Object.assign(p, { hips: turn(10 * crouch), spine: turn(14 * crouch - 6 * air), chest: turn(8 * crouch - 6 * air), head: turn(-14 * crouch + 6 * air) });
} };

MOVES.hurt = { seconds: 0.5, frames: 16, pose(t) {
  const p = rest(), k = smooth(t / 0.2) * (1 - smooth((t - 0.45) / 0.55));
  for (const [side, s] of [["l", 1], ["r", -1]]) arm(p, side, -20 * k, 12 + 50 * k, 31 + 30 * k);
  leg(p, "l", -10 * k, 18 * k); leg(p, "r", 14 * k, 8 * k);
  return Object.assign(p, { hips: turn(-6 * k, 8 * k), spine: turn(-14 * k), chest: turn(-12 * k, 10 * k), neck: turn(-8 * k), head: turn(-18 * k, -12 * k, 6 * k) });
} };

// Knocked over backwards; the sheet maker lowers the hips to the ground.
MOVES.fall = { seconds: 1.1, frames: 24, pose(t) {
  const p = rest(), k = smooth(t / 0.75), buckle = sin(min(1, t / 0.75) * PI);
  for (const [side, s] of [["l", 1], ["r", -1]]) { arm(p, side, -70 * buckle - 12 * k, 30 * buckle + 8, 31 + 40 * k); leg(p, side, -40 * buckle - (side === "l" ? 8 : 2) * k, 62 * buckle + 10 * k); }
  return Object.assign(p, { hips: turn(-86 * k), spine: turn(-4 * buckle), chest: turn(-3 * buckle), head: turn(14 * buckle + 4 * k, 18 * k) });
} };

MOVES.cheer = { seconds: 1.2, frames: 24, pose(t) {
  const p = rest(), w = sin(t * 4 * PI);
  for (const [side, s] of [["l", 1], ["r", -1]]) arm(p, side, -150 + 14 * w * s, 34 + 22 * w, 44);
  leg(p, "l", -6, 12 * max(0, w)); leg(p, "r", -6, 12 * max(0, -w));
  return Object.assign(p, { spine: turn(-4, 4 * w), chest: turn(-6, 6 * w), head: turn(-10, -4 * w) });
} };
