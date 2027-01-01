// The ready heroes. Each is a plain hero recipe with its own hat, back and held thing; the word
// `seed` on a part (unused by every other rule) says whose cut of clothes that part is.
import { heroFromWords, COLOURS } from "./character-words.js";
import { PRESETS, partsLibrary } from "./part-swap.js";
import { withSword } from "./looks.js";
import { ALL_KINDS } from "./block-kinds.js";

// New kinds go at the end: saved heroes hold the number.
export const KINDS = ["hero", "knight", "wizard", "robot", "adventurer", "archer", "ninja", "farmer", "pirate"];
export const CAST = [["Knight", "knight"], ["Wizard", "wizard"], ["Robot", "robot"], ["Adventurer", "adventurer"], ["Archer", "archer"],
  ["Ninja", "ninja"], ["Farmer", "farmer"], ["Pirate", "pirate"], ["Small hero", "small hero"]];
export const MORE_CAST = [["Viking", "viking"], ["Samurai", "samurai"], ["Princess", "princess"], ["Astronaut", "astronaut"], ["Doctor", "doctor"],
  ["Chef", "chef"], ["Skater", "skater"], ["Police officer", "police"], ["Grandpa", "grandpa"], ["Grandma", "grandma"]];
const SAID = { norseman: "viking", queen: "princess", cook: "chef", cop: "police", nurse: "doctor", spaceman: "astronaut", grandfather: "grandpa", grandmother: "grandma", explorer: "adventurer", ranger: "archer", captain: "pirate" };

const box = (name, at, size, colour, more = {}) => ({ name, shape: "box", at, size, colour, ...more });
const cone = (name, at, size, colour) => ({ name, shape: "cone", along: "z", at, size, colour });
const HAT = (colour, high) => [box("brim", [10, 10, 29], [12, 12, 2], colour), cone("hat_top", [12, 12, 31], [8, 8, high], colour)];
const TOOL = box("tool", [25, 15, 3], [2, 2, 22], "wood");
const TOP = (colour, high = 4) => cone("hat_top", [11, 11, 28], [10, 10, high], colour);
const PACK = box("cape", [12, 9, 14], [8, 4, 8], "pack"), IN_HAND = (colour) => ({ ...TOOL, colour });
// [body colour, leg colour, further colours, gear, colours of the skin, no belt]
const NEW = {
  adventurer: ["#c0763a", "#5d6b45", { hat: "#8a5a33", pack: "#6d7f4a" }, [...HAT("hat", 4), box("cape", [12, 9, 14], [8, 4, 8], "pack"), TOOL]],
  archer: ["#4f8a45", "#6b5136", { hood: "#35683a" }, [cone("hat_top", [11, 11, 28], [10, 10, 7], "hood"), box("cape", [13, 10, 16], [4, 3, 12], "wood"), TOOL]],
  ninja: ["#353b52", "#2b3044", { hood: "#2b3044", sash: "#c23b32" },
    [box("hat_top", [11, 11, 27], [10, 9, 4], "hood"), box("cape", [13, 11, 18], [6, 2, 5], "sash"), box("sword", [25, 16, 8], [1, 2, 16], "metal")]],
  farmer: ["#c4553f", "#3f6fa8", { straw: "#e6c26a" }, [...HAT("straw", 4), TOOL]],
  pirate: ["#8c2f3d", "#33303f", { hat: "#2b2b33" }, [...HAT("hat", 4), box("sword", [25, 16, 8], [1, 2, 16], "metal")]],
  viking: ["#6f7f92", "#5a4636", { hat: "#aeb6c2", pack: "#8a3b34" }, [TOP("hat", 5), box("cape", [11, 11, 10], [10, 3, 14], "pack"), TOOL, box("shield", [5, 16, 10], [1, 7, 9], "#b5402f")], { skin: "#efc09a" }],
  samurai: ["#9c2f35", "#33303f", { hat: "#3a3442", pack: "#c23b32" }, [TOP("hat", 5), box("cape", [15, 11, 16], [2, 2, 18], "pack"), box("sword", [25, 16, 8], [1, 2, 16], "metal")], { skin: "#e9bd92" }],
  princess: ["#d9719c", "#f0d9e2", { hat: "#e2b04f" }, [TOP("hat"), IN_HAND("#f4efe2")], { skin: "#f3c9a5" }],
  astronaut: ["#e9ecf0", "#dfe3e9", { hat: "#f2f4f7", pack: "#cdd3dc" }, [TOP("hat", 5), PACK, IN_HAND("#c23b32")], { skin: "#a56a43" }],
  doctor: ["#f2f5f6", "#4d8f9c", { hat: "#2e2320" }, [TOP("hat"), IN_HAND("#b5402f")], { skin: "#8a5636" }, true],
  chef: ["#f1eee6", "#4a4f5c", { hat: "#faf8f2" }, [TOP("hat", 7), IN_HAND("#7a4b2b")], { skin: "#eab88c" }, true],
  skater: ["#3e9a8b", "#4a5f8a", { hat: "#d9553f", pack: "#5a4a8c" }, [TOP("hat"), PACK, IN_HAND("#e08a3c")], { skin: "#f0c39c" }, true],
  police: ["#33507f", "#25304a", { hat: "#2b4470" }, [TOP("hat"), IN_HAND("#fff2b0")], { skin: "#c68b5e" }],
  grandpa: ["#7a8f5a", "#7b6a55", { hat: "#8a6f52" }, [TOP("hat", 3), IN_HAND("#7a4b2b")], { skin: "#eec3a0" }, true],
  grandma: ["#5f7fb0", "#d8c5b0", { hat: "#d5d2cc" }, [TOP("hat", 5), IN_HAND("#8c3f5a")], { skin: "#efc6a6" }, true],
};
const OWN = ["helm", "crest", "brim", "hat_top", "hair_top", "antenna", "tip", "cape", "hair", "staff", "orb", "sword", "shield"];

