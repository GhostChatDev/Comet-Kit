// The rules of a pixel recipe: one clear sentence for each mistake. Guide: GUIDE.md.

export const MAX_SIDE = 128, MAX_PARTS = 200, MAX_FRAMES = 16, MAX_VIEWS = 8, MAX_CLIPS = 8;
export const SHAPES = {
  rect: [["at", "size"], ["round"]], ellipse: [["at", "size"], []], line: [["points"], ["width"]],
  polygon: [["points"], []], pixels: [["at", "rows", "key"], []],
};
const COMMON = ["name", "shape", "colour", "cut", "mirror", "repeat", "noise", "seed", "in"];
const KEYS = ["kind", "name", "size", "palette", "parts", "outline", "shade", "tile", "views", "flip", "clips"];

const isObject = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);
const whole = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const pair = (v, min = -512, max = 512) => Array.isArray(v) && v.length === 2 && v.every((n) => whole(n, min, max));
const word = (v) => typeof v === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(v);

/** The part names of a key of "move" or "hide": "head, hat" moves both the same way. */
export const namesIn = (key) => String(key).split(",").map((n) => n.trim()).filter(Boolean);

/** What a clip's "move" or "hide" says for the part called `name`, or undefined. */
export function forPart(table, name) {
  for (const [key, value] of Object.entries(table ?? {})) if (namesIn(key).includes(name)) return value;
  return undefined;
}

/** "#rrggbb" of a palette name or a colour written out, else null. */
export function colourOf(colour, palette) {
  if (typeof colour !== "string") return null;
  const raw = Object.hasOwn(palette, colour) ? palette[colour] : colour;
  return typeof raw === "string" && /^#[0-9a-fA-F]{6}$/.test(raw) ? raw.toLowerCase() : null;
}

function partProblems(part, who, palette, views) {
  const spec = Object.hasOwn(SHAPES, part.shape) ? SHAPES[part.shape] : null;
  if (!spec) return [`${who}: "shape" must be one of ${Object.keys(SHAPES).join(", ")}`];
  const [needed, optional] = spec;
  const out = [];
  const allowed = [...COMMON, ...needed, ...optional];
  for (const k of Object.keys(part)) if (!allowed.includes(k)) out.push(`${who}: a ${part.shape} has no "${k}": use ${allowed.join(", ")}`);
  for (const k of needed) if (part[k] === undefined) out.push(`${who}: a ${part.shape} needs "${k}"`);
  if (out.length) return out;
  if (needed.includes("at") && !pair(part.at)) out.push(`${who}: "at" is two whole numbers [x, y]`);
  if (needed.includes("size") && !pair(part.size, 1, MAX_SIDE)) out.push(`${who}: "size" is two whole numbers from 1 to ${MAX_SIDE}`);
  if (part.round !== undefined && !whole(part.round, 0, MAX_SIDE)) out.push(`${who}: "round" is a whole number of pixels`);
  if (part.width !== undefined && !whole(part.width, 1, 16)) out.push(`${who}: "width" is from 1 to 16`);
  if (needed.includes("points")) {
    const least = part.shape === "line" ? 2 : 3;
    if (!Array.isArray(part.points) || part.points.length < least || part.points.length > 100 || !part.points.every((p) => pair(p))) {
      out.push(`${who}: "points" is a list of ${least} or more [x, y] of whole numbers`);
    }
  }
  if (part.shape === "pixels") {
    if (!Array.isArray(part.rows) || !part.rows.length || part.rows.length > MAX_SIDE || !part.rows.every((r) => typeof r === "string" && r.length <= MAX_SIDE)) {
      out.push(`${who}: "rows" is a list of lines of text, such as [".x.", "xxx"]`);
    } else if (!isObject(part.key)) out.push(`${who}: "key" looks like {"x": "red"}`);
    else {
      const letters = new Set(part.rows.join("").replace(/[. ]/g, ""));
      for (const letter of letters) if (colourOf(part.key[letter], palette) === null) out.push(`${who}: the letter "${letter}" has no known colour in "key"`);
    }
  } else if (part.cut !== true && colourOf(part.colour, palette) === null) {
    out.push(`${who}: colour ${JSON.stringify(part.colour)} is unknown: use a palette name or "#rrggbb"`);
  }
  if (part.cut !== undefined && typeof part.cut !== "boolean") out.push(`${who}: "cut" is true or false`);
  if (part.mirror !== undefined && part.mirror !== "x") out.push(`${who}: "mirror" is "x"`);
  if (part.repeat !== undefined && !(isObject(part.repeat) && whole(part.repeat.count, 1, 64) && pair(part.repeat.step))) {
    out.push(`${who}: "repeat" looks like {"count": 3, "step": [4, 0]}`);
  }
  if (part.noise !== undefined && !(typeof part.noise === "number" && part.noise >= 0 && part.noise <= 0.3)) out.push(`${who}: "noise" is from 0 to 0.3`);
  if (part.seed !== undefined && !whole(part.seed, 0, 1000)) out.push(`${who}: "seed" is a whole number from 0 to 1000`);
  if (part.in !== undefined && !(Array.isArray(part.in) && part.in.length && part.in.every((v) => views.includes(v)))) {
    out.push(`${who}: "in" lists views (${views.join(", ") || 'none: add "views"'})`);
  }
  return out;
}

