// The block look's hats, backs and held things for the five newer heroes and the robot.
import { CX, shade } from "./block-hero.js";

const GOLD = "#e8c547", CREAM = "#f4efe2", LEATHER = "#7a4b2b", STEEL = "#c3cad6", RED = "#c23b32";

export function castHat(kind, { part, colour, box, top }) {
  const z = top + 14, name = part("hat_top") ? "hat_top" : "brim";
  const hat = colour(name), put = (at, size, hex, round, flat) => box(name, at, size, hex, round, flat);
  const brim = (w, d, at, hex) => { // a round hat brim: two crossing boards
    if (!part("brim")) return;
    box("brim", [CX - w / 2, 19 - d / 2 + 2, at], [w, d - 4, 2], hex, 1);
    box("brim", [CX - w / 2 + 2, 19 - d / 2, at], [w - 4, d, 2], hex, 1);
  };
  if (kind === "adventurer") {
    brim(24, 22, z - 1, hat);
    put([CX - 8, 12, z + 1], [16, 14, 6], shade(hat, 1.1), 3, ["-z"]);
    put([CX - 8, 12, z + 1], [16, 14, 2], LEATHER);
    put([CX + 6, 25, z + 2], [2, 2, 2], GOLD);
    put([CX - 4, 16, z + 6], [8, 6, 2], shade(hat, 0.85), 1);
  } else if (kind === "farmer") {
    brim(26, 24, z - 1, hat);
    put([CX - 7, 13, z + 1], [14, 12, 6], shade(hat, 1.15), 3, ["-z"]);
    put([CX - 7, 13, z + 1], [14, 12, 2], RED);
    for (const [x, y] of [[-13, 16], [11, 21], [-7, 29], [3, 6]]) put([CX + x, y, z - 1], [2, 2, 1], shade(hat, 0.75));
  } else if (kind === "pirate") {
    put([CX - 9, 11, z - 2], [18, 16, 3], RED, 2, ["-z"]); // bandana
    put([CX - 8, 12, z + 1], [16, 14, 6], hat, 3, ["-z"]);
    brim(24, 22, z, shade(hat, 0.85));
    for (const x of [CX - 13, CX + 10]) put([x, 10, z + 2], [3, 18, 4], hat, 1); // folded-up sides
    put([CX - 8, 27, z + 2], [16, 2, 4], hat, 1);
    put([CX - 8, 28, z + 5], [16, 1, 1], GOLD);
    for (const [dx, dz, w, h] of [[-2, 2, 4, 3], [-1, 1, 2, 5]]) put([CX + dx, 28, z + dz], [w, 2, h], GOLD);
    put([CX + 9, 12, z + 5], [3, 3, 8], RED, 1); // feather
    put([CX + 10, 9, z + 10], [2, 4, 4], shade(RED, 1.3), 1);
  } else if (kind === "archer") { // a hood that falls to a point
    put([CX - 9, 10, z - 3], [18, 17, 7], hat, 4, ["-z"]);
    put([CX - 9, 10, z - 16], [18, 5, 13], hat, 2, ["+z"]);
    for (const x of [CX - 10, CX + 8]) put([x, 13, z - 15], [2, 12, 13], hat, 1);
    put([CX - 9, 26, z - 2], [18, 2, 3], shade(hat, 1.3), 1); // the hem of the hood
    put([CX - 5, 6, z - 2], [10, 6, 5], shade(hat, 0.9), 2);
    put([CX - 3, 3, z - 5], [6, 5, 5], shade(hat, 0.8), 2);
    put([CX + 8, 16, z + 1], [2, 4, 7], CREAM, 1); // feather
    put([CX + 8, 14, z + 5], [2, 3, 5], RED, 1);
  } else if (kind === "ninja") { // hood, mask and a plate on the brow
    put([CX - 9, 11, z - 3], [18, 16, 5], hat, 3, ["-z"]);
    put([CX - 9, 11, z - 14], [18, 4, 11], hat, 2, ["+z"]);
    for (const x of [CX - 9, CX + 7]) put([x, 14, z - 14], [2, 13, 11], hat);
    put([CX - 8, 24, z - 14], [16, 3, 4], shade(hat, 1.35), 1); // the mask, under the eyes
    put([CX - 9, 26, z - 3], [18, 2, 3], shade(hat, 0.8));
    put([CX - 4, 27, z - 3], [8, 2, 3], STEEL, 1);
    put([CX - 1, 28, z - 2], [2, 1, 1], "#66707f");
  }
}

