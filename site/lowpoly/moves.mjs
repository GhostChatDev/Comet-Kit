// The low-poly people's own moves: drawn key poses and a few curves. Here the ones that go round
// (idle, walk, run) and the helpers; acts.mjs has the ones that play once, swing.mjs moves the cloth.
// Angles as in rig.js: fwd swings a limb forward (on the trunk, minus leans forward), ry turns, rz tips.
import { stride, transformsOf } from "../rig.js";
import { stand } from "../moves-more.js";

export const TURN = Math.PI * 2;
export const SIDES = ["l", "r"];
/** rz that takes a limb of side `s` away from the body by `deg`. */
export const out = (s, deg) => (s === "l" ? -deg : deg);
/** An arm: swung forward, held out, the elbow bent. */
export const arm = (s, fwd, away = 0, bend = 0, ry = 0) => ({ [`arm_${s}`]: { fwd, rz: out(s, away), ry }, [`fore_${s}`]: { fwd: bend } });
/** A leg: the thigh forward, the knee bent, the foot turned from flat by `toe` (minus: toes down). */
export const leg = (s, thigh, knee, toe = 0, away = 0) => ({ [`leg_${s}`]: { fwd: thigh, rz: out(s, away) }, [`shin_${s}`]: { fwd: -knee }, [`boot_${s}`]: { fwd: knee - thigh + toe, rz: -out(s, away) } });

/**
 * The hand's own turn that undoes all the turns of the arm above it, so that what it holds stands as it
 * was made: solved from the arm's matrix, m = Ry(ry) Rx(-fwd) Rz(rz).
 */
export function upright(rig, pose, s, yaw = 0) {
  const { m } = transformsOf(rig, { ...pose, [`hand_${s}`]: {} })[`fore_${s}`];
  const [c, n] = [Math.cos((yaw * Math.PI) / 180), Math.sin((yaw * Math.PI) / 180)];
  // the inverse of a turn is its mirror; then the way the thing is to face
  const back = [0, 1, 2].map((r) => [m[0][r] * c - m[2][r] * n, m[1][r], m[0][r] * n + m[2][r] * c]);
  const deg = 180 / Math.PI;
  return { fwd: Math.asin(Math.max(-1, Math.min(1, back[1][2]))) * deg, ry: Math.atan2(back[0][2], back[2][2]) * deg, rz: Math.atan2(back[1][0], back[1][1]) * deg };
}

/**
 * In a deep crouch a long staff would reach into the floor: the arm comes forward and bends by as much
 * as the hand is short of the height it needs. In proportion, so nothing jumps.
 */
function raise(rig, pose, s) {
  const hand = rig.joints.find((j) => j.name === `hand_${s}`).pivot, a = pose[`arm_${s}`] || {}, f = pose[`fore_${s}`] || {};
  const { m, t } = transformsOf(rig, pose)[`fore_${s}`];
  const short = hand[1] - 0.8 - (m[1][0] * hand[0] + m[1][1] * hand[1] + m[1][2] * hand[2] + t[1]);
  if (short <= 0) return;
  const more = Math.min(100, short * 10);
  pose[`arm_${s}`] = { ...a, fwd: (a.fwd || 0) + more * 0.3, rz: (a.rz || 0) + out(s, more * 0.08) };
  pose[`fore_${s}`] = { ...f, fwd: (f.fwd || 0) + more };
}

/** What a hand holds keeps its angle to the ground while the arm moves: a staff all the way, a blade half. */
export function carry(rig, pose, share = { staff: 1, sword: 0.45 }, hold = true) {
  const w = rig.weapon;
  // a shield is held up before the body, facing forward, and swings only a little
  if (rig.shield && hold !== "block") {
    const s = rig.shield, swing = pose[`arm_${s}`]?.fwd || 0;
    pose[`arm_${s}`] = { fwd: 26 + swing * 0.2, rz: out(s, 8), ry: s === "r" ? -14 : 14 };
    pose[`fore_${s}`] = { fwd: 68 };
  }
  if (rig.shield) pose[`hand_${rig.shield}`] = Object.fromEntries(Object.entries(upright(rig, pose, rig.shield)).map(([key, v]) => [key, v * 0.85]));
  if (!w || !share[w.type]) return pose;
  if (w.type === "staff") raise(rig, pose, w.s);
  const full = upright(rig, pose, w.s);
  pose[`hand_${w.s}`] = Object.fromEntries(Object.entries(full).map(([key, v]) => [key, v * share[w.type]]));
  return pose;
}

