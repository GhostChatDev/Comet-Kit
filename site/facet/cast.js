// The character library: every low-poly person and hero, by name and group.
import { viking } from "./viking.js";
import { elf } from "./elf.js";
import { fighter } from "./fighter.js";
import { swordsman } from "./swordsman.js";
import { robot } from "./robot.js";

export const GROUPS = [["medieval", "Medieval"], ["modern", "Modern life"], ["heroes", "Heroes"]];
const one = (id, name, group, make) => ({ id, name, group, make });
export const CAST = [
  one("viking", "Viking", "medieval", viking), one("elf", "Elf ranger", "medieval", elf),
  one("fighter", "Monk fighter", "heroes", fighter), one("swordsman", "Fire swordsman", "heroes", swordsman), one("robot", "Robot", "heroes", robot),
];
