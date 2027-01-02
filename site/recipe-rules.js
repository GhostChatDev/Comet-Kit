// JS mirror of recipe_rules.py for 3D recipes: same rules, one clear sentence per problem.
import { buildProblems } from "./recipe-frames.js";
export const MAX_SIDE = 64, MAX_PARTS = 200, MAX_COPIES = 64, MAX_COLOURS = 64, MAX_STATES = 8, MAX_STEPS = 16, MAX_NOISE = 0.3;
export const SHAPES = ["box", "cylinder", "cone", "sphere", "gable", "lattice"];
export const RECIPE_KEYS = ["name", "size", "palette", "parts", "states", "fps"];
export const PART_KEYS = ["name", "shape", "at", "size", "colour", "along", "top", "round", "noise", "seed", "cut", "mirror", "repeat", "turn", "in", "glow", "shadow"];
const REPEAT_KEYS = ["count", "step", "turn", "axis", "pivot"], TURN_KEYS = ["axis", "pivot", "from", "to", "steps", "loop"];
const WORDS = new Set(["red", "orange", "yellow", "green", "blue", "purple", "pink", "brown", "white", "grey", "gray", "black"]);
const or = (v, usual) => (v === undefined ? usual : v); // null is a wrong value, as in recipe_rules.py
const isObj = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);
const num = (v) => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= 1000;
const whole = (v) => Number.isInteger(v) && Math.abs(v) <= 1000;
const three = (v, test) => Array.isArray(v) && v.length === 3 && v.every(test);
const oneOf = (v, list) => list.includes(v);

