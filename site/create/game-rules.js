// A small game as a recipe: a list of things, each made by its own tool, in one style and one set of colours. Here it is read and its slips are named.
import { shortName } from "../plain-name.js";
export const STYLES = {
  low: { says: "low poly: flat planes, no outline", tools: { person: null, house: "low", thing: null } },
  toy: { says: "toy: round and stout, like wooden toys", tools: { hero: ["blocks", "clay"], moves: ["blocks", "clay"], house: "toy", thing: null } },
};
// What each role is, and which tools can make it. A person is made by another tool in each style.
export const ROLES = {
  player: "the one who is steered: walks with the arrow keys or a finger", person: "somebody who stands about and turns to the player", animal: "goes a few hops now and then",
  thing: "stands where it is: a house, a tree, a cart", sky: "the sky and the hills far away", music: "a song that goes on for ever", sound: "a short sound when the player does something",
};
export const SOLID = ["player", "person", "animal", "thing"], WHEN = ["strike", "jump", "start"];
const MAKES = { sky: ["background"], music: ["song"], sound: ["sound"] }, ONE = ["player", "sky", "music"];
const HEX = /^#[0-9a-f]{6}$/i, map = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v), spot = (v) => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite);
export const MOST_THINGS = 14, WORLD = 18; // metres from the middle to the fence of the world
const FIELDS = ["kind", "name", "style", "colours", "ground", "things", "missing"], OWN = ["name", "role", "tool", "say", "recipe", "plan", "tall", "at", "turn", "when"];

export const toolsFor = (role, style) => MAKES[role] ?? (role === "player" || role === "person" ? Object.keys(STYLES[style].tools).filter((t) => !["house", "thing"].includes(t)) : ["thing", ...(role === "thing" ? ["house"] : [])]);

/** One thing of the list, without its recipe: what is wrong with it, or "". */
export function wrongThing(one, style) {
  if (!map(one) || typeof one.name !== "string" || !/^[a-z][a-z0-9 _-]{0,30}$/i.test(one.name)) return 'every thing needs a "name" of letters, numbers and spaces';
  const who = `"${one.name}"`;
  if (!Object.hasOwn(ROLES, String(one.role))) return `${who}: "role" is one of ${Object.keys(ROLES).join(", ")}`;
  if (!toolsFor(one.role, style).includes(one.tool)) return `${who}: a ${one.role} in the style "${style}" is made by ${toolsFor(one.role, style).join(" or ")}, not by "${String(one.tool).slice(0, 20)}"`;
  if (one.tall !== undefined && !(one.tall >= 0.1 && one.tall <= 20)) return `${who}: "tall" is its height in metres, from 0.1 to 20`;
  if (one.tool === "thing" && one.tall === undefined) return `${who}: a thing of this tool needs "tall", its height in metres`;
  if (one.at !== undefined && !(spot(one.at) && Math.hypot(...one.at) <= WORLD)) return `${who}: "at" is [to the right, to the front] in metres, at most ${WORLD} from the middle`;
  if (one.turn !== undefined && !Number.isFinite(one.turn)) return `${who}: "turn" is a number of degrees`;
  if (one.when !== undefined && !WHEN.includes(one.when)) return `${who}: "when" is one of ${WHEN.join(", ")}`;
  return "";
}

/** { problem } or { game, warnings }. `bare`: a list that has no recipes yet. */
export function readGame(given, { bare = false } = {}) {
  if (!map(given) || given.kind !== "game") return { problem: 'a game begins with "kind": "game"' };
  const { name = "small game", style = "low", colours = [], ground = "#7ea65a", things, missing = [] } = given;
  if (!Object.hasOwn(STYLES, String(style))) return { problem: `"style" is one of ${Object.keys(STYLES).join(", ")}` };
  if (!Array.isArray(colours) || colours.length > 10 || colours.some((c) => !HEX.test(c))) return { problem: '"colours" is a list of at most 10 colours like "#3f6fa8"' };
  if (!HEX.test(ground)) return { problem: '"ground" is a colour like "#7ea65a"' };
  if (!Array.isArray(things) || !things.length || things.length > MOST_THINGS) return { problem: `"things" is a list of 1 to ${MOST_THINGS} things` };
  const names = new Set(), warnings = Object.keys(given).filter((k) => !FIELDS.includes(k)).map((k) => `"${k}" is no field of a game`);
  for (const one of things) {
    const wrong = wrongThing(one, style); if (wrong) return { problem: wrong };
    const key = one.name.toLowerCase(); if (names.has(key)) return { problem: `two things are called "${one.name}"` }; names.add(key);
    if (!bare && !map(one.recipe)) return { problem: `"${one.name}" has no recipe` };
    if (one.recipe?.kind === "place") return { problem: `"${one.name}" is a whole place; a game has single things` };
    warnings.push(...Object.keys(one).filter((k) => !OWN.includes(k)).map((k) => `"${one.name}": "${k}" is no field`));
  }
  for (const role of ONE) if (things.filter((t) => t.role === role).length > 1) return { problem: `there is only one ${role} in a game` };
  if (!bare && !things.some((t) => SOLID.includes(t.role))) return { problem: "a game needs at least one thing to see" };
  return { game: { kind: "game", name: shortName(name), style, colours: colours.map((c) => c.toLowerCase()), ground, things, missing: (Array.isArray(missing) ? missing : []).filter(map).slice(0, MOST_THINGS) }, warnings };
}

/** Is the thing in the style of the game? */
export function inStyle({ tool, recipe, role }, style) {
  if (!SOLID.includes(role)) return true;
  const own = STYLES[style].tools; if (!Object.hasOwn(own, tool)) return false;
  return own[tool] === null || [own[tool]].flat().includes(recipe?.look ?? { house: "toy" }[tool] ?? "blocks");
}

const lab = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)), [l, m, s] = [0.4122 * r + 0.5363 * g + 0.0515 * b, 0.2119 * r + 0.6807 * g + 0.1074 * b, 0.0883 * r + 0.2817 * g + 0.63 * b].map(Math.cbrt); return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s]; };
const near = (a, b) => { const [p, q] = [lab(a), lab(b)]; return Math.hypot((p[0] - q[0]) * 0.5, (p[1] - q[1]) * 1.6, (p[2] - q[2]) * 1.6) < 0.09; }; // light and shade of one colour count as that colour
const grey = (c) => { const [, a, b] = lab(c); return Math.hypot(a, b) < 0.03; };
/** Every colour a recipe names, without skin, hair and eyes, which a game does not choose. */
export function coloursIn(recipe) {
  const out = new Set(), walk = (v, key) => { if (["skin", "hair", "eyes", "beard"].includes(key)) return; if (typeof v === "string") { if (HEX.test(v)) out.add(v.toLowerCase()); } else if (v && typeof v === "object") for (const [k, w] of Object.entries(v)) walk(w, k); };
  walk(recipe, ""); return [...out];
}
/** Does it go with the colours of the game? At least half of its colours do; black, white and grey always do. */
export function inColours(own, set) { if (!set.length || !own.length) return true; const good = own.filter((c) => grey(c) || set.some((s) => near(c, s))).length; return good * 2 >= own.length; }
