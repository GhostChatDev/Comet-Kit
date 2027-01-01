// More moves for a block hero, taken from the free mesh2motion library (CC0) and fitted to our own body:
// feet on the ground, what a hand holds the right way up, and a start and end in the hero's own stand.
import { BORROWED } from "./moves-borrowed-data.js";
import { transformsOf } from "./rig.js";
import { stand } from "./moves-more.js";
import { anglesOf, matrixIn, midway, times, turned } from "./turns.js";

/** Like ALL_MOVES of moves-more.js; `play(rig, id, t)` gives the pose, `speed(rig, id)` the cells a second. */
export const MORE_MOVES = Object.entries(BORROWED).map(([id, { label, seconds, frames, loop }]) => ({ id, label, seconds, frames, loop, play: borrowedPose, speed: speedOf }));

const BLADE = ["slash", "slash_back", "heavy", "block"]; // here the hand turns the blade; else a held thing stays upright
const FREE = ["punch", "throw", "wave"];
const LIFT = 35, SWAY = 24; // degrees: a wave with full hands
const SETTLE = 0.16, BACK = 0.32; // seconds to come out of the stand and to go back to it
const other = (joint) => joint.replace(/_([lr])$/, (_, s) => (s === "l" ? "_r" : "_l"));
const named = ([fwd, ry, rz]) => ({ fwd, ry, rz });

/** The pose of a borrowed move at moment `t`, 0 to 1. */
export function borrowedPose(rig, id, t) {
  const { frames, seconds, loop, up, shift, angles } = BORROWED[id], now = (t % 1) * frames, a = Math.floor(now), k = now - a;
  // These are done with the right hand. A thing held on the left is swung with the left; a wave or a punch takes the free hand.
  const only = rig.carries.length === 1 ? rig.carries[0] : "", mirror = only === (BLADE.includes(id) ? "l" : FREE.includes(id) ? "r" : "none");
  // The way out of the stand and back is in the data; here only the grip on a blade follows it.
  const near = loop ? 1 : Math.min(1, ((t % 1) * seconds) / SETTLE, ((1 - (t % 1)) * seconds) / BACK), own = near * near * (3 - 2 * near);
  const pose = {};
  for (const [joint, list] of Object.entries(angles)) {
    const [fwd, ry, rz] = midway(list[a], list[a + 1], k);
    pose[mirror ? other(joint) : joint] = named(mirror ? [fwd, -ry, -rz] : [fwd, ry, rz]);
  }
  const full = id === "wave" && rig.carries.length === 2;
  if (full) pose.arm_r = { ...pose.arm_r, fwd: pose.arm_r.fwd + LIFT * own };
  holdWell(rig, pose, BLADE.includes(id) ? own : 0);
  // With both hands full the sword greets: held high and swayed, or nothing would be seen of the wave.
  if (full) pose.hand_r = named(anglesOf(times(matrixIn([pose.hand_r.fwd, pose.hand_r.ry, pose.hand_r.rz]), matrixIn([0, 0, SWAY * own * Math.sin((t % 1) * 6 * Math.PI)]))));
  const at = (list) => list[a] * (1 - k) + list[a + 1] * k;
  const { root, ...rest } = stand(rig, pose, at(up)), way = [0, 1].map((i) => at(shift.map((v) => v[i])) * (rig.scale ?? 1));
  return { ...rest, root: { ...root, dx: mirror ? -way[0] : way[0], dz: way[1] } };
}

// Our heroes hold a thing along the arm, theirs across the hand: `grip` 1 turns it across, 0 keeps it upright.
function holdWell(rig, pose, grip) {
  const all = transformsOf(rig, pose);
  for (const s of rig.carries) {
    const m = all[`fore_${s}`].m, back = [0, 1, 2].map((r) => m.map((row) => row[r]));
    const upright = anglesOf(back), { fwd, ry, rz } = pose[`hand_${s}`];
    const across = anglesOf(times(matrixIn([fwd, ry, rz]), matrixIn([-90, 0, 0])));
    pose[`hand_${s}`] = named(midway(upright, across, grip));
  }
}

const GOING = ["stroll", "jog", "sprint", "sneak"], MOMENTS = 240;
/** How fast a hero goes over the ground in this move so that the standing foot does not slide, in the hero's cells a second. */
export function speedOf(rig, id) {
  if (!GOING.includes(id)) return 0;
  const soles = Array.from({ length: MOMENTS + 1 }, (_, f) => {
    const all = transformsOf(rig, borrowedPose(rig, id, f / MOMENTS));
    return ["l", "r"].flatMap((s) => rig.soles[s].map((p) => turned(all[`boot_${s}`].m, p).map((v, i) => v + all[`boot_${s}`].t[i])));
  });
  const low = 0.4 * (rig.scale ?? 1), seen = soles.slice(1).flatMap((pose, f) => pose.flatMap((p, i) => (Math.max(p[1], soles[f][i][1]) < low ? [soles[f][i][2] - p[2]] : [])));
  return (seen.sort((a, b) => a - b)[seen.length >> 1] * MOMENTS) / BORROWED[id].seconds;
}
