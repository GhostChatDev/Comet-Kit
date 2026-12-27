// Which frames a recipe has, and what only shows when it is built. The same answers as
// recipe.py: _plan() for the frames, make() for the problems (tests/same_answers.test.mjs).
import { voxelizeRecipe } from "./recipe-voxels.js";

export const MAX_STRIP_TALL = 4096; // frames x length: some phones hold no taller picture
export const MAX_WORK = 60_000_000; // voxels looked at for all copies in all frames

/**
 * The frames of a recipe: { frames: [{ state, angles }], clips, states }.
 * Each state has one still frame. Parts with the very same "turn" move as one and add the
 * frames of their turn; `clips` names those frames by part, `states` gives each state's first frame.
 */
export function framePlan(recipe) {
  const parts = recipe.parts || [];
  const frames = [], clips = {}, states = {};
  const turning = new Map();
  parts.forEach((part, i) => {
    if ((part.turn?.steps ?? 1) > 1) {
      const key = JSON.stringify(Object.entries(part.turn).sort(([a], [b]) => (a < b ? -1 : 1)));
      turning.set(key, [...(turning.get(key) || []), i]);
    }
  });
  for (const state of recipe.states?.length ? recipe.states : [null]) {
    const first = frames.length;
    frames.push({ state, angles: {} });
    if (state !== null) states[state] = first;
    for (const numbers of turning.values()) {
      const shown = numbers.filter((i) => state === null || (parts[i].in || [state]).includes(state));
      if (!shown.length) continue;
      const turn = parts[shown[0]].turn;
      const start = turn.from ?? 0, end = turn.to ?? 0;
      const last = turn.loop ?? true ? turn.steps : turn.steps - 1;
      const clip = [first];
      for (let step = 1; step < turn.steps; step += 1) {
        clip.push(frames.length);
        frames.push({ state, angles: Object.fromEntries(shown.map((i) => [i, start + ((end - start) * step) / last])) });
      }
      for (const i of shown) clips[state === null ? parts[i].name : `${state}_${parts[i].name}`] = clip;
    }
  }
  return { frames, clips, states };
}

/**
 * What is wrong with a recipe that passed the rules, one sentence each: a part that sticks
 * out of the size, a frame with nothing in it, too many frames, too much work. [] is good.
 */
export function buildProblems(recipe) {
  const { frames } = framePlan(recipe);
  const [w, l, h] = recipe.size;
  if (frames.length * l > MAX_STRIP_TALL) {
    return [`${frames.length} frames of length ${l} make a strip over ${MAX_STRIP_TALL} px tall: use fewer "steps", fewer "states" or a shorter size`];
  }
  const work = recipe.parts.reduce((sum, p) => sum + p.size[0] * p.size[1] * p.size[2] * (p.repeat?.count || 1) * 2 ** (p.mirror || "").length, 0);
  if (work * frames.length > MAX_WORK) return ["this recipe is too much work to build: use fewer or smaller parts, copies or frames"];
  const out = new Set(), empty = [];
  for (const frame of frames) {
    const made = voxelizeRecipe(recipe, frame);
    made.sticksOut.forEach((i) => out.add(i));
    if (!made.rgb.some(Boolean)) empty.push(`nothing is left to draw${frame.state ? ` in the state "${frame.state}"` : ""}`);
  }
  const sticking = [...out].sort((a, b) => a - b).map((i) => (
    `part "${recipe.parts[i].name}" sticks out of the size ${w} x ${l} x ${h}: move it, make it smaller or make the size bigger`));
  return [...new Set([...sticking, ...empty])];
}
