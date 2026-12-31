// The hero tools: a moving 3D hero (or its 2D sheet) from plain words, the ready ones, and changes to one.
import { understand, paintThing, THINGS, HUES } from "../site/hero-words.js";
import { CAST, heroOf, castLibrary } from "../site/cast.js";
import { swapPart, PLACES } from "../site/part-swap.js";
import { findProblems } from "./validate.mjs";

// One maker for each look; a new kind of hero (smooth, later) is one more line here.
// A maker gives { files: [[ending, bytes]], about, image }.
const boxHero = (look) => async (hero, options) => (await import("./hero_make.mjs")).makeBoxHero(look, hero, options);
const MAKERS = { blocks: boxHero("blocks"), voxels: boxHero("voxels"), clay: async (hero, options) => (await import("../clay/hero.mjs")).makeClayHero(hero, options) };
const LOOKS = Object.keys(MAKERS), GAMES = ["godot", "remi-adventure", "2d"], MOVES = ["usual", "all"];
const HEROES = CAST.map(([, words]) => words);

const options = {
  look: { type: "string", enum: LOOKS, description: "blocks (the default), small cubes, or clay: soft pressed clay with one skin on bones, for godot" },
  for: { type: "string", enum: GAMES, description: "godot (a GLB with its moves, the default), remi-adventure (Remi's 3D moves, looking to +x) or 2d (a sprite sheet of all moves)" },
  moves: { type: "string", enum: MOVES, description: "all adds seventeen more moves to a godot GLB: calm, stroll, jog, sprint, sneak, slash, slash_back, heavy, block, punch, kick, throw, hit, wave, cheer, dance, pick_up" },
  height: { type: "number", description: "How tall: metres for 3D (0.2 to 10; remi-adventure is 1.6 by itself), pixels for 2d (32 to 160, 96 by itself)" },
};
const spec = (name, description, properties, required = []) => ({ name, description, inputSchema: { type: "object", properties, required, additionalProperties: false } });

export const heroSpecs = [
  spec("make_hero", "Make a moving hero from plain words, ready for a game, with its picture, its moves and the words it did not know. Example: {\"words\":\"red ninja\"}",
    { words: { type: "string", description: "Plain English, such as \"blue knight, gold cape\"; list_heroes says what is known" }, ...options }, ["words"]),
  spec("list_heroes", "The ready heroes, the parts that can be swapped, and the colours. Example: {}", { place: { type: "string", enum: PLACES, description: "Only the parts for this place" } }),
  spec("change_hero", "Swap parts or colours of a hero make_hero made, or change its look, for or height, and make it again. Say which hero with recipe (from its answer), words, or into and as. Example: {\"words\":\"knight\",\"swap\":{\"headwear\":\"wizard\"},\"colours\":{\"cape\":\"gold\"}}",
    { recipe: { type: "object", description: "The recipe from a make_hero answer" }, words: { type: "string", description: "Or start from these words" }, swap: { type: "object", description: "Place to ready part, such as {\"headwear\":\"wizard\"} or {\"held\":\"none\"}" }, colours: { type: "object", description: "Thing or colour name to a colour word or #rrggbb, such as {\"cape\":\"gold\",\"main\":\"#336699\"}" }, ...options }),
];

const list = (words) => words.join(", ");

function checked({ look = "blocks", for: game = "godot", moves = "usual", height }) {
  if (!LOOKS.includes(look)) return `"look" is one of ${list(LOOKS)}.`;
  if (!GAMES.includes(game)) return `"for" is one of ${list(GAMES)}.`;
  if (!MOVES.includes(moves)) return `"moves" is one of ${list(MOVES)}.`;
  if (moves === "all" && game !== "godot") return `"moves":"all" is for godot; ${game} has its own list of moves.`;
  if (look === "clay" && game !== "godot") return `"look":"clay" is for godot; for ${game} take blocks or voxels.`;
  const [low, high] = game === "2d" ? [32, 160] : [0.2, 10];
  if (height !== undefined && !(typeof height === "number" && height >= low && height <= high)) return `"height" for ${game} is a number from ${low} to ${high}.`;
  return "";
}

