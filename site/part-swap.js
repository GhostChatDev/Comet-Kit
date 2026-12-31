// Trade parts between heroes. Pure: a recipe and a choice in, a new recipe out.
import { heroFromWords } from "./character-words.js";
import { BODY, TRUNK } from "./part-groups.js";

export const PLACES = ["head", "headwear", "body", "arms", "legs", "back", "held"];
export const PRESETS = [["knight", "Knight", "knight"], ["wizard", "Wizard", "wizard"], ["robot", "Robot", "robot"], ["small", "Small hero", "small hero"]];
const CAN_BE_NONE = ["headwear", "back", "held"];
const NECK = 23; // where the word maker puts the bottom of every head

const sides = (...names) => ["l", "r"].flatMap((s) => names.map((n) => `${n}_${s}`));
const NAMES = {
  head: ["head", "eye_l", "eye_r", "mouth"],
  headwear: ["antenna", "tip", "helm", "crest", "brim", "hat_top", "hair_top"],
  body: BODY, // one torso or chest and hips halves: a swap takes them all out, then puts one kind in
  arms: sides("arm", "fore", "hand"),
  legs: sides("leg", "shin", "boot"),
  back: ["cape", "hair"],
  held: ["staff", "orb", "sword", "shield", "tool"],
};
// The order the word maker lists parts in. Later parts take space from earlier ones, so it matters.
const ORDER = ["torso", "hips_l", "chest_l", "hips_r", "chest_r", "belt", "head", "antenna", "tip", "eye_l", "eye_r", "mouth", "helm", "crest", "brim", "hat_top", "hair_top",
  ...["l", "r"].flatMap((s) => ["leg", "shin", "boot", "arm", "fore", "hand"].map((n) => `${n}_${s}`)),
  "staff", "orb", "sword", "shield", "tool", "cape", "hair"];

export const placeOf = (name) => PLACES.find((place) => NAMES[place].includes(name)) || null;
const partsAt = (recipe, place) => recipe.parts.filter((p) => NAMES[place].includes(p.name));
const find = (recipe, name) => recipe.parts.find((p) => p.name === name);

/** { place: [{ id, label, parts, donor }] }: the preset heroes cut into places. */
export function partsLibrary(make = heroFromWords, presets = PRESETS) {
  const donors = presets.map(([id, label, words]) => ({ id, label, donor: make(words) }));
  return Object.fromEntries(PLACES.map((place) => {
    const list = donors.map(({ id, label, donor }) => ({ id, label, donor, parts: partsAt(donor, place) }))
      .filter((c) => c.parts.length);
    if (CAN_BE_NONE.includes(place)) list.push({ id: "none", label: "None", donor: null, parts: [] });
    return [place, list];
  }));
}

/** The donor's colour under a name of its own, unless the hero already has that very colour there. */
function ownColour(recipe, donor, place, name) {
  const hex = donor.palette[name];
  if (!hex || recipe.palette[name] === hex) return name;
  recipe.palette[`${name}_${place}`] = hex;
  return `${name}_${place}`;
}

// Join the places up again: arms at the body's sides, the head on the body, the staff by the hand.
function fit(recipe, library) {
  // The body's real box, whichever parts make it. The belt wraps round it and does not count.
  const trunk = recipe.parts.filter((p) => TRUNK.includes(p.name));
  if (!trunk.length) return;
  const left = Math.min(...trunk.map((p) => p.at[0])), right = Math.max(...trunk.map((p) => p.at[0] + p.size[0]));
  const top = Math.max(...trunk.map((p) => p.at[2] + p.size[2]));
  for (const part of partsAt(recipe, "arms")) part.at[0] = part.name.endsWith("_l") ? left - part.size[0] : right;

  // A cape or long hair reaches both, so the head may stay up; else it sits on the body.
  const head = find(recipe, "head");
  if (head) {
    const dz = (partsAt(recipe, "back").length ? NECK : Math.min(NECK, top)) - head.at[2];
    const onHead = [...partsAt(recipe, "head"), ...partsAt(recipe, "headwear")];
    for (const part of onHead) part.at[2] += dz;
  }

  // Held things keep their place beside the left hand, as on the hero they come from.
  const hand = find(recipe, "hand_l");
  for (const choice of library.held) {
    for (const from of choice.parts) {
      const part = find(recipe, from.name);
      if (part && hand) part.at[0] = from.at[0] - find(choice.donor, "hand_l").at[0] + hand.at[0];
    }
  }
}

/**
 * A new recipe with `choice` (a preset's id, or "none") at `place`. The given recipe stays as it is.
 * `match: true` paints the new part in the hero's own colours. `library` is partsLibrary().
 */
export function swapPart(recipe, place, choice, { match = false, library = partsLibrary(), keep = () => false } = {}) {
  const pick = library[place]?.find((c) => c.id === choice);
  if (!pick) throw new Error(`there is no "${choice}" for ${place}`);
  const next = structuredClone(recipe);
  // What the hero wears now: its body's colour is "main", its head's is "skin".
  const worn = { main: recipe.parts.find((p) => TRUNK.includes(p.name))?.colour, skin: find(recipe, "head")?.colour };
  next.parts = next.parts.filter((p) => !NAMES[place].includes(p.name) || keep(p));
  for (const part of pick.parts) {
    const added = structuredClone(part);
    const matched = match && (worn[added.colour] || (next.palette[added.colour] && added.colour));
    added.colour = matched || ownColour(next, pick.donor, place, added.colour);
    // The normal spot: before the first part that the maker lists after this one.
    const rank = ORDER.indexOf(added.name);
    const at = next.parts.findIndex((p) => ORDER.indexOf(p.name) > rank);
    next.parts.splice(at < 0 ? next.parts.length : at, 0, added);
  }
  fit(next, library);
  // Colour names made for parts that have left.
  const used = new Set(next.parts.map((p) => p.colour));
  for (const name of Object.keys(next.palette)) {
    if (PLACES.some((p) => name.endsWith(`_${p}`)) && !used.has(name)) delete next.palette[name];
  }
  return next;
}

/** The one choice the hero wears at `place` now, or null. Where two are alike, the hero's own wins. */
export function wornChoice(recipe, place, library, match) {
  const now = JSON.stringify(recipe);
  const worn = library[place].filter((c) => JSON.stringify(swapPart(recipe, place, c.id, { match, library })) === now);
  const own = recipe.name.replace(/_hero$/, "").replace(/^hero$/, "small");
  return (worn.find((c) => c.id === own) || worn[0])?.id ?? null;
}

/** A small seeded dice (mulberry32): the same seed gives the same throws. */
function dice(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A whole hero from a number: every place picked by the dice. */
export function surprise(seed, { library = partsLibrary() } = {}) {
  const throws = dice(seed);
  const made = PLACES.reduce((recipe, place) => swapPart(recipe, place, library[place][Math.floor(throws() * library[place].length)].id, { library }),
    heroFromWords(""));
  return { ...made, name: "surprise_hero" };
}
