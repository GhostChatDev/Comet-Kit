// From a wish to a recipe. A wish is a few words and numbers: the kind, colours, proportions and
// things. Every wish makes a recipe that passes checkRecipe; what is not sound in it is left out.
import { checkRecipe } from "./rules.js";
import { makeBuilder } from "./kit/builder.js";
import { seeded } from "./kit/palette.js";
import { ANIMALS, PEOPLE, CREATURES, KINDS, CHANGES, refusals } from "./kit/kinds.js";
import { creature } from "./kit/creature.js";
import { coloursOf, pruned } from "./kit/colours.js";
import { animal } from "./kit/animal.js";
import { vary } from "./kit/vary.js";
import { person } from "./kit/folk.js";
import { HAT_KINDS } from "./kit/hats.js";
import { HAIR_STYLES } from "./kit/hair.js";

export { KINDS, CHANGES };

const FLAGS = ["horns", "spikes", "stripes", "spots", "crown", "scarf", "cape", "glasses", "sword", "shield", "staff", "wand", "bow", "backpack", "bigEyes", "oneEye", "beard"];
const ONE_OF = { age: ["baby", "young", "old"], mood: ["cute", "scary", "angry", "happy", "sleepy"], wings: ["skin", "feather", "bee", false], tail: ["long", "short", false], hat: HAT_KINDS, hair: HAIR_STYLES, legCount: [2, 4] };
const NUMBERS = { head: [0.85, 1.2], chub: [0.75, 1.3], legs: [0.75, 1.35], size: [0.3, 3] };

/** Only what is known and in range is read from a wish; the rest is as if not said. */
export function cleanWish(wish) {
  const from = wish && typeof wish === "object" ? wish : {};
  const out = { kind: KINDS.includes(from.kind) ? from.kind : "dragon", colours: {} };
  for (const [key, value] of Object.entries(from.colours && typeof from.colours === "object" ? from.colours : {})) {
    if (/^[a-z]{2,12}$/.test(key) && typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value)) out.colours[key] = value.toLowerCase();
  }
  for (const key of FLAGS) if (typeof from[key] === "boolean") out[key] = from[key];
  for (const [key, list] of Object.entries(ONE_OF)) if (list.includes(from[key])) out[key] = from[key];
  for (const [key, [low, high]] of Object.entries(NUMBERS)) if (Number.isFinite(from[key])) out[key] = Math.max(low, Math.min(high, from[key]));
  out.seed = Number.isInteger(from.seed) ? from.seed : 0;
  for (const { key } of refusals(out)) delete out[key];
  return out;
}

/** What of a wish this kind has no place for, in words: "cape", "tail". */
export function refused(wish) {
  const asked = { ...wish, kind: KINDS.includes(wish?.kind) ? wish.kind : "dragon" };
  return refusals(asked).map((r) => r.words);
}

function build(said) {
  let w = said;
  const isPerson = Object.hasOwn(PEOPLE, w.kind), isCreature = Object.hasOwn(CREATURES, w.kind);
  let spec = (isPerson ? PEOPLE : isCreature ? CREATURES : ANIMALS)[w.kind];
  ({ wish: w, spec } = vary(w, spec, isPerson));
  const rand = seeded(w.seed);
  const jitter = (v) => (w.seed ? v * (1 + (rand() - 0.5) * 0.14) : v);
  const baby = w.age === "baby";
  // Proportions: what is asked, over what the kind has, kept in the ranges that look good.
  const shape = {
    headK: Math.max(0.85, Math.min(1.22, jitter((w.head ?? 1) * (spec.head ?? 1) * (baby ? 1.14 : 1) * (w.mood === "cute" ? 1.04 : 1)))),
    chub: Math.max(0.75, Math.min(1.32, jitter((w.chub ?? 1) * (spec.chub ?? 1) * (baby ? 1.06 : 1)))),
    legK: Math.max(0.68, Math.min(1.42, jitter((w.legs ?? 1) * (spec.legs ?? 1) * (baby ? 0.78 : 1)))),
  };
  const name = `${w.age === "baby" ? "Baby " : w.mood ? `${w.mood[0].toUpperCase()}${w.mood.slice(1)} ` : ""}${w.kind}`;
  const size = (w.size ?? 1) * (baby ? 0.65 : 1);
  const b = makeBuilder(name, Math.round(Math.max(0.1, spec.height * size) * 100) / 100);
  const colours = coloursOf(w.kind, spec, w.colours, isPerson, rand, !!w.seed);
  if (w.age === "old") Object.assign(colours, { brow: "#e8e4dc", hair: "#dcd8d2", beard: "#eeeae2" });
  // The body asks its colours while it is put together.
  b.recipe.colours = colours;
  (isPerson ? person : isCreature ? creature : animal)(b, w, spec, shape, rand);
  b.recipe.colours = pruned(b.recipe, colours);
  return b.recipe;
}

/** Coarser and plain: no fine detail pictures, rounder steps. */
function coarsen(recipe, share) {
  for (const set of Object.values(recipe.meshes)) {
    delete set.pattern;
    if (set.fine) set.fine = Math.max(0.25, Math.round(set.fine * share * 100) / 100);
  }
  return recipe;
}

/** A first look, made while the fine one is: the small things are left out. */
function roughen(recipe) {
  recipe.parts = recipe.parts.filter((p) => !/^(toe|finger|claw|toe claw|whisker|feather|lock|nose|tooth|button|bell)( \d+)?$/.test(p.id));
  recipe.paint = recipe.paint.filter((p) => recipe.parts.some((part) => part.mesh === p.mesh));
  recipe.mouths = [];
  return coarsen(recipe, 0.25);
}

export function makeRecipe(wish, { rough = false } = {}) {
  const recipe = build(cleanWish(wish));
  // A wish with very much in it is made a little coarser until the check takes it.
  for (let i = 0; i < 4 && checkRecipe(recipe).length; i += 1) coarsen(recipe, 0.75);
  return rough ? roughen(recipe) : recipe;
}