// The hero for these words, and what of them was not understood. { problem } when they name no hero.
function fromWords(words) {
  if (typeof words !== "string" || !words.trim() || words.length > 400) return { problem: 'Give "words", a short line such as "red ninja".' };
  const read = understand(words);
  if (!read.hero) {
    const lost = read.unknown.length ? `Not known: ${list(read.unknown)}. ` : "";
    return { problem: `No hero in ${JSON.stringify(words.slice(0, 60))}. ${lost}Name one of ${list(HEROES)}.` };
  }
  return { recipe: read.hero, understood: [...new Set(read.understood)], unknown: read.unknown, leftOut: read.left, notOnThisHero: read.missing, ...(read.cut ? { onlyFirstWords: 60 } : {}) };
}

// Words that did not reach the hero, said first and plainly, so nobody takes them as made.
function noteOf({ unknown = [], leftOut = [], notOnThisHero = [] }) {
  const out = [...new Set([...unknown, ...leftOut, ...notOnThisHero])];
  return out.length ? { note: `Not on this hero: ${list(out)}. Do not say it has them. list_heroes shows what can be had, change_hero swaps it.` } : {};
}

// The hero with the asked parts swapped, then painted. Throws one plain sentence.
function changed(hero, swap = {}, colours = {}) {
  let next = structuredClone(hero);
  const library = castLibrary(), plain = (value) => value && typeof value === "object" && !Array.isArray(value);
  if (!plain(swap) || !plain(colours)) throw new Error('"swap" and "colours" are objects, like {"colours":{"cape":"gold"}}.');
  for (const [place, choice] of Object.entries(swap)) {
    if (!PLACES.includes(place)) throw new Error(`There is no place "${place}"; the places are ${list(PLACES)}.`);
    if (!library[place].some((c) => c.id === choice)) throw new Error(`There is no "${choice}" for ${place}; there are ${list(library[place].map((c) => c.id))}.`);
    next = swapPart(next, place, choice, { library });
  }
  for (const [what, colour] of Object.entries(colours)) {
    const hex = typeof colour !== "string" ? "" : Object.hasOwn(HUES, colour) ? HUES[colour] : /^#[0-9a-f]{6}$/i.test(colour) ? colour.toLowerCase() : "";
    if (!hex) throw new Error(`"${colour}" is not a colour; write #rrggbb or one of ${list(Object.keys(HUES))}.`);
    if (Object.hasOwn(THINGS, what)) {
      if (!paintThing(next, THINGS[what][0], THINGS[what][1].split(" "), hex)) throw new Error(`This hero has no ${what}.`);
    } else if (Object.hasOwn(next.palette, what)) {
      // A swapped part keeps its own colour of the same name, such as main_body: paint that too.
      for (const key of Object.keys(next.palette)) if (key === what || PLACES.some((p) => key === `${what}_${p}`)) next.palette[key] = hex;
    }
    else throw new Error(`There is no "${what}" to colour; there are ${list([...Object.keys(next.palette), ...Object.keys(THINGS)])}.`);
  }
  return next;
}

const isHero = (recipe) => recipe && typeof recipe === "object" && !findProblems(recipe).length
  && ["head", "leg_l", "leg_r"].every((n) => recipe.parts.some((p) => p.name === n)) && recipe.parts.some((p) => /^(torso|chest_)/.test(p.name));

// Which hero is to be changed, with the look and game it was made for.
function startOf({ recipe, words }, place) {
  // A hero given by recipe or words may replace one that is already there: it keeps that one's look,
  // game and height unless told otherwise, or a Remi hero would turn into a plain Godot one.
  if (recipe !== undefined) {
    if (!isHero(recipe)) throw new Error('This "recipe" is not a hero; pass the one from a make_hero answer.');
    return { ...settingsIn(place), recipe };
  }
  if (words !== undefined) {
    const read = fromWords(words);
    if (read.problem) throw new Error(read.problem);
    const { recipe: hero, ...heard } = read;
    return { ...settingsIn(place), recipe: hero, heard };
  }
  const made = keptIn(place);
  if (!made) throw new Error(place ? `There is no ${place.name}_hero.json there; make_hero writes it.` : 'Say which hero: "recipe", "words", or "into" and "as".');
  if (!isHero(made.recipe)) throw new Error(`${place.name}_hero.json holds no hero recipe.`);
  return made;
}

