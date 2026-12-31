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

/** The same clip, with each hand that holds something turned in the pictures where it would dip. */
export function heldUp(rig, meshes, clip) {
  const turned = (pose, hand, by) => (by ? { ...pose, [hand]: { ...pose[hand], fwd: (pose[hand]?.fwd || 0) + by } } : pose);
  const hands = ["hand_l", "hand_r"].map((hand) => {
    const held = meshes.filter((mesh) => rig.of[mesh.name] === hand);
    // The smallest turn one way that clears the floor.
    const need = (pose, way) => {
      for (let by = 0; by <= 180; by += 5) if (lowest(rig, held, turned(pose, hand, by * way)) > -0.25) return by * way;
      return Infinity * way;
    };
    // One way for the whole clip, so the thing never flips between two pictures.
    const worst = (way) => Math.max(...Array.from({ length: clip.frames + 1 }, (_, f) => Math.abs(need(clip.pose(f / clip.frames), way))));
    return held.length ? { hand, need, way: worst(1) <= worst(-1) ? 1 : -1 } : null;
  }).filter(Boolean);
  // Where no turn clears the floor, under a lying hero say, the hand is left as it is.
  const turn = (by) => (Number.isFinite(by) ? by : 0);
  return { ...clip, pose: (t) => hands.reduce((pose, { hand, need, way }) => turned(pose, hand, turn(need(pose, way))), clip.pose(t)) };
}
