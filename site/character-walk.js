// Walk loop (walk0..walk7) and idle for a recipe hero, plus a moving sprite sheet.
// Parts use "in" so each state shows only its own limbs; every frame has a foot on z = 0.
import { heroFromWords } from "./character-words.js";
import { makeTurnSheet, FACINGS } from "./turn-sheet.js";

export const WALK_STATES = ["walk0", "walk1", "walk2", "walk3", "walk4", "walk5", "walk6", "walk7"];
const STEP = (2 * Math.PI) / 8;

const isLeg = (name) => /^(leg|boot)_/.test(name);
const isArm = (name) => /^(arm|hand)_/.test(name);

/** Stride pose of frame i: legs opposite each other, arms opposite legs, 1 voxel body bob. */
export function walkOffsets(i) {
  const k = ((i % 8) + 8) % 8;
  const s = Math.sin(k * STEP);        // +1 left leg forward, -1 left leg back
  const c = Math.cos(k * STEP);        // passing vs contact
  const bob = c > 0 ? 0 : 1;          // 1 voxel body bob, twice per cycle (frames 0 and 4 pass)
  const stride = Math.round(s * 3);   // -3..3 voxels along y (front is high y)
  const lift = Math.round((1 - Math.abs(s)) * 0); // keep both boots planted at z = 0
  return { stride, lift, bob, leftLegY: stride, rightLegY: -stride, leftArmY: -stride, rightArmY: stride, capeLag: Math.sin(((k + 7) % 8) * STEP) };
}

/**
 * A recipe with states walk0..walk7 and every part tagged with "in": [state].
 * Standing parts (torso, head, hat...) follow the body bob; boots and legs shift along y
 * with one leg forward and the other back, always touching z = 0. Cape or hair lags 1 frame.
 */
export function walkRecipe(base = heroFromWords()) {
  const clean = (p) => { const q = structuredClone(p); delete q.in; return q; };
  const parts = [];
  for (let i = 0; i < 8; i += 1) {
    const state = WALK_STATES[i], o = walkOffsets(i);
    for (const src of base.parts) {
      const p = clean(src);
      p.in = [state];
      if (isLeg(p.name)) {
        const left = p.name.endsWith("_l");
        const dy = left ? o.leftLegY : o.rightLegY;
        p.at = [p.at[0], p.at[1] + (p.name.startsWith("boot") ? dy : Math.round(dy / 2)), 0];
      } else if (isArm(p.name)) {
        const left = p.name.endsWith("_l");
        const dy = left ? o.leftArmY : o.rightArmY;
        p.at = [p.at[0], p.at[1] + dy, p.at[2] + o.bob];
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
  };
  return { rgba, width: outW, height: outH, meta, problems: [], warnings: made.warnings || [] };
}
