// What the heroes really wear and hold, in plain words. The parts of a recipe are named by their place: "tool" is an axe for a viking
// and a bow for an archer, "hat_top" is a helmet, a hood or a crown. Whose part it is stands in its `seed`.
import { ALL_KINDS } from "../block-kinds.js";

const HEAD = { ninja: "hood", viking: "helmet", samurai: "helmet", astronaut: "helmet", princess: "crown", doctor: "head mirror", grandma: "bun", police: "cap", grandpa: "cap", skater: "cap" }; // all others: hat
const HELD = { robot: "wrench", adventurer: "pickaxe", archer: "bow", farmer: "fork", viking: "axe", princess: "wand", astronaut: "flag", doctor: "bag", chef: "pan", skater: "board", police: "torch", grandpa: "cane", grandma: "bag" };
const BACK = { adventurer: "backpack", archer: "quiver", ninja: "scarf", samurai: "banner", astronaut: "air tank", skater: "backpack" }; // all others: cape
const PLACE = { hat_top: (k) => HEAD[k] ?? "hat", brim: () => "hat", helm: () => "helmet", crest: () => "helmet", tool: (k) => HELD[k] ?? "tool", cape: (k) => BACK[k] ?? "cape", sword: () => "sword", shield: () => "shield", staff: () => "staff", orb: () => "staff" };
const SAME = { cloak: "cape", helm: "helmet" };
export const WORN = [...new Set(["cape", "helmet", "hat", "hood", ...Object.values(HEAD), "sword", "shield", "staff", ...Object.values(HELD), ...Object.values(BACK)])].filter((w) => w !== "bun");

/** Every worn or held thing of a hero: { axe: { part, of: "viking" }, ... }. */
export function wornBy(hero) {
  const out = {};
  for (const part of hero.parts) { const of = ALL_KINDS[part.seed] ?? "hero", word = PLACE[part.name]?.(of); if (word) out[word] ??= { part, of }; }
  return out;
}
/** Is this word one of things that are worn or held? Then the name it goes by here. */
export const wornWord = (word) => (WORN.includes(SAME[word] ?? word) ? SAME[word] ?? word : null);
