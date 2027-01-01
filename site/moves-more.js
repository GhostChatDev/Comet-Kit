// Every move of a block hero in one table. Idle, walk and strike come from rig.js; the others are
// keys here: [moment 0..1, { joint: angles }, how to arrive, height off the ground in cells].
// Arrive "out" winds up, "in" is the fast middle, "soft" settles; two alike keys are a held pose.
import { MOVES, poseAt, led, stride, transformsOf } from "./rig.js";

export const ALL_MOVES = [
  MOVES[0], MOVES[1],
  { id: "run", label: "Run", seconds: 0.55, frames: 8 },
  { id: "jump", label: "Jump", seconds: 1.1, frames: 16 },
  MOVES[2],
  { id: "dash", label: "Dash", seconds: 0.7, frames: 12 },
  { id: "hurt", label: "Hurt", seconds: 0.7, frames: 10 },
  { id: "win", label: "Win", seconds: 1.6, frames: 20 },
];

export const LOOPS = ["idle", "walk", "run"]; // the others play once

const both = (joint, angles) => ({ [`${joint}_l`]: angles, [`${joint}_r`]: angles });
const arms = (fwd, out = 0, bend = 0) => ({ arm_l: { fwd, rz: out }, arm_r: { fwd, rz: -out }, ...both("fore", { fwd: bend }) });
const legs = (thigh, knee) => ({ ...both("leg", { fwd: thigh }), ...both("shin", { fwd: -knee }), ...both("boot", { fwd: knee - thigh }) });

const CROUCH = { chest: { fwd: -18 }, head: { fwd: 10 }, ...legs(35, 65), ...arms(-35, 8, 20) };
const LEAP = { chest: { fwd: 4 }, ...legs(12, 20), ...arms(150, 14, 10) };
const TUCK = { chest: { fwd: -6 }, ...legs(48, 80), ...arms(120, 24, 30) };
const COIL = { chest: { fwd: 10 }, head: { fwd: -6 }, leg_l: { fwd: -10 }, leg_r: { fwd: 28 }, shin_r: { fwd: -38 }, ...arms(35, 6, 40) };
const LUNGE = { chest: { fwd: -30 }, head: { fwd: 22 }, leg_l: { fwd: 52 }, shin_l: { fwd: -48 }, leg_r: { fwd: -48 }, shin_r: { fwd: -8 }, boot_r: { fwd: 40 }, ...arms(-60, 16, 15) };
const RECOIL = { chest: { fwd: 26, ry: 5 }, head: { fwd: 20, ry: -12 }, leg_r: { fwd: -26 }, shin_r: { fwd: -18 }, ...arms(-85, -40, 10) };
const CHEER = { chest: { fwd: 9 }, head: { fwd: 12 }, arm_l: { fwd: 20, rz: -30 }, arm_r: { fwd: 155, rz: 35 }, fore_r: { fwd: 5 }, hand_r: { fwd: -30 } };
const DIP = { chest: { fwd: -10 }, ...legs(24, 45), ...arms(10, 10, 30) };

const KEYS = {
  jump: [[0, {}], [0.22, CROUCH, "out"], [0.34, LEAP, "in"], [0.5, TUCK, "out", 14], [0.66, TUCK, "soft", 14], [0.78, CROUCH, "in"], [1, {}, "soft"]],
  dash: [[0, {}], [0.22, COIL, "out"], [0.36, LUNGE, "in"], [0.72, LUNGE], [1, {}, "soft"]],
  hurt: [[0, {}], [0.16, RECOIL, "out"], [0.5, RECOIL], [1, {}, "soft"]],
  win: [[0, {}], [0.18, DIP, "out"], [0.3, CHEER, "in", 7], [0.42, CHEER, "in"], [0.52, DIP, "soft"], [0.62, CHEER, "out"], [0.85, CHEER], [1, {}, "soft"]],
};

function run(t) {
  const a = t * 2 * Math.PI, out = { chest: { fwd: -17, ry: Math.sin(a) * 9 }, head: { fwd: 10, ry: -Math.sin(a) * 6 } };
  for (const [s, late] of [["l", 0], ["r", 0.5]]) {
    const { thigh, knee } = stride(t + late, 0.7, 105);
    Object.assign(out, { [`leg_${s}`]: { fwd: thigh }, [`shin_${s}`]: { fwd: -knee }, [`boot_${s}`]: { fwd: knee - thigh },
      [`arm_${s}`]: { fwd: -thigh }, [`fore_${s}`]: { fwd: 68 } });
  }
  return out;
}

