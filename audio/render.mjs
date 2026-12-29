// Public entry point: one recipe object in, WAV bytes out.
// Pure ES module, works in browser (fetch/import) and Node with no build step.
import { rng, mixSeed } from "./prng.mjs";
import { zeroEnds, softLimit, toWav } from "./fx.mjs";
import { validateRecipe, variantParams, renderParams, KINDS } from "./sfx.mjs";
import { composeMusic, synthMusic } from "./music.mjs";
import { renderGameMusic } from "./game_music.mjs";

export { KINDS };
export const SAMPLE_RATE = 44100;
export const CHANNELS = 2;

function buildOne(kind, p, vSeed, duration) {
  const sr = SAMPLE_RATE;
  const n = Math.max(64, Math.round(duration * sr));
  const r = rng(vSeed);
  const ch = renderParams(kind, p, n, sr, r);
  zeroEnds(ch, sr, kind === "rain" || kind === "wind" ? 0.12 : 0.045);
  softLimit(ch, 0.85);
  zeroEnds(ch, sr, 0.03);
  return { wav: toWav(ch, sr), L: ch.L, R: ch.R, sampleRate: sr, channels: CHANNELS, duration: n / sr, frames: n };
}

function renderIndex(recipe, validated, index) {
  const vSeed = mixSeed(validated.seed, index);
  if (validated.gameMusic) {
    const gm = renderGameMusic({ seed: vSeed, ...validated.params });
    return { wav: gm.wav, L: gm.L, R: gm.R, sampleRate: gm.sampleRate, channels: 2, duration: gm.duration, frames: gm.frames, plan: gm.plan, beatMap: gm.beatMap };
  }
  if (validated.music) {
    const plan = composeMusic({ kind: "music", seed: vSeed, ...validated.params });
    const ch = synthMusic(plan, vSeed);
    return { wav: toWav(ch, 44100), L: ch.L, R: ch.R, sampleRate: 44100, channels: 2, duration: ch.L.length / 44100, frames: ch.L.length, plan };
  }
  // Variation 0 is the plain render: use the recipe settings exactly, no hidden jitter.
  const { p } = index === 0 ? { p: { ...validated.params } } : variantParams(validated.kind, validated.params, validated.seed, index);
  return buildOne(validated.kind, p, vSeed, p.length ?? validated.duration);
}

/**
 * Render a recipe to 44.1 kHz stereo 16-bit WAV.
 * Never throws on bad input: returns { ok: true, wav, variations?, ... } or { ok: false, error }.
 */
export function render(recipe) {
  try {
    const v = validateRecipe(recipe);
    if (!v.ok) return v;
    const count = recipe.variations ?? 1;
    if (count > 1) {
      const all = [];
      for (let i = 0; i < count; i += 1) all.push(renderIndex(recipe, v, i));
      return { ...all[0], ok: true, variations: all.map((x) => x.wav), results: all };
    }
    return { ...renderIndex(recipe, v, 0), ok: true };
  } catch (err) {
    return { ok: false, error: `Could not render recipe: ${err instanceof Error ? err.message : String(err)}.` };
  }
}

/** Render variation `index` (0-based) directly, so a game can cycle variations in a row. */
export function renderVariation(recipe, index = 0) {
  try {
    if (!Number.isInteger(index) || index < 0 || index > 63) return { ok: false, error: `"index" must be an integer from 0 to 63, got ${JSON.stringify(index)}.` };
    const v = validateRecipe(recipe);
    if (!v.ok) return v;
    return { ...renderIndex(recipe, v, index), ok: true };
  } catch (err) {
    return { ok: false, error: `Could not render variation: ${err instanceof Error ? err.message : String(err)}.` };
  }
}

/** Same seed + variation index always give the exact same variant seed. */
export function variationSeed(seed, index) { return mixSeed(seed, index); }

export { toWav } from "./fx.mjs";