/** What NAME_hero.json holds there, or null. */
function keptIn(place) {
  const text = place?.read(`${place.name}_hero.json`);
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${place.name}_hero.json is not readable JSON; delete it or make the hero again.`);
  }
}

function settingsIn(place) {
  const { look, for: game, height, moves } = keptIn(place) || {};
  return { look, for: game, height, moves };
}

async function build(recipe, how, place, base, write) {
  const made = await MAKERS[how.look](recipe, { game: how.for, height: how.height, name: base, res: place?.res, more: how.moves === "all" });
  const paths = {};
  for (const [ending, bytes, key] of made.files) paths[key] = write(`${base}${ending}`, bytes).path;
  // Remi's own height is written down, so that changing the game keeps the hero's size.
  const height = how.height ?? (how.for === "remi-adventure" ? made.about.heightM : undefined);
  const settings = { look: how.look, for: how.for, ...(how.moves === "all" ? { moves: "all" } : {}), ...(height ? { height } : {}) };
  paths.heroPath = write(`${base}_hero.json`, new TextEncoder().encode(`${JSON.stringify({ ...settings, recipe })}\n`)).path;
  return { answer: { ...paths, ...made.about, ...settings, moves: made.about.moves }, image: made.image };
}

/** null when `name` is not one of these tools, else { text, image? } or { problem }. */
export async function runHeroTool(name, args, place, baseOf, write, n) {
  if (!heroSpecs.some((s) => s.name === name)) return null;
  if (name === "list_heroes") {
    if (args.place !== undefined && !PLACES.includes(args.place)) return { problem: `"place" is one of ${list(PLACES)}.` };
    const library = castLibrary(), places = args.place ? [args.place] : PLACES;
    const parts = Object.fromEntries(places.map((p) => [p, library[p].map((c) => c.id)]));
    const paints = Object.keys(heroOf(HEROES[0]).palette); // the colour names a hero's parts go by
    return { text: JSON.stringify({ heroes: HEROES, looks: LOOKS, for: GAMES, parts, colours: Object.keys(HUES), things: Object.keys(THINGS), paints }) };
  }
  try {
    let recipe, how, heard = {};
    if (name === "make_hero") {
      how = { look: args.look ?? "blocks", for: args.for ?? "godot", height: args.height, moves: args.moves };
      const read = fromWords(args.words);
      if (read.problem) return read;
      ({ recipe, ...heard } = read);
    } else {
      const start = startOf(args, place);
      if ([args.look, args.for, args.height, args.moves].every((v) => v === undefined) && !Object.keys({ ...args.swap, ...args.colours }).length) return { problem: 'Say what to change: swap, colours, look, for or height, or "moves":"all", like {"colours":{"cape":"gold"}}.' };
      how = { look: args.look ?? start.look ?? "blocks", for: args.for ?? start.for ?? "godot" };
      // More moves stay with the hero, unless it now goes to a game with its own list.
      how.moves = args.moves ?? (how.for === "godot" ? start.moves : undefined);
      // A kept height stays, unless the change is between metres and the pixels of 2d.
      how.height = args.height ?? ((how.for === "2d") === (start.for === "2d") ? start.height : undefined);
      heard = start.heard ?? {};
      recipe = changed(start.recipe, args.swap, args.colours);
    }
    const wrong = checked(how);
    if (wrong) return { problem: wrong };
    const { answer, image } = await build(recipe, how, place, baseOf(`${recipe.name.replace(/_/g, "-")}-${n}`), write);
    return { text: JSON.stringify({ ...noteOf(heard), ...answer, ...heard, recipe }), image };
  } catch (err) {
    return { problem: err.message };
  }
}
