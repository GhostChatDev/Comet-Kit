// Recipe rules, validation, variation jitter and SFX dispatch.
import { rng, mixSeed } from "./prng.mjs";
import { sword, gun, coin, footstep, explosion, button } from "./sfx_impact.mjs";
import { jump, magic, door, rain, wind, thunder } from "./sfx_air.mjs";
import { EXTRA_SPECS, laser, heal, chest, error, win, click, powerup, splash, shield } from "./sfx_extra.mjs";
import { gameMusicPreset, GAME_STYLES, INTENSITIES } from "./game_music.mjs";

const num = (min, max, def) => ({ type: "num", min, max, def });
const en = (values, def) => ({ type: "enum", values, def });

export const SPECS = {
  sword: { len: [0.05, 15], p: { weight: en(["light", "medium", "heavy"], "medium"), material: en(["rusty", "steel", "magic"], "steel"), swing: num(0.2, 1, 0.7), ring: num(0, 1, 0.4) } },
  gun: { len: [0.05, 15], p: { power: num(0.2, 1, 0.7), punch: num(0.1, 1, 0.7), decay: num(0.05, 2, 0.45), echo: num(0, 1, 0.25) } },
  coin: { len: [0.05, 15], p: { pitch: num(0.5, 2, 1), sparkle: num(0, 1, 0.6), ring: num(0.1, 2, 0.8) } },
  footstep: { len: [0.05, 15], p: { surface: en(["grass", "stone", "wood", "metal"], "stone"), weight: num(0.2, 1, 0.6), grit: num(0, 1, 0.4) } },
  jump: { len: [0.05, 15], p: { pitch: num(150, 800, 320), slide: num(1.2, 4, 2.2), spring: num(0, 1, 0.3) } },
  explosion: { len: [0.5, 5], p: { size: num(0.2, 1, 0.7), length: num(0.5, 5, 1.8), rumble: num(0, 1, 0.7) } },
  magic: { len: [0.05, 15], p: { sparkle: num(0, 1, 0.7), whoosh: num(0, 1, 0.5), tone: num(200, 1200, 520) } },
  button: { len: [0.02, 0.2], p: { click: num(0.1, 1, 0.5), pitch: num(300, 2000, 880), length: num(0.02, 0.2, 0.08) } },
  door: { len: [0.05, 15], p: { creak: num(0, 1, 0.5), weight: en(["heavy", "light"], "heavy"), close: num(0, 1, 0.7) } },
  rain: { len: [1, 15], p: { intensity: num(0, 1, 0.5), drop: num(0, 1, 0.4), length: num(1, 15, 3) } },
  wind: { len: [1, 15], p: { strength: num(0, 1, 0.5), whistle: num(0, 1, 0.3), length: num(1, 15, 3) } },
  thunder: { len: [1, 8], p: { crack: num(0, 1, 0.7), rumble: num(0, 1, 0.7), length: num(1, 8, 4) } },
  ...EXTRA_SPECS,
};

export const GENERATORS = { sword, gun, coin, footstep, explosion, button, jump, magic, door, rain, wind, thunder, laser, heal, chest, error, win, click, powerup, splash, shield };

