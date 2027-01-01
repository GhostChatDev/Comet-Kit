// Ten more heroes of the block look: a viking, a samurai, a princess, an astronaut, a doctor, a chef, a skater,
// a police officer, a grandpa and a grandma. Their faces, clothes, hats, backs and held things.
import { CX, INK, WHITE, shade } from "./block-hero.js";

const GOLD = "#e8c547", CREAM = "#f4efe2", LEATHER = "#7a4b2b", STEEL = "#c3cad6", RED = "#c23b32", FUR = "#b99a76", GREY = "#d9d6cf";
const FRONT = 25; // face details stand one cell proud of the head

/** The parts of the face that are this hero's own; the eyes and the mouth are drawn already. */
export function moreFace(kind, { part, colour, box, top: z }) {
  const on = (at, size, hex, round) => box("head", at, size, hex, round);
  if (kind === "viking" && part("mouth")) { // a big beard with two braids
    const beard = colour("hair_top", "hair"), red = part("hair_top") ? beard : "#b5622e", put = (at, size, by, round) => box("mouth", at, size, shade(red, by), round);
    for (const [w, h, low, deep, by] of [[16, 4, -1, 3, 0.9], [14, 3, -4, 4, 1], [10, 2, -6, 4, 0.92]]) put([CX - w / 2, FRONT - 1, z + low], [w, deep, h], by);
    for (const x of [-8, 6]) put([CX + x, FRONT - 4, z - 1], [2, 5, 9], 0.9, 1);
    for (const x of [-4, 1]) { put([CX + x, FRONT, z - 10], [3, 3, 5], 1.12, 1); box("mouth", [CX + x, FRONT, z - 8], [3, 4, 1], GOLD); }
    for (const x of [-6, 1]) put([CX + x, FRONT + 1, z + 2], [5, 2, 2], 1.2, 1);
    box("mouth", [CX - 2, FRONT + 2, z + 1], [4, 1, 1], "#8a3f38");
  } else if (kind === "grandpa" || kind === "grandma") { // round glasses, and years of smiling
    const rim = kind === "grandpa" ? "#3a3f4d" : "#b0486a";
    for (const x of [-7, 2]) for (const [dx, dz, w, h] of [[0, 3, 5, 1], [0, 9, 5, 1], [0, 3, 1, 7], [4, 3, 1, 7]]) on([CX + x + dx, FRONT + 1, z + dz], [w, 2, h], rim);
    on([CX - 2, FRONT, z + 7], [4, 2, 1], rim);
    if (kind === "grandpa") for (const x of [-5, 1]) box(part("mouth") ? "mouth" : "head", [CX + x, FRONT + 1, z + 2], [4, 2, 2], GREY, 1);
  } else if (kind === "doctor") {
    on([CX - 7, FRONT - 1, z - 1], [14, 3, 4], "#9fd3da", 1); // a mask
    for (const dz of [0, 1]) on([CX - 5, FRONT + 1, z + dz * 2 - 1], [10, 1, 1], "#7fbcc5");
  } else if (kind === "chef" && part("mouth")) { // a curled moustache
    for (const [x, w] of [[-5, 4], [1, 4]]) box("mouth", [CX + x, FRONT + 1, z + 3], [w, 2, 1], "#3a2a22");
    for (const x of [-6, 5]) box("mouth", [CX + x, FRONT + 1, z + 4], [1, 2, 2], "#3a2a22");
  } else if (kind === "samurai") on([CX - 1, FRONT, z - 1], [2, 2, 2], INK); // a small beard
  else if (kind === "police") for (const x of [-7, 2]) on([CX + x, FRONT + 1, z + 5], [5, 2, 4], "#1d2230", 1); // dark glasses
  if (kind === "police") on([CX - 2, FRONT + 1, z + 7], [4, 1, 1], "#1d2230");
}

