// Poses for the game sample: the hero maker's own hero with its arms, legs and body moved.
// Data first (where each arm goes), then two small functions. +y is forward, z is up.
import { TRAVEL } from "./character-joints.js";
import { walkRecipe } from "./character-walk.js";
import { phaseOf } from "./sample-rules.js";

// Each arm shape is [y, z, long, tall] for the upper arm, forearm and hand.
const ARMS = {
  out: [[15, 20, 6, 4], [20, 20, 6, 3], [25, 20, 5, 4]],
  back: [[9, 20, 6, 4], [8, 17, 4, 5], [11, 16, 4, 3]],
  high: [[14, 22, 4, 5], [13, 27, 4, 5], [12, 32, 5, 4]],
  down: [[16, 18, 5, 4], [20, 16, 5, 3], [24, 14, 4, 4]],
  cover: [[16, 19, 4, 4], [19, 19, 3, 7], [19, 26, 4, 4]],
  slack: [[12, 18, 4, 6], [11, 14, 4, 4], [11, 12, 4, 2]],
};

// near/far: the arm on the viewer's side and the other. lean: body forward. stride: feet apart.
const POSES = {
  "jab-wind": { near: "back", far: "cover", lean: -1, stride: true },
  "jab-strike": { near: "out", far: "cover", lean: 2, stride: true },
  "jab-back": { far: "cover", stride: true },
  "shove-wind": { near: "back", far: "back", lean: -3, stride: true },
  "shove-strike": { near: "out", far: "out", lean: 4, stride: true },
  "swing-wind": { near: "high", far: "high", lean: -2, stride: true },
  "swing-strike": { near: "down", far: "down", lean: 4, stride: true },
  "swing-back": { near: "down", far: "down", lean: 2, stride: true },
  "shove-back": { far: "cover", stride: true },
  guard: { near: "cover", far: "cover", lean: -1, stride: true },
  hurt: { near: "slack", far: "slack", lean: -3, stride: true },
  reel: { near: "slack", far: "high", lean: -4, stride: true },
};

export const WALK_POSES = Array.from({ length: 8 }, (_, i) => `walk${i}`);
export const POSE_NAMES = ["ready", ...WALK_POSES, ...Object.keys(POSES)];

const ARM_PART = /^(arm|fore|hand)_(l|r)$/;
const LEG_PART = /^(leg|shin|boot)_(l|r)$/;

// The maker's belt is deep, to cover hips that twist a long way. Side on it looks like a tray.
const trimBelt = (part) => (part.name === "belt" ? { ...part, at: [part.at[0], 12, part.at[2]], size: [part.size[0], 8, 1] } : part);

/** The hero recipe `base` in one pose. `near` is the side ("l" or "r") that faces the viewer. */
export function poseRecipe(base, name, near = "r") {
  const walking = WALK_POSES.indexOf(name), pose = POSES[name];
  const state = walking >= 0 ? name : pose?.stride ? "walk2" : null;
  if (!state) return { ...structuredClone(base), parts: structuredClone(base.parts).map(trimBelt) };
  const walked = walkRecipe(base).parts.filter((p) => p.in[0] === state).map(({ in: _in, ...p }) => p);
  if (walking >= 0) return { ...structuredClone(base), parts: walked.map(trimBelt) };
  const parts = base.parts.map((source) => {
    if (LEG_PART.test(source.name)) return walked.find((p) => p.name === source.name);
    const part = structuredClone(source), arm = ARM_PART.exec(source.name);
    const shape = arm && ARMS[pose[arm[2] === near ? "near" : "far"]];
    if (shape) {
      const [y, z, long, tall] = shape[["arm", "fore", "hand"].indexOf(arm[1])];
      part.at = [part.at[0], y, z];
      part.size = [part.size[0], long, tall];
    } else part.at[1] += pose.lean ?? 0;
    part.at[1] = Math.max(0, Math.min(base.size[1] - part.size[1], part.at[1]));
    return part;
  });
  return { ...structuredClone(base), parts: parts.map(trimBelt) };
}

const CYCLE = TRAVEL.reduce((sum, v) => sum + v, 0);

/** The walk frame after `voxels` of ground: each frame lasts as far as its planted foot goes. */
function walkFrame(voxels) {
  let left = ((voxels % CYCLE) + CYCLE) % CYCLE, i = 0;
  while (left >= TRAVEL[i]) left -= TRAVEL[i++];
  return WALK_POSES[i];
}

/** Which pose a fighter shows. `walking` is -1, 0 or 1; `voxels` is how far it has walked. */
export function poseFor(state, side, walking = 0, voxels = 0) {
  const who = state[side];
  if (who.act === "strike") {
    return `${who.move}-${{ windup: "wind", active: "strike", recover: "back" }[phaseOf(who)]}`;
  }
  if (who.act === "guard") return "guard";
  if (who.act === "stun") return "hurt";
  if (who.act === "reel") return "reel";
  if (walking) return walkFrame(voxels);
  // A block frees the hero at once, so the raised arms are held a moment for the eye.
  return side === "hero" && state.foe.act === "reel" && state.foe.t < 14 ? "guard" : "ready";
}
