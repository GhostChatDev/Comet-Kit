// The block look's clothes on the chest, one cut for each kind of hero.
import { CX, shade } from "./block-hero.js";
import { MORE_KINDS } from "./block-kinds.js";
import { moreClothes } from "./block-more.js";

const GOLD = "#e8c547", CREAM = "#f1e8d4", LEATHER = "#7a4b2b", RED = "#c23b32", DENIM = "#3f6fa8";
const FRONT = 23; // the chest's clothes start one cell inside it, so they stand one cell proud

export function clothes(kind, me, main) {
  const { trunkBox, build, top } = me;
  const { wide, legs, torso } = build, x = CX - wide / 2, mid = legs + 3;
  const on = (at, size, hex, round, flat) => trunkBox("chest", at, size, hex, round, flat);
  const pair = (dx, z, w, h, hex, y = FRONT, deep = 2) => { // the same on both sides of the middle
    on([CX - dx - w, y, z], [w, deep, h], hex);
    on([CX + dx, y, z], [w, deep, h], hex);
  };
  const vee = (hex, from) => { for (let i = 0; i < 4; i += 1) pair(0, top - 2 - i * 2, from - i, 2, hex); };

  if (MORE_KINDS.includes(kind)) moreClothes(kind, me, main, { on, pair, vee });
  else if (kind === "knight") {
    for (const [w, h, z] of [[10, 3, 6], [8, 2, 4], [6, 1, 3], [2, 1, 2]]) on([CX - w / 2, FRONT, mid + z - 1], [w, 2, h], RED);
    on([CX - 1, FRONT + 1, mid + 2], [2, 2, 6], GOLD);
    on([CX - 3, FRONT + 1, mid + 5], [6, 2, 2], GOLD);
    on([x + 2, FRONT - 1, top - 2], [wide - 4, 3, 2], shade(main, 1.3), 1); // gorget
  } else if (kind === "wizard") {
    trunkBox("hips", [x, 15, legs - 7], [wide, 9, 7], shade(main, 0.9)); // the robe goes on down
    trunkBox("hips", [x - 1, 14, legs - 7], [wide + 2, 11, 2], GOLD);
    on([CX - 2, FRONT, mid], [4, 2, torso - 5], shade(main, 1.25));
    for (const [dx, dz, w] of [[1, 8, 2], [0, 7, 2], [0, 6, 2], [0, 5, 2], [1, 4, 2]]) on([x + 3 + dx, FRONT + 1, mid + dz - 1], [w, 1, 1], GOLD);
    on([x + 3, FRONT - 2, top - 2], [wide - 6, 4, 2], GOLD, 1);
  } else if (kind === "robot") {
    on([CX - 6, FRONT, mid + 2], [12, 2, 7], "#39445a", 1);
    on([CX - 4, FRONT + 1, mid + 5], [3, 2, 2], "#7ef0ff");
    on([CX + 1, FRONT + 1, mid + 5], [3, 2, 2], "#ffb347");
    on([CX - 4, FRONT + 1, mid + 3], [8, 2, 1], "#c3cad6");
    on([x + 3, FRONT - 2, top - 1], [wide - 6, 4, 2], "#c3cad6", 1);
    for (const dx of [wide / 2 - 3, wide / 2 - 2]) pair(dx - 1, top - 3, 1, 1, "#c3cad6");
  } else if (kind === "adventurer") {
    vee(CREAM, 4);
    pair(wide / 2 - 5, mid, 2, torso - 4, LEATHER, FRONT, 2); // pack straps
    pair(wide / 2 - 5, mid + 4, 2, 2, GOLD, FRONT + 1);
    for (const [w, dz] of [[10, 0], [8, -1], [4, -2], [2, -3]]) on([CX - w / 2, FRONT + 1, top - 2 + dz], [w, 2, 2], RED); // neckerchief
  } else if (kind === "archer") {
    vee(shade(main, 1.35), 4);
    for (let i = 0; i < 4; i += 1) on([CX - 1, FRONT + 1, top - 3 - i * 2], [2, 1, 1], CREAM); // lacing
    for (let i = 0; i * 2 < torso - 3; i += 1) on([x + 1 + i * 2, FRONT + 1, mid + i * 2], [4, 1, 2], LEATHER); // quiver strap
    on([x + 2, FRONT - 1, top - 2], [wide - 4, 3, 2], "#35683a", 1);
  } else if (kind === "ninja") {
    for (let i = 0; i * 2 < torso - 3; i += 1) { // the wrap crosses over
      on([x + 2 + i * 2, FRONT, mid + i * 2], [3, 2, 2], shade(main, 1.35));
      on([x + wide - 5 - i * 2, FRONT + 1, mid + i * 2], [3, 1, 2], shade(main, 1.6));
    }
    on([CX + 3, FRONT + 1, mid + 1], [4, 2, 4], "#8d96a8", 1);
  } else if (kind === "farmer") {
    on([CX - 6, FRONT, mid - 1], [12, 2, torso - 8], DENIM); // the bib of the overalls
    on([CX - 4, FRONT + 1, mid], [8, 1, 1], shade(DENIM, 0.75));
    pair(3, mid + torso - 10, 3, 7, DENIM);
    pair(3, mid + torso - 10, 3, 3, GOLD, FRONT + 1);
    for (const z of [top - 3, top - 6]) pair(wide / 2 - 3, z, 3, 1, shade(main, 0.75)); // plaid
  } else if (kind === "pirate") {
    on([CX - 4, FRONT, mid], [8, 2, torso - 3], CREAM); // shirt
    for (let i = 0; i < 3; i += 1) on([CX - 1, FRONT + 1, mid + 2 + i * 3], [2, 1, 1], "#3a2c28");
    pair(3, mid, 3, torso - 3, shade(main, 0.75)); // coat edges
    pair(4, top - 5, 4, 4, shade(main, 1.3), FRONT + 1); // lapels
    for (let i = 0; i < 3; i += 1) pair(4, mid + 1 + i * 3, 2, 2, GOLD, FRONT + 1);
    pair(wide / 2 - 4, top - 2, 4, 2, GOLD, FRONT); // epaulettes
  } else {
    on([CX - 3, FRONT, top - 4], [6, 2, 4], shade(main, 1.75)); // shirt under an open jacket
    pair(3, top - 2, 3, 2, shade(main, 1.25));
    on([CX - 1, FRONT, mid], [2, 2, torso - 7], shade(main, 0.65));
    on([x + 2, FRONT, mid + 2], [5, 2, 4], shade(main, 0.82), 1); // pocket
    on([x + 2, FRONT + 1, mid + 5], [5, 2, 1], GOLD);
  }
}