/** Every mistake of a pixel recipe. [] means it can be drawn. */
export function findPixelProblems(recipe) {
  if (!isObject(recipe) || recipe.kind !== "pixel") return ['a pixel recipe is an object with "kind": "pixel"'];
  const out = [];
  for (const k of Object.keys(recipe)) if (!KEYS.includes(k)) out.push(`the recipe has the unknown word "${k}": use ${KEYS.join(", ")}`);
  if (!word(recipe.name)) out.push('the recipe needs a "name" of up to 40 letters, numbers, _ or -');
  if (!pair(recipe.size, 1, MAX_SIDE)) out.push(`the recipe needs a "size" [width, height] from 1 to ${MAX_SIDE}`);
  const palette = recipe.palette ?? {};
  if (!isObject(palette) || Object.keys(palette).length > 32) return [...out, '"palette" is an object of at most 32 colours'];
  for (const [k, v] of Object.entries(palette)) if (colourOf(v, {}) === null) out.push(`palette colour "${k}" must be written like "#b5402f"`);
  if (recipe.outline !== undefined && recipe.outline !== "dark" && colourOf(recipe.outline, palette) === null) out.push('"outline" is "dark" or a colour');
  for (const k of ["shade", "tile"]) if (recipe[k] !== undefined && typeof recipe[k] !== "boolean") out.push(`"${k}" is true or false`);
  if (recipe.tile && recipe.outline !== undefined) out.push("a tile has no outline: leave it out");
  const views = recipe.views ?? [];
  if (!Array.isArray(views) || views.length > MAX_VIEWS || !views.every(word) || new Set(views).size !== views.length) {
    return [...out, `"views" is a list of at most ${MAX_VIEWS} different names`];
  }
  const flip = recipe.flip ?? {};
  if (!isObject(flip) || Object.entries(flip).some(([to, from]) => !word(to) || views.includes(to) || !views.includes(from))) {
    out.push('"flip" makes a new view from one of "views", like {"left": "right"}');
  }
  const parts = recipe.parts;
  if (!Array.isArray(parts) || !parts.length || parts.length > MAX_PARTS) return [...out, `the recipe needs "parts", a list of 1 to ${MAX_PARTS}`];
  parts.forEach((part, i) => {
    if (!isObject(part) || typeof part.name !== "string" || !part.name.trim()) out.push(`part ${i + 1} must be an object with a "name"`);
    else out.push(...partProblems(part, `part "${part.name}"`, palette, views));
  });
  const clips = recipe.clips ?? {};
  if (!isObject(clips) || Object.keys(clips).length > MAX_CLIPS) return [...out, `"clips" is an object of at most ${MAX_CLIPS} animations`];
  const names = new Set(parts.filter(isObject).map((p) => p.name));
  for (const [name, clip] of Object.entries(clips)) {
    const who = `clip "${name}"`;
    if (!word(name) || !isObject(clip) || !whole(clip.frames, 1, MAX_FRAMES)) { out.push(`${who} needs "frames" from 1 to ${MAX_FRAMES}`); continue; }
    if (Object.keys(clip).some((k) => !["frames", "fps", "move", "hide"].includes(k))) out.push(`${who} may hold frames, fps, move and hide`);
    if (clip.fps !== undefined && !(typeof clip.fps === "number" && clip.fps > 0 && clip.fps <= 60)) out.push(`${who}: "fps" is above 0 and up to 60`);
    for (const [part, steps] of Object.entries(clip.move ?? {})) {
      const lost = namesIn(part).filter((n) => !names.has(n));
      if (lost.length) out.push(`${who} moves "${lost[0]}", but there is no part of that name`);
      else if (!Array.isArray(steps) || steps.length !== clip.frames || !steps.every((p) => pair(p))) out.push(`${who}: "${part}" needs ${clip.frames} [x, y] moves, one a frame`);
    }
    for (const [part, frames] of Object.entries(clip.hide ?? {})) {
      const lost = namesIn(part).filter((n) => !names.has(n));
      if (lost.length) out.push(`${who} hides "${lost[0]}", but there is no part of that name`);
      else if (!Array.isArray(frames) || !frames.every((f) => whole(f, 0, clip.frames - 1))) out.push(`${who}: "hide" lists frame numbers from 0 to ${clip.frames - 1}`);
    }
  }
  return out;
}
