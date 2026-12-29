// Walk loop (walk0..walk7) and idle for a recipe hero, plus a moving sprite sheet.
// Parts use "in" so each state shows only its own limbs; every frame has a foot on z = 0.
import { heroFromWords } from "./character-words.js";
import { makeTurnSheet, FACINGS } from "./turn-sheet.js";
import { walkPose, BOOT_TALL, TRAVEL } from "./character-joints.js";

export const WALK_STATES = ["walk0", "walk1", "walk2", "walk3", "walk4", "walk5", "walk6", "walk7"];
const STEP = (2 * Math.PI) / 8;

const LIMB = /^(leg|shin|boot|arm|fore|hand)_(l|r)$/;

/** Stride pose of frame i: legs opposite each other, arms opposite legs, 1 voxel body bob. */
export function walkOffsets(i) {
  const k = ((i % 8) + 8) % 8;
  const pose = walkPose(k);
  const stride = pose.left.leg.ankle[0]; // -3..3 voxels along y (front is high y)
  return {
    stride, bob: pose.bob, leftLift: pose.left.lift, rightLift: pose.right.lift,
    leftLegY: stride, rightLegY: -stride,
    leftArmY: -stride + (pose.left.arm.shoulder[0] || 0),
    rightArmY: stride + (pose.right.arm.shoulder[0] || 0),
    capeLag: Math.sin(((k + 7) % 8) * STEP),
  };
}

/** Move one limb part to where the joints of this frame put it. */
function poseLimb(p, kind, side, pose) {
  const [x, y] = p.at, width = p.size[0], deep = p.size[1];
  const { leg, arm, lift } = pose[side];
  const span = (dy, from, to) => {
    p.at = [x, y + Math.round(dy), from];
    p.size = [width, deep, to - from];
  };
  const kneeZ = Math.round(leg.knee[1]), elbowZ = arm.elbow[1];
  if (kind === "leg") span((leg.hip[0] + leg.knee[0]) / 2, kneeZ, leg.hip[1]);
  else if (kind === "shin") span((leg.knee[0] + leg.ankle[0]) / 2, BOOT_TALL + lift, kneeZ);
  else if (kind === "boot") p.at = [x, y + leg.ankle[0], lift];
  else if (kind === "arm") span((arm.shoulder[0] + arm.elbow[0]) / 2, elbowZ, arm.shoulder[1]);
  else if (kind === "fore") span((arm.elbow[0] + arm.wrist[0]) / 2, arm.wrist[1], elbowZ);
  else p.at = [x, y + arm.wrist[0], 13 + pose.bob + arm.raise];
}

/**
 * A recipe with states walk0..walk7 and every part tagged with "in": [state].
 * Standing parts (torso, head, hat...) follow the body bob. Legs bend at the knee and lift
 * the foot as it swings, arms bend at the elbow, and cape or hair lags 1 frame.
 */
export function walkRecipe(base = heroFromWords()) {
  const clean = (p) => { const q = structuredClone(p); delete q.in; return q; };
  const parts = [];
  for (let i = 0; i < 8; i += 1) {
    const state = WALK_STATES[i], o = walkOffsets(i);
    for (const src of base.parts) {
      const p = clean(src);
      p.in = [state];
      const limb = LIMB.exec(p.name);
      if (limb) {
        poseLimb(p, limb[1], limb[2] === "l" ? "left" : "right", walkPose(i));
      } else if (/^(chest|hips)_/.test(p.name)) {
        const way = (p.name.startsWith("hips") ? 1 : -1) * (p.name.endsWith("_l") ? 1 : -1);
        p.at = [p.at[0], p.at[1] + way * Math.round(walkPose(i).twist), p.at[2] + o.bob];
      } else if (p.name === "cape" || p.name === "hair") {
        const sway = Math.round(o.capeLag * 1);
        p.at = [p.at[0], p.at[1] - 1 - sway, p.at[2] + o.bob];
      } else {
        p.at = [p.at[0], p.at[1], p.at[2] + o.bob];
      }
      parts.push(p);
    }
  }
  return { ...structuredClone(base), states: [...WALK_STATES], fps: 10, parts };
}

/** Idle recipe: one calm standing state named "idle". */
export function idleRecipe(base = heroFromWords()) {
  return {
    ...structuredClone(base),
    states: ["idle"],
    fps: 2,
    parts: base.parts.map((p) => { const q = structuredClone(p); q.in = ["idle"]; return q; }),
  };
}

/** Alias short name. */
export const walk = walkRecipe;

/**
 * Make a classic sprite sheet: rows are (view, clip "walk") with 8 frames each, playable by
 * sheet_sprite.gd (`hero.play_row("left", "walk")`). { directions: 4|8, scale: 1..8 }.
 */
export function makeHeroSheet(words, { directions = 4, scale = 2 } = {}) {
  const full = walkRecipe(heroFromWords(words));
  const views = FACINGS[directions];
  if (!views) return { problems: ["directions must be 4 or 8"] };
  // One walk frame at a time: all eight in one turn sheet would be taller than phones can hold.
  let made, cellW, cellH, outW, outH, rgba;
  for (let f = 0; f < WALK_STATES.length; f += 1) {
    const state = WALK_STATES[f]; // only this frame's parts, without their "in" lists
    const parts = full.parts.filter((p) => !p.in || p.in.includes(state)).map(({ in: _in, ...p }) => p);
    const { states: _states, ...one } = full;
    made = makeTurnSheet({ ...one, parts }, { directions, scale, shadow: false });
    if (made.problems?.length) return { problems: made.problems };
    if (!rgba) {
      [cellW, cellH] = made.meta.cell;
      [outW, outH] = [cellW * WALK_STATES.length, cellH * views.length];
      rgba = new Uint8Array(outW * outH * 4);
    }
    views.forEach((_, v) => { // the turn sheet has one row per facing, one column
      for (let y = 0; y < cellH; y += 1) {
        const from = (v * cellH + y) * made.width * 4;
        rgba.set(made.rgba.subarray(from, from + cellW * 4), ((v * cellH + y) * outW + f * cellW) * 4);
      }
    });
  }
  const rows = views.map((view, v) => ({ view, clip: "walk", y: v * cellH, frames: WALK_STATES.length, fps: 10 }));
  const meta = {
    kind: "pixel", name: full.name, cell: [cellW, cellH],
    pivot: [made.meta.pivot[0], made.meta.pivot[1]], tile: false, rows,
    travel: TRAVEL.map((voxels) => voxels * scale), // px to move after each frame, so feet don't slide
  };
  return { rgba, width: outW, height: outH, meta, problems: [], warnings: made.warnings || [] };
}