function idle(rig, t) {
  const a = t * TURN, breath = Math.sin(a * 2), shift = Math.sin(a) * 0.55, lean = (Math.atan(shift / 30) * 180) / Math.PI;
  const pose = {
    hips: { ry: Math.sin(a) * 2 }, chest: { dy: breath * 0.28, fwd: breath * 1.3, ry: -Math.sin(a) * 2.5 },
    head: { fwd: -breath + Math.sin(a * 2 - 0.6) * 1.2, ry: Math.sin(a - 0.5) * 9, rz: Math.sin(a) * 1.5 },
    ...arm("l", 1.5 * breath, 1.6 + breath * 1.4, 9 + breath * 2), ...arm("r", 1.5 * breath, 1.6 + breath * 1.4, 9 + breath * 2),
    // the weight goes from foot to foot; the feet stay where they are
    leg_l: { rz: -lean }, leg_r: { rz: -lean }, boot_l: { rz: lean }, boot_r: { rz: lean },
  };
  const made = carry(rig, stand(rig, pose, 0, ""));
  made.root.dx = shift;
  return made;
}

/** walk and run: `reach` the sine of the longest step, `lift` the knee, `bend` the elbows. */
function step(rig, t, { reach, lift, lean, swing, bend, twist, air, narrow }) {
  const a = t * TURN, c = Math.cos(a);
  const pose = {
    hips: { ry: c * twist, rz: Math.sin(a) * 2, fwd: lean * 0.3 }, chest: { ry: -c * twist * 2.1, fwd: lean * 0.7, rz: -Math.sin(a) * 2.6 },
    head: { ry: c * twist, fwd: -lean * 0.75 + Math.cos(a * 2) * 1.6 },
  };
  for (const [s, late] of [["l", 0], ["r", 0.5]]) {
    const p = (t + late) % 1, { thigh, knee } = stride(p, reach, lift);
    // heel first, then the foot rolls and leaves on its toes; the knee gives under the weight
    const give = p < 0.2 ? Math.sin((p / 0.2) * Math.PI) * 9 : 0;
    const heel = p > 0.82 ? Math.sin(((p - 0.82) / 0.18) * (Math.PI / 2)) : 0; // the toes come up before the heel lands
    const toe = p < 0.12 ? 16 * (1 - p / 0.12) : p > 0.36 && p < 0.62 ? -26 * Math.sin(((p - 0.36) / 0.26) * Math.PI) : 16 * heel;
    Object.assign(pose, leg(s, thigh + give * 0.5, knee + give, toe, -narrow));
    // the arm goes against its leg, a moment behind it, and bends more on the way forward
    const go = -stride((p + 0.94) % 1, reach, lift).thigh / ((Math.asin(reach) * 180) / Math.PI);
    Object.assign(pose, arm(s, go * swing, 3, bend + Math.max(0, go) * bend * 0.8));
  }
  const made = carry(rig, stand(rig, pose, Math.abs(Math.sin(a)) * air, ""));
  made.root.dx = -Math.sin(a) * 0.5;
  return made;
}

export const ROUND = [
  { id: "idle", label: "Idle", seconds: 3.6, frames: 36, loop: true, wind: () => 0.04, body: idle },
  { id: "walk", label: "Walk", seconds: 0.95, frames: 24, loop: true, wind: () => 0.32, body: (rig, t) => step(rig, t, { reach: 0.46, lift: 62, lean: -5, swing: 27, bend: 14, twist: 6, air: 0, narrow: 2.5 }) },
  { id: "run", label: "Run", seconds: 0.66, frames: 22, loop: true, wind: () => 0.95, body: (rig, t) => step(rig, t, { reach: 0.64, lift: 108, lean: -17, swing: 48, bend: 62, twist: 9, air: 2.6, narrow: 3 }) },
];