export function castBack(kind, { colour, box, build, top }) {
  const { wide, legs } = build, cloth = colour("cape");
  const put = (at, size, hex, round) => box("cape", at, size, hex, round);
  if (kind === "adventurer") {
    put([CX - 8, 6, legs + 3], [16, 9, top - legs - 5], cloth, 3);
    put([CX - 9, 7, top - 5], [18, 8, 4], shade(cloth, 0.8), 2); // flap
    put([CX - 10, 7, top - 1], [20, 6, 6], "#c9a46a", 3); // bedroll
    for (const x of [CX - 6, CX + 4]) put([x, 6, top - 2], [2, 8, 8], LEATHER);
    put([CX - 5, 5, legs + 4], [10, 2, 6], shade(cloth, 1.15), 1);
  } else if (kind === "archer") { // a quiver with arrows over the right shoulder
    for (let i = 0; i < 4; i += 1) put([CX - 8 + i * 3, 9, legs + 2 + i * 4], [7, 5, 6], i === 3 ? GOLD : LEATHER, 1);
    for (const [dx, up] of [[3, 0], [7, 3], [11, 1]]) {
      put([CX + dx, 10, top + 2], [2, 2, 6 + up], "#b98a55");
      put([CX + dx - 1, 10, top + 6 + up], [4, 2, 5], up === 3 ? RED : CREAM, 1);
    }
  } else if (kind === "ninja") { // a long scarf that flies
    box("cape", [CX - wide / 2 + 1, 12, top - 3], [wide - 2, 14, 4], cloth, 2);
    for (const [x, y, z, w] of [[3, 9, -2, 7], [8, 7, -4, 7], [13, 6, -5, 7], [17, 5, -3, 5]]) put([CX + x, y, top + z], [w, 3, 4], cloth, 1);
    for (const [x, z] of [[2, -7], [6, -10], [10, -12]]) put([CX + x, 9, top + z], [6, 3, 4], shade(cloth, 0.8), 1);
  } else put([CX - wide / 2, 11, legs], [wide, 3, top - legs], cloth, 1);
}

export function castTool(kind, { colour, box, build, top, arm, armX }) {
  const low = top - build.torso - 3, right = armX.r + arm - 1, left = armX.l - 3;
  const wood = colour("tool"), put = (at, size, hex, round) => box("tool", at, size, hex, round);
  if (kind === "robot") { // a big wrench
    put([right + 1, 23, low - 2], [4, 3, 18], wood, 1);
    put([right - 2, 23, low + 15], [10, 3, 5], wood, 2);
    for (const x of [right - 2, right + 5]) put([x, 23, low + 19], [3, 3, 6], wood, 1);
    put([right + 1, 23, low - 4], [4, 3, 4], shade(wood, 0.7), 1);
    put([right + 1, 22, low + 1], [4, 5, 3], "#39445a", 1);
  } else if (kind === "archer") { // a bow, curved away from the hand, held well clear of the body
    const x = left - 4;
    for (const [dz, dx, h] of [[0, 5, 3], [2, 3, 4], [5, 2, 4], [8, 1, 4], [11, 0, 14], [24, 1, 4], [27, 2, 4], [30, 3, 4], [33, 5, 3]]) {
      put([x + dx, 23, low - 13 + dz], [3, 3, h], wood);
    }
    put([x, 22, low - 3], [3, 5, 7], LEATHER, 1); // the grip
    put([x + 3, 23, low + 1], [left - x, 3, 3], LEATHER); // and the fist's reach to it
    put([x + 7, 24, low - 12], [1, 1, 35], CREAM); // the string
  } else if (kind === "farmer") { // a pitchfork
    put([right + 1, 22, 0], [3, 3, top + 6], wood, 1);
    put([right - 3, 22, top + 6], [11, 3, 3], STEEL, 1);
    for (const x of [right - 3, right + 1, right + 6]) put([x, 22, top + 9], [2, 3, 9], STEEL, 1);
  } else { // a pickaxe
    put([right + 1, 22, low - 4], [3, 3, top - low + 8], wood, 1);
    put([right - 4, 22, top + 3], [13, 3, 4], STEEL, 1);
    for (const x of [right - 7, right + 8]) put([x, 22, top], [4, 3, 4], shade(STEEL, 0.85), 1);
    put([right, 21, top + 2], [5, 5, 6], "#8d96a8", 1);
  }
}

/** A pirate's curved cutlass or a ninja's long thin blade, in the right hand. */
export function castSword(kind, { colour, box, build, top, arm, armX }) {
  const steel = colour("sword"), x = armX.r + arm - 1, z = top - build.torso - 1;
  const put = (at, size, hex, round) => box("sword", at, size, hex, round);
  if (kind === "ninja") {
    put([x + 1, 23, z - 6], [3, 3, 9], "#232733", 1);
    for (let i = 0; i < 3; i += 1) put([x + 1, 25, z - 5 + i * 3], [3, 2, 1], RED);
    put([x - 1, 22, z + 3], [7, 5, 2], GOLD, 1);
    put([x + 1, 23, z + 5], [3, 2, 24], steel);
    put([x + 2, 24, z + 6], [1, 2, 22], shade(steel, 1.5));
    put([x + 2, 23, z + 29], [2, 2, 2], steel);
  } else {
    put([x + 1, 23, z - 4], [3, 3, 8], LEATHER, 1);
    put([x - 2, 22, z + 3], [9, 5, 3], GOLD, 2);
    put([x + 1, 28, z - 5], [3, 2, 9], GOLD, 1); put([x + 1, 23, z - 6], [3, 7, 2], GOLD, 1); // a guard before the knuckles
    for (const [dx, dz, w, h] of [[0, 6, 5, 8], [1, 14, 5, 6], [2, 20, 6, 4], [4, 24, 5, 3]]) put([x + dx, 23, z + dz], [w, 2, h], steel);
    put([x + 1, 24, z + 7], [1, 2, 12], shade(steel, 1.5));
  }
}