/** The hero for these words: one of the ready ones where a word names it. */
export function heroOf(text = "") {
  const words = String(text ?? "").toLowerCase().split(/[^a-z]+/);
  const kind = Object.keys(NEW).find((k) => words.some((w) => w === k || SAID[w] === k));
  let hero = heroFromWords(text);
  if (kind) {
    const [main, legs, colours, gear, own = {}, loose = false] = NEW[kind];
    const chosen = words.find((w, i) => Object.hasOwn(COLOURS, w) && !/^(cape|cloak)$/.test(words[i + 1] || ""));
    const palette = { ...hero.palette, ...colours, main: chosen ? COLOURS[chosen] : main, pants: legs, skin: "#e6b88a", hair: "#5a3822", ...own };
    const parts = hero.parts.filter((p) => !OWN.includes(p.name) && !(loose && p.name === "belt") && !(kind === "ninja" && p.name === "mouth"))
      .map((p) => (/^(leg|shin)_/.test(p.name) ? { ...p, colour: "pants" } : p.name.startsWith("eye_") ? { ...p, colour: "dark" } : p));
    if (kind !== "ninja" && !parts.some((p) => p.name === "mouth")) parts.push(box("mouth", [15, 18, 24], [2, 1, 1], "#8a3f38"));
    hero = { ...hero, name: `${kind}_hero`, palette, parts: [...parts, ...structuredClone(gear)] };
  } else {
    hero = withSword(hero);
    if (hero.name === "robot_hero" && !hero.parts.some((p) => p.name === "staff")) hero = { ...hero, parts: [...hero.parts, { ...TOOL, colour: "metal" }] };
  }
  const mark = Math.max(0, ALL_KINDS.indexOf(hero.name.replace(/_hero$/, "")));
  return { ...hero, parts: hero.parts.map((p) => ({ ...p, seed: mark })) };
}

/** Whose parts can be swapped in: every ready hero. */
export function castLibrary() {
  const more = [...CAST.slice(3, -1), ...MORE_CAST].map(([label, words]) => [words, label, words]);
  return partsLibrary(heroOf, [...PRESETS, ...more]);
}
