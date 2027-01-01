// The block look's hats and hair, capes, and the things held in the hands.
import { CX, shade } from "./block-hero.js";
import { castHat, castBack, castTool, castSword } from "./block-cast.js";
import { MORE_KINDS } from "./block-kinds.js";
import { moreBack, moreHat, moreShield, moreTool } from "./block-more.js";

const NEW = ["adventurer", "archer", "ninja", "farmer", "pirate"];

export function headwear(me) {
  const { part, colour, box, top, robot, kindOf } = me;
  const z = top + 14; // the crown of the head
  const cut = kindOf(part("hat_top") ? "hat_top" : "brim"), further = MORE_KINDS.includes(cut), own = (further || NEW.includes(cut)) && (part("hat_top") || part("brim"));
  if (own) (further ? moreHat : castHat)(cut, me);
  if (part("helm")) {
    const metal = colour("helm");
    box("helm", [CX - 9, 11, z - 3], [18, 16, 6], metal, 3, ["-z"]);
    box("helm", [CX - 9, 11, z - 4], [18, 16, 2], shade(metal, 0.72));
    box("helm", [CX - 1, 26, z - 6], [2, 2, 5], shade(metal, 0.85)); // nose guard
    for (const [x, inner] of [[CX - 9, "+x"], [CX + 7, "-x"]]) {
      box("helm", [x, 11, z - 13], [2, 12, 10], metal, 1, [inner, "+z"]);
      box("helm", [x === CX - 9 ? x - 1 : x + 1, 17, z - 6], [2, 4, 4], shade(metal, 1.3), 1);
    }
  }
  if (part("crest")) {
    const plume = colour("crest");
    box("crest", [CX - 2, 13, z + 3], [4, 12, 4], plume, 2, ["-z"]);
    box("crest", [CX - 2, 9, z - 2], [4, 6, 8], shade(plume, 0.85), 2);
    box("crest", [CX - 2, 8, z - 7], [4, 3, 6], shade(plume, 0.72), 1);
  }
  const tall = (part("hat_top")?.size[2] || 0) >= 8;
  if (part("brim") && !own) {
    box("brim", [CX - 12, 8, z], [24, 21, 2], colour("brim"), 1); // high enough to see the eyes under it
    box("brim", [CX - 11, 9, z - 1], [22, 19, 1], shade(colour("brim"), 0.65));
  }
  if (part("hat_top") && !own) {
    const felt = colour("hat_top"), trim = "#e8c547";
    const tiers = tall ? [[16, 14, 4, 0], [12, 11, 4, -1], [8, 8, 4, -3], [5, 5, 3, -5], [3, 3, 3, -8]] : [[16, 14, 4, 0], [12, 10, 3, 0]];
    let at = z + 2;
    for (const [w, d, h, lean] of tiers) {
      box("hat_top", [CX - Math.ceil(w / 2), 19 - Math.ceil(d / 2) + lean, at], [w, d, h], felt, 1);
      at += h;
    }
    box("hat_top", [CX - 8, 12, z + 2], [16, 14, 2], trim);
    if (tall) {
      for (const [x, dz, w, h] of [[-1, 3, 2, 5], [-2, 4, 4, 3], [-3, 5, 6, 1]]) box("hat_top", [CX + x, 25, z + dz], [w, 2, h], trim);
      box("hat_top", [CX - 2, 8, at - 3], [4, 4, 4], trim, 2);
    }
  }
  if (part("hair_top") && robot) { // a robot has no hair: a capped crown with a vent
    const metal = colour("hair_top");
    box("hair_top", [CX - 7, 12, z - 1], [14, 14, 3], metal, 2, ["-z"]);
    for (const x of [CX - 4, CX - 1, CX + 2]) box("hair_top", [x, 23, z + 1], [2, 3, 2], shade(metal, 0.65));
  } else if (part("hair_top")) {
    const hair = colour("hair_top"), light = shade(hair, 1.18);
    box("hair_top", [CX - 9, 11, z - 2], [18, 16, 5], hair, 3, ["-z"]);
    box("hair_top", [CX - 9, 11, z - 9], [18, 5, 7], hair, 2, ["+z"]); // back of the head
    for (const x of [CX - 9, CX + 7]) box("hair_top", [x, 16, z - 8], [2, 6, 6], hair, 1);
    // A swept fringe in steps, longest at one side.
    for (const [x, w, drop] of [[-9, 5, 5], [-4, 5, 3], [1, 4, 2], [5, 4, 4]]) box("hair_top", [CX + x, 25, z - drop], [w, 2, drop + 1], hair);
    box("hair_top", [CX - 9, 24, z], [18, 4, 2], light, 1);
    box("hair_top", [CX - 4, 14, z + 2], [8, 9, 3], light, 2, ["-z"]);
    box("hair_top", [CX + 1, 18, z + 4], [3, 6, 3], hair, 1); // one tuft that will not lie down
  }
  if (part("antenna")) {
    box("antenna", [CX - 3, 16, z], [6, 6, 2], "#8d97a8", 1, ["-z"]);
    box("antenna", [CX - 1, 18, z + 1], [2, 2, 5], colour("antenna"));
  }
  if (part("tip")) box("tip", [CX - 3, 16, z + 5], [6, 6, 6], colour("tip"), 3);
}

