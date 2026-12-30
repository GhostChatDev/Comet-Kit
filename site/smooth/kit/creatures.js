// The creatures with their own frames. `no` lists what a wish may ask that has no place on them.
import { frog } from "./frog.js";
import { penguin } from "./penguin.js";
import { fish } from "./fish.js";
import { octopus } from "./octopus.js";
import { bee } from "./bee.js";
import { turtle } from "./turtle.js";
import { slime } from "./slime.js";
import { ghost } from "./ghost.js";
import { mushroom } from "./mushroom.js";
import { treeSpirit } from "./treespirit.js";
import { robot } from "./robot.js";
import { alien } from "./alien.js";
import { monster } from "./monster.js";

export const CREATURES = {
  frog: { build: frog, main: "#5cb83c", second: "#f2b43a", belly: "#f4eeb0", height: 0.7, no: ["legCount"] },
  penguin: { build: penguin, main: "#2f3a55", second: "#e8483c", belly: "#fbf7ee", height: 1, no: ["legCount"] },
  fish: { build: fish, main: "#f57b2a", second: "#ffd24a", belly: "#ffe2a8", height: 0.9, no: ["legs", "legCount", "noTail", "scarf", "cape", "backpack"] },
  octopus: { build: octopus, main: "#d95f8c", second: "#8a63d2", belly: "#ffd3dc", height: 1, no: ["legCount", "tail", "noTail", "scarf", "cape", "backpack"] },
  bee: { build: bee, main: "#f7c12c", second: "#3a2a22", belly: "#fde9a0", height: 0.7, wings: "bee", no: ["legCount", "tail", "cape", "backpack"] },
  turtle: { build: turtle, main: "#6fbf6a", second: "#8a5a34", belly: "#f4e3a6", height: 0.9, no: ["legCount", "cape", "backpack"] },
  slime: { build: slime, main: "#4fd08a", second: "#2f7fd6", height: 0.7, no: ["legs", "legCount", "tail", "scarf", "cape", "backpack"] },
  ghost: { build: ghost, main: "#dfe8fb", second: "#8a63d2", height: 1.1, no: ["legs", "legCount", "backpack"] },
  mushroom: { build: mushroom, main: "#dd3f36", second: "#f2b43a", belly: "#f6e7c8", height: 0.8, no: ["legCount", "tail"] },
  "tree spirit": { build: treeSpirit, main: "#57a83c", second: "#f07ab0", belly: "#c9975f", height: 1.6, no: ["legCount", "tail"] },
  robot: { build: robot, main: "#7fb8d8", second: "#f0762a", belly: "#e8eef4", height: 1.3, no: ["legCount"] },
  alien: { build: alien, main: "#8ed65a", second: "#8a63d2", height: 1.3, no: ["legCount"] },
  monster: { build: monster, main: "#8a5fc8", second: "#f2b43a", belly: "#e6d2f4", height: 1.5, horns: true, no: ["legCount", "scarf"] },
};