/** The chest. `on` lays a box on it, `pair` one on both sides of the middle, `vee` an open collar. */
export function moreClothes(kind, { trunkBox, build, top }, main, { on, pair, vee }) {
  const { wide, legs, torso } = build, x = CX - wide / 2, mid = legs + 3, F = 23;
  const skirt = (long, out, hex, hem) => {
    const ring = (o, low, high, tone) => { // four walls, so the legs stay whole inside and can walk
      const w = wide + o * 2, d = 10 + o * 2;
      for (const y of [14 - o, 24 + o - 2]) trunkBox("hips", [x - o, y, low], [w, 2, high], tone);
      for (const at of [x - o, x + wide + o - 2]) trunkBox("hips", [at, 16 - o, low], [2, d - 4, high], tone);
    };
    ring(out, legs - long, long + 1, hex);
    ring(out + 1, legs - long, 2, hem);
  };
  if (kind === "viking") {
    for (let i = 0; i < 3; i += 1) pair(1, mid + 1 + i * 4, wide / 2 - 3, 1, shade(main, 0.7)); // sewn hide
    for (let i = 0; i * 2 < torso - 4; i += 1) on([x + 2 + i * 2, F + 1, mid + i * 2], [4, 1, 2], LEATHER); // baldric
    on([x - 1, 13, top - 4], [wide + 2, 13, 5], FUR, 2);
    for (const dx of [2, 7, 12]) on([x + dx, F + 2, top - 6], [3, 2, 3], shade(FUR, 0.85), 1);
    on([CX - 2, F + 3, top - 4], [4, 1, 3], GOLD, 1);
  } else if (kind === "samurai") {
    for (let i = 0; i * 3 < torso - 4; i += 1) { // rows of laced plates
      on([x + 1, F, mid + i * 3], [wide - 2, 2, 2], shade(main, 1 + (i % 2) * 0.18));
      for (let c = 0; c < 4; c += 1) on([x + 3 + c * 4, F + 1, mid + i * 3], [1, 1, 2], GOLD);
    }
    on([x + 3, F - 1, top - 2], [wide - 6, 4, 2], CREAM, 1);
    for (const dx of [0, wide / 2 - 2, wide - 5]) trunkBox("hips", [x + dx, 22, legs - 6], [5, 3, 7], shade(main, 0.85)); // skirt plates
    for (const dx of [0, wide / 2 - 2, wide - 5]) trunkBox("hips", [x + dx, 23, legs - 6], [5, 3, 1], GOLD);
  } else if (kind === "princess") {
    skirt(8, 1, main, GOLD);
    trunkBox("hips", [CX - 4, 23, legs - 7], [8, 3, 7], shade(main, 1.45));
    on([CX - 4, F, mid], [8, 2, torso - 6], shade(main, 1.45));
    for (let i = 0; i < 3; i += 1) on([CX - 1, F + 1, mid + 1 + i * 2], [2, 1, 1], GOLD);
    on([x + 1, F - 1, top - 3], [wide - 2, 3, 3], CREAM, 1);
    on([CX - 1, F + 1, top - 3], [2, 2, 2], "#5fd0e6", 1);
  } else if (kind === "astronaut") {
    on([CX - 6, F, mid + 2], [12, 3, 6], STEEL, 1);
    for (const [dx, hex] of [[-4, RED], [-1, GOLD], [2, "#4fc3d9"]]) on([CX + dx, F + 2, mid + 5], [2, 2, 2], hex);
    on([CX - 4, F + 2, mid + 3], [8, 2, 1], INK);
    on([x + 2, F - 2, top - 2], [wide - 4, 4, 3], STEEL, 1);
    pair(wide / 2 - 4, top - 5, 2, 2, "#3f6fa8");
  } else if (kind === "doctor") {
    skirt(4, 1, main, shade(main, 0.92));
    on([CX - 3, F, mid], [6, 2, torso - 3], "#6fb7c4");
    pair(3, mid, 2, torso - 3, shade(main, 0.88), F + 1);
    for (const [dx, dz, w, h] of [[-5, -7, 1, 7], [4, -7, 1, 5], [-5, -7, 5, 1]]) on([CX + dx, F + 2, top + dz], [w, 1, h], INK); // stethoscope
    on([CX - 1, F + 2, top - 9], [3, 1, 3], STEEL, 1);
    on([CX + 5, F + 1, mid + 4], [4, 2, 1], RED);
  } else if (kind === "chef") {
    pair(3, mid + 2, 1, 1, INK, F + 1); pair(3, mid + 5, 1, 1, INK, F + 1); pair(3, mid + 8, 1, 1, INK, F + 1);
    on([CX, F, mid], [1, 2, torso - 4], shade(main, 0.82));
    for (const [w, dz] of [[10, 0], [6, -1], [2, -3]]) on([CX - w / 2, F + 1, top - 2 + dz], [w, 2, 2], RED);
    trunkBox("hips", [x + 2, 23, legs - 7], [wide - 4, 3, 9], CREAM);
    trunkBox("hips", [CX - 4, 25, legs - 4], [8, 2, 1], shade(CREAM, 0.8));
  } else if (kind === "skater") {
    on([CX - 5, F, mid + 3], [10, 2, 5], CREAM, 1); // a star on the shirt
    for (const [dx, dz, w, h] of [[-1, 3, 2, 5], [-3, 5, 6, 1], [-2, 3, 4, 1]]) on([CX + dx, F + 1, mid + dz], [w, 2, h], GOLD);
    pair(3, top - 3, 1, 3, CREAM, F + 1);
    on([x + 2, F - 2, top - 2], [wide - 4, 4, 3], shade(main, 0.8), 1);
  } else if (kind === "police") {
    vee(CREAM, 4);
    on([CX - 1, F + 1, mid + 1], [2, 1, torso - 5], INK); // tie
    for (const [dx, dz, w, h] of [[4, 6, 4, 3], [5, 5, 2, 5]]) on([CX + dx, F + 1, mid + dz], [w, 2, h], GOLD); // badge
    on([CX - 8, F, mid + 5], [4, 2, 4], shade(main, 1.25));
    pair(wide / 2 - 4, top - 2, 4, 2, GOLD, F - 2);
    on([CX - 8, F + 1, top - 5], [2, 2, 5], INK, 1); // radio
  } else if (kind === "grandpa") {
    on([CX - 3, F, mid], [6, 2, torso - 3], CREAM);
    pair(3, mid, 2, torso - 3, shade(main, 0.8), F + 1); // an open cardigan
    for (let i = 0; i < 3; i += 1) on([CX + 3, F + 2, mid + 1 + i * 3], [1, 1, 1], GOLD);
    for (const s of [-4, 1]) on([CX + s, F + 1, top - 4], [3, 2, 3], RED, 1);
    on([CX - 1, F + 1, top - 3], [2, 2, 1], shade(RED, 0.7));
    pair(6, mid + 1, 3, 3, shade(main, 1.2));
  } else if (kind === "grandma") {
    skirt(8, 1, shade(main, 0.85), CREAM);
    trunkBox("hips", [CX - 6, 24, legs - 5], [12, 2, 6], CREAM); // apron
    on([CX - 4, F, mid], [8, 2, 5], CREAM);
    on([CX - 2, F + 1, mid + 2], [4, 1, 2], RED);
    on([x - 1, 12, top - 5], [wide + 2, 13, 5], "#c9a0c8", 2); // shawl
    for (let i = 0; i < 3; i += 1) pair(i * 3, top - 7 + i, 3, 3, "#b184b0", F);
  }
}

