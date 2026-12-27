// recipe.export() in JavaScript: the colour strip, the light strip and the JSON beside them,
// as plain pixels. Used by the tools for an AI (mcp/) and by the pages.
import { voxelizeRecipe } from "./recipe-voxels.js";
import { framePlan } from "./recipe-frames.js";
import { glowSpots, lightStrip, partFlags } from "./recipe-light.js";

export const SQUASH = 0.62, SPACING = 0.86;

/** The strip pixels: slices left to right (ground first), one row of slices per frame. */
export function colourStrip(volumes) {
  const { w, l, h } = volumes[0];
  const width = h * w, height = l * volumes.length;
  const rgba = new Uint8Array(width * height * 4);
  volumes.forEach(({ rgb }, f) => {
    for (let z = 0, i = 0; z < h; z += 1) {
      for (let y = 0; y < l; y += 1) {
        for (let x = 0; x < w; x += 1, i += 1) {
          const v = rgb[i];
          if (!v) continue;
          rgba.set([(v >> 16) & 255, (v >> 8) & 255, v & 255, 255], ((f * l + y) * width + z * w + x) * 4);
        }
      }
    }
  });
  return { rgba, width, height };
}

/**
 * A recipe that has no problems (see buildProblems) as { strip, light, meta, volumes }.
 * strip and light are { rgba, width, height }.
 */
export function exportRecipe(recipe) {
  const { frames, clips, states } = framePlan(recipe);
  const volumes = frames.map((frame) => voxelizeRecipe(recipe, frame));
  const [w, l, h] = recipe.size;
  const flags = partFlags(recipe);
  const strip = colourStrip(volumes);
  const meta = {
    name: recipe.name, count: h, slice_w: w, slice_h: l, strip_w: strip.width, strip_h: strip.height,
    squash: SQUASH, spacing: SPACING,
  };
  if (frames.length > 1) Object.assign(meta, { frames: frames.length, fps: recipe.fps ?? 8 });
  if (Object.keys(clips).length) meta.clips = clips;
  if (Object.keys(states).length) meta.states = states;
  meta.source = { w, l, h, recipe };
  meta.light = `${recipe.name}_strip_light.png`;
  if (volumes.some((v) => v.owner.some((o) => o >= 0 && flags.glows[o]))) meta.glow = volumes.map((v) => glowSpots(v, flags));
  return { strip, light: lightStrip(volumes, flags), meta, volumes };
}
