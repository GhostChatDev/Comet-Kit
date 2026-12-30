// The ready heroes. Each is a plain hero recipe with its own hat, back and held thing; the word
// `seed` on a part (unused by every other rule) says whose cut of clothes that part is.
import { heroFromWords, COLOURS } from "./character-words.js";
import { PRESETS, partsLibrary } from "./part-swap.js";
import { withSword } from "./looks.js";

// New kinds go at the end: saved heroes hold the number.
export const KINDS = ["hero", "knight", "wizard", "robot", "adventurer", "archer", "ninja", "farmer", "pirate"];
export const CAST = [["Knight", "knight"], ["Wizard", "wizard"], ["Robot", "robot"], ["Adventurer", "adventurer"], ["Archer", "archer"],
  ["Ninja", "ninja"], ["Farmer", "farmer"], ["Pirate", "pirate"], ["Small hero", "small hero"]];
const SAID = { explorer: "adventurer", ranger: "archer", captain: "pirate" };

const box = (name, at, size, colour, more = {}) => ({ name, shape: "box", at, size, colour, ...more });
const cone = (name, at, size, colour) => ({ name, shape: "cone", along: "z", at, size, colour });
const HAT = (colour, high) => [box("brim", [10, 10, 29], [12, 12, 2], colour), cone("hat_top", [12, 12, 31], [8, 8, high], colour)];
const TOOL = box("tool", [25, 15, 3], [2, 2, 22], "wood");
// [body colour, leg colour, further colours, gear]
const NEW = {
  adventurer: ["#c0763a", "#5d6b45", { hat: "#8a5a33", pack: "#6d7f4a" }, [...HAT("hat", 4), box("cape", [12, 9, 14], [8, 4, 8], "pack"), TOOL]],
  archer: ["#4f8a45", "#6b5136", { hood: "#35683a" }, [cone("hat_top", [11, 11, 28], [10, 10, 7], "hood"), box("cape", [13, 10, 16], [4, 3, 12], "wood"), TOOL]],
  ninja: ["#353b52", "#2b3044", { hood: "#2b3044", sash: "#c23b32" },
    [box("hat_top", [11, 11, 27], [10, 9, 4], "hood"), box("cape", [13, 11, 18], [6, 2, 5], "sash"), box("sword", [25, 16, 8], [1, 2, 16], "metal")]],
  farmer: ["#c4553f", "#3f6fa8", { straw: "#e6c26a" }, [...HAT("straw", 4), TOOL]],
  pirate: ["#8c2f3d", "#33303f", { hat: "#2b2b33" }, [...HAT("hat", 4), box("sword", [25, 16, 8], [1, 2, 16], "metal")]],
};
const OWN = ["helm", "crest", "brim", "hat_top", "hair_top", "antenna", "tip", "cape", "hair", "staff", "orb", "sword", "shield"];

/** The hero for these words: one of the ready eight where a word names it. */
export function heroOf(text = "") {
  const words = String(text ?? "").toLowerCase().split(/[^a-z]+/);
  const kind = Object.keys(NEW).find((k) => words.some((w) => w === k || SAID[w] === k));
  let hero = heroFromWords(text);
  if (kind) {
    const [main, legs, colours, gear] = NEW[kind];
    const chosen = words.find((w, i) => Object.hasOwn(COLOURS, w) && !/^(cape|cloak)$/.test(words[i + 1] || ""));
    const palette = { ...hero.palette, ...colours, main: chosen ? COLOURS[chosen] : main, pants: legs, skin: "#e6b88a", hair: "#5a3822" };
    const parts = hero.parts.filter((p) => !OWN.includes(p.name) && !(kind === "ninja" && p.name === "mouth"))
      .map((p) => (/^(leg|shin)_/.test(p.name) ? { ...p, colour: "pants" } : p.name.startsWith("eye_") ? { ...p, colour: "dark" } : p));
    if (kind !== "ninja" && !parts.some((p) => p.name === "mouth")) parts.push(box("mouth", [15, 18, 24], [2, 1, 1], "#8a3f38"));
    hero = { ...hero, name: `${kind}_hero`, palette, parts: [...parts, ...structuredClone(gear)] };
  } else {
    hero = withSword(hero);
    if (hero.name === "robot_hero" && !hero.parts.some((p) => p.name === "staff")) hero = { ...hero, parts: [...hero.parts, { ...TOOL, colour: "metal" }] };
  }
  const mark = Math.max(0, KINDS.indexOf(hero.name.replace(/_hero$/, "")));
  return { ...hero, parts: hero.parts.map((p) => ({ ...p, seed: mark })) };
}

/** Whose parts can be swapped in: every ready hero. */
export function castLibrary() {
  const more = CAST.slice(3, -1).map(([label, words]) => [words, label, words]);
  return partsLibrary(heroOf, [...PRESETS, ...more]);
}