/** Hats and hair. `hat_top` holds them, a brim only where the hero has one. */
export function moreHat(kind, { part, colour, box, top }) {
  const z = top + 14, name = part("hat_top") ? "hat_top" : "brim", hat = colour(name);
  const put = (at, size, hex, round, flat) => box(name, at, size, hex, round, flat);
  const hair = (hex, low = 9) => { // a head of hair under a hat
    put([CX - 9, 11, z - 2], [18, 14, 3], hex, 1, ["-z"]);
    put([CX - 9, 11, z - low], [18, 4, low], hex, 1, ["+z"]);
    for (const x of [CX - 9, CX + 7]) put([x, 14, z - 7], [2, 8, 6], hex, 1);
  };
  if (kind === "viking") {
    hair("#b5622e", 13);
    put([CX - 9, 11, z - 2], [18, 16, 6], hat, 3, ["-z"]);
    put([CX - 9, 11, z - 3], [18, 16, 2], GOLD);
    put([CX - 1, 12, z + 1], [2, 14, 4], GOLD, 1);
    put([CX - 1, 26, z - 7], [2, 2, 5], GOLD);
    for (const s of [-1, 1]) for (const [dx, dz, w, h] of [[8, -2, 4, 4], [11, -1, 3, 5], [12, 3, 3, 4], [13, 6, 2, 4]]) put([s < 0 ? CX - dx - w : CX + dx, 17, z + dz], [w, 4, h], dz > 5 ? "#cdbb97" : CREAM, 1);
  } else if (kind === "samurai") {
    put([CX - 9, 11, z - 3], [18, 16, 7], hat, 3, ["-z"]);
    for (const [out, dz] of [[2, -5], [3, -8], [4, -11]]) { // the neck guard goes down in steps
      put([CX - 9 - out, 8, z + dz], [18 + out * 2, 4, 3], shade(hat, 0.85), 1);
      for (const s of [CX - 9 - out, CX + 6 + out]) put([s, 11, z + dz], [3, 9, 3], shade(hat, 0.85), 1);
    }
    put([CX - 10, 25, z - 3], [20, 4, 2], shade(hat, 0.75), 1);
    for (const [dx, dz, h] of [[2, 0, 3], [4, 2, 3], [6, 4, 4], [7, 7, 4]]) for (const at of [CX - dx - 2, CX + dx]) put([at, 26, z + dz], [2, 2, h], GOLD);
    put([CX - 2, 26, z - 1], [4, 3, 4], GOLD, 1);
  } else if (kind === "princess") {
    put([CX - 9, 11, z - 2], [18, 15, 5], hat, 3, ["-z"]);
    put([CX - 10, 9, z - 20], [20, 6, 20], hat, 2);
    for (const x of [CX - 10, CX + 7]) put([x, 13, z - 17], [3, 10, 17], shade(hat, 0.93), 1);
    for (const [x, w, drop] of [[-9, 6, 5], [-3, 4, 2], [1, 8, 3]]) put([CX + x, 25, z - drop], [w, 2, drop + 1], shade(hat, 1.12));
    put([CX - 7, 13, z + 3], [14, 12, 2], GOLD, 1);
    for (const [x, h] of [[-7, 2], [-4, 3], [-1, 5], [2, 3], [5, 2]]) put([CX + x, 24, z + 4], [2, 1, h], GOLD);
    put([CX - 1, 25, z + 5], [2, 1, 2], RED);
  } else if (kind === "astronaut") { // a big helmet, open where the glass is
    put([CX - 11, 9, z - 1], [22, 18, 5], hat, 4, ["-z"]);
    put([CX - 11, 9, z - 16], [22, 5, 15], hat, 2, ["+z"]);
    for (const x of [CX - 11, CX + 8]) put([x, 12, z - 16], [3, 15, 15], hat, 1);
    put([CX - 11, 25, z - 16], [22, 3, 2], hat, 1);
    put([CX - 8, 26, z - 2], [16, 2, 2], "#e59a3c");
    for (const x of [CX - 13, CX + 10]) put([x, 16, z - 9], [3, 6, 6], STEEL, 1);
    put([CX + 8, 14, z + 3], [2, 2, 5], STEEL); put([CX + 7, 13, z + 7], [4, 4, 3], RED, 1);
  } else if (kind === "doctor") {
    hair(hat, 11);
    put([CX - 9, 11, z - 1], [18, 16, 4], hat, 3, ["-z"]);
    for (const [x, w, drop] of [[-9, 7, 2], [-2, 6, 3], [4, 5, 4]]) put([CX + x, 25, z - drop], [w, 2, drop + 1], shade(hat, 1.15));
    put([CX - 9, 26, z - 1], [18, 2, 1], CREAM); put([CX - 3, 27, z - 2], [5, 2, 5], STEEL, 2); put([CX - 1, 28, z], [1, 1, 1], INK);
  } else if (kind === "chef") {
    hair("#3a2a22", 8);
    put([CX - 8, 12, z - 1], [16, 15, 5], hat, 1);
    put([CX - 11, 9, z + 4], [22, 20, 8], hat, 4);
    for (const x of [-6, -1, 4]) put([CX + x, 26, z], [1, 2, 4], shade(hat, 0.85));
    put([CX - 6, 13, z + 10], [12, 12, 4], shade(hat, 0.97), 2);
  } else if (kind === "skater") {
    hair("#d9b25a", 13);
    put([CX - 9, 11, z - 2], [18, 16, 6], hat, 3, ["-z"]);
    put([CX - 6, 4, z - 2], [12, 9, 2], shade(hat, 0.75), 1); // worn the wrong way round
    put([CX - 4, 26, z - 2], [8, 2, 1], CREAM); put([CX - 1, 18, z + 3], [2, 2, 2], CREAM, 1);
    for (const [x, drop] of [[-8, 4], [-4, 3], [3, 3], [6, 5]]) put([CX + x, 25, z - drop], [3, 2, 3], "#e6c477");
  } else if (kind === "police") {
    hair("#3a2a22", 8);
    put([CX - 8, 12, z - 1], [16, 15, 3], INK, 1);
    put([CX - 10, 10, z + 2], [20, 18, 4], hat, 2);
    put([CX - 7, 26, z - 2], [14, 5, 1], INK);
    for (const [dx, dz, w, h] of [[-2, 1, 4, 3], [-1, 0, 2, 5]]) put([CX + dx, 27, z + dz], [w, 2, h], GOLD);
  } else if (kind === "grandpa") { // hair only round the sides, under a flat cap
    hair(GREY, 9);
    put([CX - 9, 10, z - 1], [18, 17, 4], hat, 2, ["-z"]);
    put([CX - 8, 24, z - 1], [16, 6, 2], shade(hat, 0.8), 1);
    for (const x of [-5, 0, 5]) put([CX + x, 11, z + 2], [1, 15, 1], shade(hat, 1.25));
    put([CX - 1, 17, z + 2], [2, 2, 2], shade(hat, 0.8));
  } else { // grandma: grey hair in waves with a bun
    hair(hat, 11);
    put([CX - 9, 11, z - 2], [18, 16, 5], hat, 3, ["-z"]);
    for (const x of [-9, -5, -1, 3]) put([CX + x, 24, z - 2 - (x === -9 ? 1 : 0)], [6, 3, 4], shade(hat, x % 2 ? 1.2 : 0.95), 2);
    put([CX - 5, 12, z + 2], [10, 10, 7], shade(hat, 1.1), 3); put([CX - 5, 12, z + 3], [10, 10, 1], "#c9a0c8");
  }
}