export function back(me) {
  const { part, colour, box, build, top, kindOf } = me;
  const { wide, legs: hipsAt } = build;
  if (part("cape") && MORE_KINDS.includes(kindOf("cape"))) moreBack(kindOf("cape"), me);
  else if (part("cape") && NEW.includes(kindOf("cape"))) castBack(kindOf("cape"), me);
  else if (part("cape")) {
    const cloth = colour("cape"), low = Math.max(3, hipsAt - 9), mid = hipsAt;
    box("cape", [CX - wide / 2, 11, mid], [wide, 3, top - mid], cloth, 1, ["-z"]);
    box("cape", [CX - wide / 2 - 2, 9, low], [wide + 4, 3, mid - low + 3], cloth, 1);
    box("cape", [CX - wide / 2 - 2, 9, low], [wide + 4, 3, 2], shade(cloth, 0.7));
    for (const x of [CX - 7, CX - 1, CX + 5]) box("cape", [x, 8, low], [2, 2, mid - low], shade(cloth, 0.85)); // folds
    box("cape", [CX - wide / 2 - 1, 10, top - 1], [wide + 2, 6, 3], shade(cloth, 1.15), 1); // rolled collar
  }
  if (part("hair")) {
    const hair = colour("hair");
    box("hair", [CX - 8, 9, top - 3], [16, 5, 16], hair, 2);
    for (const [x, low] of [[-8, -7], [-3, -9], [2, -6]]) box("hair", [CX + x, 9, top + low], [6, 4, 6], shade(hair, x === -3 ? 1.15 : 1), 2);
  }
}

export function held(me) {
  const { part, colour, box, build, top, arm, armX, kindOf } = me;
  const blade = ["ninja", "pirate", "samurai"].includes(kindOf("sword"));
  const low = top - build.torso - 3; // the bottom of the hands
  if (part("staff")) {
    const wood = colour("staff"), x = armX.l - 3;
    box("staff", [x, 18, 1], [3, 3, top + 14], wood, 1);
    box("staff", [x - 1, 17, low + 1], [5, 5, 3], shade(wood, 0.7), 1); // the grip
    for (const dx of [-2, 3]) box("staff", [x + dx, 18, top + 12], [2, 3, 5], "#e8c547", 1);
    box("staff", [x - 2, 18, top + 11], [7, 3, 2], "#e8c547", 1);
  }
  if (part("orb")) box("orb", [armX.l - 6, 15, top + 14], [9, 9, 9], colour("orb"), 4);
  if (part("tool")) (MORE_KINDS.includes(kindOf("tool")) ? moreTool : castTool)(kindOf("tool"), me);
  if (part("sword") && blade) castSword(kindOf("sword") === "samurai" ? "ninja" : kindOf("sword"), me);
  else if (part("sword")) { // held out beside the hand, the broad side to the front
    const steel = colour("sword"), x = armX.r + arm + 2, z = low + 2, y = 22, gold = "#e8c547";
    box("sword", [x, y, z - 4], [4, 4, 3], gold, 1); // pommel
    box("sword", [x - 3, y, z - 1], [7, 4, 6], "#6e4526", 1); // grip, in the fist
    box("sword", [x - 3, y, z + 5], [10, 4, 3], gold, 1);
    box("sword", [x - 1, y + 1, z + 8], [6, 2, 20], steel);
    box("sword", [x + 1, y + 2, z + 8], [2, 2, 18], shade(steel, 1.5)); // the shine along it
    box("sword", [x, y + 1, z + 28], [4, 2, 2], steel);
    box("sword", [x + 1, y + 1, z + 30], [2, 2, 2], steel);
  }
  if (part("shield") && MORE_KINDS.includes(kindOf("shield"))) moreShield(me);
  else if (part("shield")) {
    const face = colour("shield"), x = armX.l - 2, gold = "#e8c547";
    const rows = [[12, 7, 9], [10, 3, 6], [8, 2, 4], [4, 2, 2]]; // width, height, bottom
    for (const [w, h, z] of rows) {
      box("shield", [x - w / 2 + 2, 24, low + z - 2], [w, 2, h], "#d3d9e2");
      box("shield", [x - w / 2 + 3, 25, low + z - 2 + (z === 2 ? 1 : 0)], [w - 2, 2, h - (z === 9 || z === 2 ? 1 : 0)], face);
    }
    box("shield", [x + 1, 26, low + 3], [2, 2, 10], gold);
    box("shield", [x - 2, 26, low + 8], [8, 2, 2], gold);
  }
}