const apply = ({ m, t }, p) => [0, 1, 2].map((r) => m[r][0] * p[0] + m[r][1] * p[1] + m[r][2] * p[2] + t[r]);
// Where the sole of each boot is in this pose: { l: [height, front], r }.
function soles(rig, pose) {
  const all = transformsOf(rig, pose);
  return Object.fromEntries(["l", "r"].map((s) => {
    const points = rig.soles[s].map((p) => apply(all[`boot_${s}`], p));
    return [s, [Math.min(...points.map((p) => p[1])), points.reduce((n, p) => n + p[2], 0) / points.length]];
  }));
}

/** The pose between keys at moment `t`, and how high off the ground it is, in cells. */
export function keyed(keys, t) {
  const air = led(keys.map(([at, , ease, up = 0]) => [at, { root: { up } }, ease]), t).root.up;
  return { pose: led(keys, t), air };
}

/** Finish a pose: what a hand carries stays upright (hold "upright", or "run": close too), and the lower foot is at `air`. */
export function stand(rig, pose, air, hold) {
  const lift = air * (rig.scale ?? 1); // a classic hero has cells twice as big
  if (hold) for (const s of rig.carries) {
    const arm = pose[`arm_${s}`]?.fwd || 0, fore = pose[`fore_${s}`]?.fwd || 0;
    if (hold === "run") Object.assign(pose, { [`arm_${s}`]: { fwd: arm * 0.4 + 6 }, [`fore_${s}`]: { fwd: 30 } });
    const up = pose[`arm_${s}`]?.fwd || 0, bent = hold === "run" ? 30 : fore;
    pose[`hand_${s}`] = { fwd: -(up + bent) * 0.92 };
  }
  const at = soles(rig, pose);
  pose.root = { dy: lift - Math.min(at.l[0], at.r[0]) };
  return pose;
}

/** Smaller steps under a long dress or cape (rig.hem is how much of each step is left), so no boot comes through the cloth. */
function under(rig, pose) {
  if (!rig.hem) return pose;
  const less = ["l", "r"].flatMap((s) => { const leg = (pose[`leg_${s}`]?.fwd || 0) * Math.max(0.5, rig.hem), shin = (pose[`shin_${s}`]?.fwd || 0) * rig.hem; return [[`leg_${s}`, { ...pose[`leg_${s}`], fwd: leg }], [`shin_${s}`, { ...pose[`shin_${s}`], fwd: shin }], [`boot_${s}`, { ...pose[`boot_${s}`], fwd: (pose[`boot_${s}`]?.fwd || 0) * rig.hem }]]; });
  return { ...pose, ...Object.fromEntries(less) };
}

/** The pose of any move at moment `t`, 0 to 1. A new move has the lower foot on the ground, or in the air. */
export function movePose(rig, move, t) {
  const now = t % 1;
  if (!KEYS[move] && move !== "run") return rig.hem && move === "walk" ? stand(rig, under(rig, poseAt(rig, move, now)), 0, "") : poseAt(rig, move, now);
  if (move === "run") return stand(rig, under(rig, run(now)), Math.abs(Math.sin(now * 2 * Math.PI)) * 2.5, "run");
  // Height goes up and down between the keys, as the angles do.
  const { pose, air } = keyed(KEYS[move], now);
  return stand(rig, under(rig, pose), air, move === "dash" || move === "hurt" ? "" : "upright");
}

/** Cells the game moves the hero after each picture, measured from the foot that stands. */
export function travelOf(rig, move, frames) {
  if (move !== "walk" && move !== "run") return Array(frames).fill(0);
  return Array.from({ length: frames }, (_, f) => {
    const now = soles(rig, movePose(rig, move, f / frames)), next = soles(rig, movePose(rig, move, (f + 1) / frames));
    const low = Math.min(now.l[0], now.r[0]); // of two feet down, the one that goes back carries the hero
    const back = ["l", "r"].filter((s) => now[s][0] < low + 0.3).map((s) => now[s][1] - next[s][1]);
    return Math.round(Math.max(0, ...back) * 10) / 10;
  });
}