function colourOk(colour, palette) {
  if (typeof colour !== "string") return false;
  const raw = palette[colour] ?? colour;
  if (typeof raw === "string" && /^#[0-9a-fA-F]{6}$/.test(raw)) return true;
  return !(colour in palette) && WORDS.has(colour);
}
const unknown = (obj, allowed, where) => Object.keys(obj).filter((k) => !allowed.includes(k)).map((k) => `${where} has the unknown word "${k}": remove it`);

function turnProblems(turn, who) {
  if (!isObj(turn)) return [`${who}: "turn" must look like {"axis": "y", "pivot": [8, 1, 20], "to": 90, "steps": 6}`];
  const out = unknown(turn, TURN_KEYS, `${who}: "turn"`);
  if (!oneOf(turn.axis, ["x", "y", "z"])) out.push(`${who}: "turn" needs an "axis": "x", "y" or "z"`);
  if (!three(turn.pivot, num)) out.push(`${who}: "turn" needs a "pivot" of three numbers [x, y, z]`);
  for (const key of ["from", "to"]) if (!num(or(turn[key], 0)) || Math.abs(or(turn[key], 0)) > 360) out.push(`${who}: "${key}" is an angle from -360 to 360`);
  if (!whole(or(turn.steps, 1)) || (or(turn.steps, 1)) < 1 || (or(turn.steps, 1)) > MAX_STEPS) out.push(`${who}: "steps" is a whole number from 1 to ${MAX_STEPS}`);
  if (typeof (or(turn.loop, true)) !== "boolean") out.push(`${who}: "loop" is true or false`);
  return out;
}

function repeatProblems(repeat, who) {
  if (!isObj(repeat)) return [`${who}: "repeat" must look like {"count": 4, "step": [0, 3, 0]}`];
  const out = unknown(repeat, REPEAT_KEYS, `${who}: "repeat"`);
  if (!whole(repeat.count) || repeat.count < 1 || repeat.count > MAX_COPIES) out.push(`${who}: "repeat" needs a "count" from 1 to ${MAX_COPIES}`);
  if (!("step" in repeat) && !("turn" in repeat)) out.push(`${who}: "repeat" needs a "step" [x, y, z], or a "turn" in degrees with "axis" and "pivot"`);
  if ("step" in repeat && !three(repeat.step, whole)) out.push(`${who}: the "step" of "repeat" is three whole numbers [x, y, z]`);
  if ("turn" in repeat) {
    if (!num(repeat.turn)) out.push(`${who}: the "turn" of "repeat" is an angle in degrees`);
    if (!oneOf(repeat.axis, ["x", "y", "z"]) || !three(repeat.pivot, num)) out.push(`${who}: a "repeat" that turns needs an "axis" and a "pivot" [x, y, z]`);
  }
  return out;
}

function partProblems(part, who, palette, states) {
  const out = unknown(part, PART_KEYS, who);
  if (!oneOf(part.shape, SHAPES)) out.push(`${who}: "shape" must be one of ${SHAPES.join(", ")}`);
  if (!three(part.at, whole)) out.push(`${who}: "at" must be three whole numbers [x, y, z], the low corner`);
  if (!three(part.size, whole) || !part.size.every((v) => v >= 1 && v <= MAX_SIDE)) out.push(`${who}: "size" must be three whole numbers [width, length, height] from 1 to ${MAX_SIDE}`);
  for (const key of ["cut", "glow", "shadow"]) if (typeof (or(part[key], false)) !== "boolean") out.push(`${who}: "${key}" is true or false`);
  if (part.cut !== true && !colourOk(part.colour, palette)) {
    const known = Object.keys(palette).slice(0, 12).join(", ") || "none yet";
    out.push(`${who}: colour ${JSON.stringify(part.colour ?? null)} is unknown: use a palette name (${known}) or "#rrggbb"`);
  }
  if (!oneOf(or(part.along, "z"), ["x", "y", "z"]) || (part.shape === "gable" && part.along === "z")) out.push(`${who}: "along" is "x", "y" or "z" (for a gable the ridge runs along "x" or "y")`);
  if (!num(or(part.top, 0)) || part.top < 0 || part.top > 1) out.push(`${who}: "top" is a number from 0 (a point) to 1 (as wide as the foot)`);
  if (!num(or(part.round, 0)) || part.round < 0 || part.round > MAX_SIDE / 2) out.push(`${who}: "round" is a number from 0 to ${MAX_SIDE / 2} (rounded box edge radius)`);
  if (!num(or(part.noise, 0)) || part.noise < 0 || part.noise > MAX_NOISE) out.push(`${who}: "noise" is a number from 0 to ${MAX_NOISE}`);
  if (!whole(or(part.seed, 0)) || part.seed < 0) out.push(`${who}: "seed" is a whole number from 0 to 1000`);
  if (!oneOf(or(part.mirror, "x"), ["x", "y", "xy"])) out.push(`${who}: "mirror" is "x", "y" or "xy"`);
  if ("repeat" in part) out.push(...repeatProblems(part.repeat, who));
  if ("turn" in part) out.push(...turnProblems(part.turn, who));
  if ("in" in part && (!Array.isArray(part.in) || !part.in.length || part.in.some((s) => !states.includes(s)))) {
    out.push(`${who}: "in" lists the states that show it (states: ${states.join(", ") || 'none: add "states" to the recipe'})`);
  }
  return out;
}

export function findProblems3d(recipe) {
  if (!isObj(recipe)) return ["a recipe must be an object with name, size, palette and parts"];
  const out = unknown(recipe, RECIPE_KEYS, "the recipe");
  if (typeof recipe.name !== "string" || !/^[A-Za-z0-9_-]{1,40}$/.test(recipe.name)) out.push('the recipe needs a "name" of up to 40 letters, numbers, _ or -');
  if (!three(recipe.size, whole) || !recipe.size.every((v) => v >= 1 && v <= MAX_SIDE)) out.push(`the recipe needs a "size" [width, length, height], whole numbers from 1 to ${MAX_SIDE}`);
  let palette = or(recipe.palette, {});
  if (!isObj(palette) || Object.keys(palette).length > MAX_COLOURS) {
    out.push(`"palette" must be an object of at most ${MAX_COLOURS} colours, like {"red": "#b5402f"}`); palette = {};
  }
  for (const [key, raw] of Object.entries(palette)) if (typeof raw !== "string" || !/^#[0-9a-fA-F]{6}$/.test(raw)) out.push(`palette colour "${key}" must be written like "#b5402f"`);
  let states = or(recipe.states, []);
  if (!Array.isArray(states) || states.length > MAX_STATES || !states.every((s) => typeof s === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(s)) || new Set(states).size !== states.length) {
    out.push(`"states" must be a list of at most ${MAX_STATES} different names`); states = [];
  }
  if (!num(or(recipe.fps, 8)) || recipe.fps <= 0 || recipe.fps > 60) out.push('"fps" is a number above 0 and up to 60');
  const parts = recipe.parts;
  if (!Array.isArray(parts) || parts.length < 1 || parts.length > MAX_PARTS) return [...out, `the recipe needs "parts", a list of 1 to ${MAX_PARTS}`];
  parts.forEach((part, i) => {
    if (!isObj(part) || typeof part.name !== "string" || !part.name.trim()) { out.push(`part ${i + 1} must be an object with a "name"`); return; }
    out.push(...partProblems(part, `part "${part.name}"`, palette, states));
  });
  return out;
}

/** Every problem of a recipe: the rules first, then what only shows when it is built, as recipe.py does. */
export function findProblems(recipe) {
  const rules = findProblems3d(recipe);
  return rules.length ? rules : buildProblems(recipe);
}
