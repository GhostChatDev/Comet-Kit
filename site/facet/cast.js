// The character library: every low-poly person and hero, by name and group.
import { viking } from "./viking.js";
import { elf } from "./elf.js";
import { fighter } from "./fighter.js";
import { swordsman } from "./swordsman.js";
import { robot } from "./robot.js";
import { CAST as medieval } from "./cast-medieval.js";
import { CAST as modern } from "./cast-modern.js";
import { CAST as made } from "./cast-made.js";

export const GROUPS = [["medieval", "Medieval"], ["modern", "Modern life"], ["heroes", "Heroes"], ["recipes", "Made from a recipe"]];
const one = (id, name, group, make) => ({ id, name, group, make });
// Both times have a farmer; an id is also the address and the file name, so the old one is told apart.
const old = (c) => one(c.id === "farmer" ? "fieldfarmer" : c.id, c.name, "medieval", c.make);
export const CAST = [
  one("viking", "Viking", "medieval", viking), one("elf", "Elf ranger", "medieval", elf), ...medieval.map(old),
  ...modern.map((c) => one(c.id, c.name, "modern", c.make)),
  ...made.map((c) => ({ ...one(c.id, c.name, "recipes", c.make), recipe: c.recipe })),
  one("fighter", "Monk fighter", "heroes", fighter), one("swordsman", "Fire swordsman", "heroes", swordsman), one("robot", "Robot", "heroes", robot),
];