export function belt(kind, { part, colour, box, build }) {
  if (!part("belt")) return;
  const { wide, legs } = build, x = CX - wide / 2;
  const own = !String(part("belt").colour).startsWith("trim"); // recoloured by the person
  const strap = own ? colour("belt") : { ninja: RED, pirate: "#b5402f", farmer: "#6e4526", samurai: RED, princess: "#a8456f", police: "#23252e" }[kind] || "#3a2c28";
  const gold = own ? GOLD : colour("belt");
  box("belt", [x - 1, 13, legs + 1], [wide + 2, 12, 3], strap);
  if (kind === "ninja") { // a knotted sash with its ends hanging
    box("belt", [CX + 2, 24, legs], [5, 2, 5], shade(strap, 1.2), 1);
    box("belt", [CX + 3, 24, legs - 6], [2, 2, 6], strap);
    box("belt", [CX + 6, 24, legs - 4], [2, 2, 4], shade(strap, 0.8));
    return;
  }
  const big = kind === "pirate" ? 1 : 0;
  box("belt", [CX - 3 - big, 24, legs - big], [6 + big * 2, 2, 5 + big * 2], gold, 1);
  box("belt", [CX - 1, 25, legs + 2], [2, 2, 1], shade(gold, 0.6));
  if (kind === "farmer" || MORE_KINDS.includes(kind)) return;
  box("belt", [x, 23, legs - 2], [5, 4, 5], "#8a5a33", 1); // pouch
  box("belt", [x, 26, legs + 1], [5, 2, 2], "#6e4526");
}