export function moreBack(kind, { colour, box, build, top }) {
  const { wide, legs } = build, cloth = colour("cape"), put = (at, size, hex, round) => box("cape", at, size, hex, round);
  if (kind === "viking") {
    put([CX - wide / 2 - 1, 10, legs - 6], [wide + 2, 4, top - legs + 5], cloth, 1);
    for (const [dx, low] of [[-1, -9], [5, -8], [11, -10], [17, -8]]) put([CX - wide / 2 + dx, 10, legs + low], [4, 3, 5], shade(cloth, 0.85), 1);
    put([CX - wide / 2 - 2, 9, top - 3], [wide + 4, 6, 4], FUR, 2);
  } else if (kind === "samurai") { // a banner on the back
    put([CX - 1, 11, legs + 2], [2, 2, 46], LEATHER); put([CX - 1, 11, legs + 46], [11, 2, 2], LEATHER);
    put([CX + 1, 11, legs + 26], [9, 1, 20], cloth); put([CX + 3, 10, legs + 33], [5, 3, 5], CREAM, 1);
  } else if (kind === "astronaut") {
    put([CX - 9, 5, legs + 2], [18, 9, top - legs - 1], cloth, 2);
    for (const x of [CX - 7, CX + 2]) put([x, 3, legs + 1], [5, 4, top - legs - 4], shade(cloth, 0.85), 2);
    put([CX - 7, 4, top - 3], [14, 2, 1], RED);
    for (const x of [CX - 6, CX + 3]) put([x, 4, legs - 1], [3, 3, 3], "#39445a", 1);
  } else if (kind === "skater") {
    put([CX - 7, 7, legs + 3], [14, 7, top - legs - 5], cloth, 3);
    put([CX - 5, 5, legs + 4], [10, 3, 6], shade(cloth, 0.8), 1); put([CX - 5, 4, legs + 9], [10, 2, 1], GOLD);
  } else put([CX - wide / 2, 11, legs], [wide, 3, top - legs], cloth, 1);
}

