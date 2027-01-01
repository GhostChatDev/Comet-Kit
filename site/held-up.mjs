// What a hand holds never goes through the floor: the hand turns just enough to keep it above.
import { transformsOf } from "./rig.js";

function lowest(rig, meshes, pose) {
  const all = transformsOf(rig, pose);
  let low = Infinity;
  for (const { name, position: p } of meshes) {
    const { m, t } = all[rig.of[name]];
    for (let v = 0; v < p.length; v += 3) low = Math.min(low, m[1][0] * p[v] + m[1][1] * p[v + 1] + m[1][2] * p[v + 2] + t[1]);
  }
  return low;
}

/**
 * The same clip, with each hand that holds something turned in the pictures where it would dip.
 * `least`: where no turn clears the floor, take the one that dips least, instead of leaving the hand as it is.
 */
export function heldUp(rig, meshes, clip, { least = false } = {}) {
  const turned = (pose, hand, by) => (by ? { ...pose, [hand]: { ...pose[hand], fwd: (pose[hand]?.fwd || 0) + by } } : pose);
  const hands = ["hand_l", "hand_r"].map((hand) => {
    const held = meshes.filter((mesh) => rig.of[mesh.name] === hand);
    // The smallest turn one way that clears the floor.
    const need = (pose, way) => {
      let best = -Infinity, at = Infinity;
      for (let by = 0; by <= 180; by += 5) { const low = lowest(rig, held, turned(pose, hand, by * way)); if (low > -0.25) return by * way; if (least && low > best) [best, at] = [low, by]; }
      return at * way;
    };
    // One way for the whole clip, so the thing never flips between two pictures.
    const worst = (way) => Math.max(...Array.from({ length: clip.frames + 1 }, (_, f) => Math.abs(need(clip.pose(f / clip.frames), way))));
    // With `least`: the way that leaves the smaller dip over the whole clip.
    const dip = (way) => Array.from({ length: clip.frames + 1 }, (_, f) => clip.pose(f / clip.frames)).reduce((sum, pose) => sum + Math.max(0, -0.25 - lowest(rig, held, turned(pose, hand, need(pose, way)))), 0);
    const score = least && held.length ? [dip(1), dip(-1)] : [0, 0], even = Math.abs(score[0] - score[1]) < 0.5;
    return held.length ? { hand, need, way: (even ? worst(1) <= worst(-1) : score[0] < score[1]) ? 1 : -1 } : null;
  }).filter(Boolean);
  // Where no turn clears the floor, under a lying hero say, the hand is left as it is.
  const turn = (by) => (Number.isFinite(by) ? by : 0);
  return { ...clip, pose: (t) => hands.reduce((pose, { hand, need, way }) => turned(pose, hand, turn(need(pose, way))), clip.pose(t)) };
}