export const KINDS = Object.keys(SPECS);
const COMMON = new Set(["kind", "seed", "variations", "sampleRate", "channels", "length"]);
const cap = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Validate and resolve a recipe. Returns { ok, params, settings, duration, variations } or { ok:false, error }. */
export function validateRecipe(recipe) {
  if (!recipe || typeof recipe !== "object" || Array.isArray(recipe)) {
    return { ok: false, error: "Recipe must be a JSON object like {\"kind\":\"sword\"}." };
  }
  if (recipe.kind === "music") {
    for (const key of Object.keys(recipe)) {
      if (!COMMON.has(key) && !["tempo", "bpm", "mood", "style", "loop", "chords", "intensity"].includes(key)) return { ok: false, error: `Unknown field "${key}" for kind "music".` };
    }
    const style = recipe.style ?? "synthwave";
    // Game songs: calm and boss always; jazz only with "intensity". Plain jazz stays the old song.
    const gameStyle = GAME_STYLES.includes(style) && (style !== "jazz" || recipe.intensity !== undefined);
    if (!gameStyle && recipe.intensity !== undefined) return { ok: false, error: `"intensity" is only for jazz, calm or boss music.` };
    const intensity = gameStyle ? recipe.intensity ?? "fight" : undefined;
    if (gameStyle && !INTENSITIES.includes(intensity)) return { ok: false, error: `"intensity" must be quiet, fight or last_phase, got ${JSON.stringify(intensity)}.` };
    if (gameStyle && recipe.chords !== undefined) return { ok: false, error: `"chords" is not used by jazz, calm or boss game music.` };
    const tempo = recipe.tempo ?? recipe.bpm ?? (gameStyle ? gameMusicPreset(style, intensity).tempo : 104);
    const fastest = gameStyle ? 180 : style === "chiptune" ? 170 : 118;
    const slowest = gameStyle ? 60 : 80;
    if (typeof tempo !== "number" || !Number.isFinite(tempo) || tempo < slowest || tempo > fastest) return { ok: false, error: `"tempo" for music must be ${slowest} to ${fastest} BPM, got ${JSON.stringify(tempo)}.` };
    const mood = recipe.mood ?? "dark";
    const allowedMoods = ["dark", "neon", "melancholy", "driving", "lofi", "chill", "heroic", "tense"];
    if (!allowedMoods.includes(mood)) return { ok: false, error: `"mood" must be one of ${allowedMoods.join(", ")}, got ${JSON.stringify(mood)}.` };
    const allowedStyles = ["synthwave", "outrun", "dreamwave", "chiptune", "jazz", "retro", "calm", "boss"];
    if (!allowedStyles.includes(style)) return { ok: false, error: `"style" must be one of ${allowedStyles.join(", ")}, got ${JSON.stringify(style)}.` };
    const chords = recipe.chords ?? 4;
    if (chords !== 4 && chords !== 6) return { ok: false, error: `"chords" must be 4 or 6, got ${JSON.stringify(chords)}.` };
    const loop = recipe.loop ?? false;
    if (typeof loop !== "boolean") return { ok: false, error: `"loop" must be true or false, got ${JSON.stringify(loop)}.` };
    const seed = recipe.seed ?? 0;
    if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295) return { ok: false, error: `"seed" must be an integer from 0 to 4294967295, got ${JSON.stringify(seed)}.` };
    const variations = recipe.variations ?? 1;
    if (!Number.isInteger(variations) || variations < 1 || variations > 64) return { ok: false, error: `"variations" must be an integer from 1 to 64, got ${JSON.stringify(variations)}.` };
    const length = recipe.length ?? (loop ? 16 * 4 * 60 / tempo : 48);
    if (typeof length !== "number" || !Number.isFinite(length) || length < 4 || length > 120) return { ok: false, error: `"length" for music must be 4 to 120 seconds, got ${JSON.stringify(length)}.` };
    return { ok: true, kind: "music", music: true, gameMusic: gameStyle, seed, variations, params: { tempo, mood, style, loop, length, ...(chords === 6 ? { chords: 6 } : {}), ...(gameStyle ? { intensity } : {}) }, duration: length };
  }
  if (typeof recipe.kind !== "string" || !Object.hasOwn(SPECS, recipe.kind)) {
    return { ok: false, error: `"kind" must be one of ${KINDS.join(", ")}, got ${JSON.stringify(recipe.kind ?? null)}.` };
  }
  const kind = recipe.kind, spec = SPECS[kind];
  for (const key of Object.keys(recipe)) {
    if (!COMMON.has(key) && !Object.hasOwn(spec.p, key)) return { ok: false, error: `Unknown field "${key}" for kind "${kind}".` };
  }
  const seed = recipe.seed ?? 0;
  if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295) return { ok: false, error: `"seed" must be an integer from 0 to 4294967295, got ${JSON.stringify(seed)}.` };
  const variations = recipe.variations ?? 1;
  if (!Number.isInteger(variations) || variations < 1 || variations > 64) return { ok: false, error: `"variations" must be an integer from 1 to 64, got ${JSON.stringify(variations)}.` };
  if (recipe.sampleRate !== undefined && recipe.sampleRate !== 44100) return { ok: false, error: `"sampleRate" is fixed at 44100 Hz, got ${JSON.stringify(recipe.sampleRate)}.` };
  if (recipe.channels !== undefined && recipe.channels !== 2) return { ok: false, error: `"channels" is fixed at 2 (stereo), got ${JSON.stringify(recipe.channels)}.` };

  const settings = {};
  for (const [name, rule] of Object.entries(spec.p)) {
    const v = recipe[name] ?? rule.def;
    if (rule.type === "enum") {
      if (!rule.values.includes(v)) return { ok: false, error: `"${name}" for ${kind} must be one of ${rule.values.join(", ")}, got ${JSON.stringify(v)}.` };
      settings[name] = v;
    } else {
      if (typeof v !== "number" || !Number.isFinite(v) || v < rule.min || v > rule.max) {
        return { ok: false, error: `"${name}" for ${kind} must be a number from ${rule.min} to ${rule.max}, got ${JSON.stringify(v)}.` };
      }
      settings[name] = v;
    }
  }
  if (recipe.length !== undefined) {
    if (typeof recipe.length !== "number" || !Number.isFinite(recipe.length) || recipe.length < spec.len[0] || recipe.length > spec.len[1]) {
      return { ok: false, error: `"length" for ${kind} must be from ${spec.len[0]} to ${spec.len[1]} seconds, got ${JSON.stringify(recipe.length)}.` };
    }
    settings.length = recipe.length;
  }
  const duration = settings.length ?? spec.p.length?.def ?? 1.2;
  return { ok: true, kind, seed, variations, params: settings, duration };
}

/** Slightly vary numeric parameters and random stream for variation index i. */
export function variantParams(kind, params, seed, index) {
  const r = rng(mixSeed(seed, index));
  const spec = SPECS[kind].p, out = { ...params };
  for (const [name, rule] of Object.entries(spec)) {
    if (rule.type !== "num" || name === "length") continue;
    const span = rule.max - rule.min;
    const delta = r.range(-1, 1) * span * 0.08;
    out[name] = cap(out[name] + delta, rule.min, rule.max);
  }
  return { p: out, vSeed: mixSeed(seed, index + 1) };
}

export function renderParams(kind, params, n, sr, r) {
  return GENERATORS[kind](params, n, sr, r);
}