export function moreTool(kind, { colour, box, build, top, arm, armX }) {
  const low = top - build.torso - 3, r = armX.r + arm, own = colour("tool"), put = (at, size, hex, round) => box("tool", at, size, hex, round);
  if (kind === "viking") { // an axe with a broad blade
    put([r, 22, low - 6], [3, 3, 30], own, 1); put([r - 1, 21, low + 18], [5, 5, 5], shade(STEEL, 0.75), 1);
    for (const [dx, dz, w, h] of [[3, 18, 3, 5], [5, 16, 3, 9], [7, 14, 2, 13]]) put([r + dx, 22, low + dz], [w, 3, h], dx === 7 ? shade(STEEL, 1.4) : STEEL);
    put([r - 1, 21, low - 6], [5, 5, 2], GOLD, 1);
  } else if (kind === "princess") {
    put([r, 23, low - 2], [2, 2, 18], own);
    for (const [dx, dz, w, h] of [[-1, 16, 4, 8], [-3, 18, 8, 4], [-2, 17, 6, 6]]) put([r + dx, 23, low + dz], [w, 2, h], GOLD);
    put([r, 24, low + 19], [2, 2, 2], WHITE);
  } else if (kind === "astronaut") {
    put([r, 23, 0], [2, 2, top + 12], STEEL); put([r + 2, 23, top + 1], [12, 1, 10], own);
    for (const z of [2, 6]) put([r + 2, 22, top + z], [12, 3, 1], WHITE); put([r + 3, 22, top + 7], [4, 3, 3], GOLD, 1);
  } else if (kind === "doctor") { // a bag with a cross
    put([r - 5, 15, low - 9], [7, 14, 9], own, 2); put([r + 1, 20, low - 7], [2, 4, 5], WHITE); put([r + 1, 21, low - 8], [2, 2, 7], WHITE);
    for (const y of [17, 24]) put([r - 3, y, low - 1], [3, 2, 3], INK); put([r - 3, 17, low + 1], [3, 9, 1], INK);
  } else if (kind === "chef") { // a frying pan with an egg
    put([r - 1, 24, low + 1], [3, 9, 3], own, 1); put([r - 5, 32, low + 1], [11, 11, 3], INK, 1);
    put([r - 3, 34, low + 3], [7, 7, 2], WHITE, 1); put([r - 1, 36, low + 4], [3, 3, 2], GOLD, 1);
  } else if (kind === "skater") { // the board under the arm
    put([r, 7, low + 1], [2, 28, 8], own, 1); put([r + 1, 9, low + 2], [2, 24, 6], shade(own, 1.35));
    for (const y of [10, 28]) for (const z of [0, 8]) put([r + 2, y, low + z], [3, 3, 3], CREAM, 1);
  } else if (kind === "police") { // a torch that shines
    put([r, 22, low], [3, 9, 3], INK, 1); put([r - 1, 30, low - 1], [5, 3, 5], STEEL, 1); put([r, 32, low], [3, 2, 3], own);
  } else if (kind === "grandpa") {
    put([r, 23, 0], [2, 2, low + 4], own); put([r, 19, low + 3], [2, 7, 2], shade(own, 0.8), 1); put([r, 23, 0], [2, 2, 2], INK);
  } else { // grandma's handbag
    put([r - 4, 16, low - 9], [6, 12, 8], own, 2); put([r + 1, 17, low - 5], [2, 10, 1], shade(own, 0.7)); put([r + 1, 21, low - 5], [2, 2, 2], GOLD);
    for (const y of [18, 24]) put([r - 2, y, low - 2], [2, 2, 4], shade(own, 0.7)); put([r - 2, 18, low + 1], [2, 8, 1], shade(own, 0.7));
  }
}

/** A viking's round shield. */
export function moreShield({ colour, box, build, top, armX }) {
  const face = colour("shield"), x = armX.l - 1, z = top - build.torso + 1, put = (at, size, hex, round) => box("shield", at, size, hex, round);
  for (const [w, h] of [[18, 10], [16, 14], [10, 18]]) put([x - w / 2, 24, z - h / 2], [w, 2, h], LEATHER);
  for (const [w, h] of [[16, 8], [14, 12], [8, 16]]) put([x - w / 2, 25, z - h / 2], [w, 2, h], face);
  put([x - 1, 26, z - 8], [2, 2, 16], CREAM); put([x - 8, 26, z - 1], [16, 2, 2], CREAM); put([x - 3, 26, z - 3], [6, 4, 6], STEEL, 2);
}
