// The block look: a chunky hero with a big friendly head, drawn from the plain hero's parts.
// Recipe coordinates: x right, y front, z up. Every box is whole cells.
import { colourHex } from "./recipe-voxels.js";
import { headAndFace } from "./block-face.js";
import { headwear, back, held } from "./block-gear.js";

export const CX = 28;
const UNIT = 2; // block cells to one cell of the plain hero
const BUILDS = { 6: { wide: 16, legs: 13, torso: 12 }, 8: { wide: 20, legs: 16, torso: 15 }, 10: { wide: 24, legs: 18, torso: 17 } };
export const INK = "#252a38", WHITE = "#ffffff";

/** `by` under 1 darkens a colour, over 1 lightens it. */
export function shade(hex, by) {
  const channel = (i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  const to = by > 1 ? 255 : 0, t = Math.abs(by - 1);
  return `#${[0, 1, 2].map((i) => Math.round(channel(i) + (to - channel(i)) * t).toString(16).padStart(2, "0")).join("")}`;
}

// What the plain hero wears, how it is built, and the hand that places boxes.
function reader(hero) {
  const part = (name) => hero.parts.find((p) => p.name === name);
  const trunk = hero.parts.filter((p) => /^(torso|chest_|hips_)/.test(p.name));
  const width = trunk.length ? Math.max(...trunk.map((p) => p.at[0] + p.size[0])) - Math.min(...trunk.map((p) => p.at[0])) : 8;
  const build = BUILDS[width] || BUILDS[8];
  const boxes = [];
  const colour = (name, fallback = "main") => colourHex(part(name)?.colour ?? fallback, hero.palette);
  /** A box of part `name`. `round` rounds its edges, except on the sides listed in `flat`. */
  const box = (name, at, size, hex, round = 0, flat = []) => {
    boxes.push({ name, shape: "box", at, size, colour: hex, ...(round ? { round } : {}), ...(flat.length ? { flat } : {}) });
  };
  /** A box of the chest or hips: cut down the middle where the body is two halves. */
  const trunkBox = (where, at, size, hex, round = 0, flat = []) => {
    if (part("torso")) return box("torso", at, size, hex, round, flat);
    for (const [side, from, to, inner] of [["l", at[0], Math.min(CX, at[0] + size[0]), "+x"], ["r", Math.max(CX, at[0]), at[0] + size[0], "-x"]]) {
      if (to <= from || !part(`${where}_${side}`)) continue;
      const cut = to - from < size[0];
      box(`${where}_${side}`, [from, at[1], at[2]], [to - from, size[1], size[2]], hex, round, cut ? [...flat, inner] : flat);
    }
  };
  const top = build.legs + build.torso;
  const arm = build.wide / 2 - 2;
  const armX = { l: CX - build.wide / 2 - arm, r: CX + build.wide / 2 };
  const kind = ["knight", "wizard", "robot"].find((k) => hero.name.startsWith(k)) || "hero";
  const robot = String(part("eye_l")?.colour).startsWith("glow");
  return { hero, part, colour, box, trunkBox, boxes, build, top, arm, armX, kind, robot };
}

// Legs stand two cells apart. Trousers nobody has coloured take a deep shade of the body colour.
function legs({ part, colour, box, build, kind }) {
  const wide = build.wide / 2 - 1, thigh = Math.ceil((build.legs - 5) / 2), shin = build.legs - 5 - thigh;
  for (const [s, x] of [["l", CX - 1 - wide], ["r", CX + 1]]) {
    const body = colour(part("torso") ? "torso" : `chest_${s}`);
    const plain = (name) => String(part(name)?.colour).startsWith("dark");
    const cloth = (name) => (!plain(name) ? colour(name) : kind === "knight" ? "#566079" : kind === "robot" ? "#4b5870" : shade(body, 0.45));
    if (part(`leg_${s}`)) box(`leg_${s}`, [x, 14, 5 + shin], [wide, 10, thigh], cloth(`leg_${s}`));
    if (part(`shin_${s}`)) {
      box(`shin_${s}`, [x, 14, 5], [wide, 10, shin], cloth(`shin_${s}`));
      if (kind === "knight") box(`shin_${s}`, [x + 1, 23, 5 + shin - 3], [wide - 2, 2, 4], colour("chest_l"), 1);
    }
    if (part(`boot_${s}`)) {
      const boot = colour(`boot_${s}`);
      box(`boot_${s}`, [x, 14, 0], [wide, 12, 5], boot, 2, ["+z", "-z"]);
      box(`boot_${s}`, [x, 14, 0], [wide, 12, 1], shade(boot, 0.6));
      box(`boot_${s}`, [x, 14, 4], [wide, 12, 1], shade(boot, 1.22), 2, ["+z", "-z"]); // the turned cuff
    }
  }
}

// Upper arm, lower arm and hand share one cross section, so the arm is one straight column.
function arms({ part, colour, box, build, top, arm, armX, kind }) {
  const length = build.torso + 3, hand = build.torso < 15 ? 4 : 5, fore = hand + 1;
  const low = top - length;
  for (const s of ["l", "r"]) {
    const x = armX[s], outer = s === "l" ? x - 1 : x + arm - 3;
    if (part(`arm_${s}`)) {
      const sleeve = colour(`arm_${s}`);
      box(`arm_${s}`, [x, 14, low + hand + fore], [arm, 10, length - hand - fore], sleeve, 2, ["-z"]);
      if (kind === "knight") { // a shoulder plate with a rim
        box(`arm_${s}`, [s === "l" ? x - 1 : x, 13, top - 3], [arm + 1, 12, 5], shade(sleeve, 1.25), 2, ["-z"]);
        box(`arm_${s}`, [s === "l" ? x - 1 : x, 13, top - 4], [arm + 1, 12, 1], shade(sleeve, 0.7));
      } else if (kind === "robot") box(`arm_${s}`, [outer, 17, top - 5], [4, 4, 4], "#c3cad6", 2);
    }
    if (part(`fore_${s}`)) {
      const sleeve = colour(`fore_${s}`);
      box(`fore_${s}`, [x, 14, low + hand], [arm, 10, fore], sleeve);
      const cuff = kind === "wizard" ? colour("belt", "trim") : shade(sleeve, kind === "knight" ? 0.75 : 1.3);
      box(`fore_${s}`, [x, 14, low + hand], [arm, 10, 2], cuff);
    }
    if (part(`hand_${s}`)) {
      const skin = kind === "robot" ? INK : kind === "knight" ? "#6b4a35" : colour(`hand_${s}`); // knights wear gloves
      box(`hand_${s}`, [x, 14, low], [arm, 10, hand], skin, 2, ["+z"]);
      box(`hand_${s}`, [s === "l" ? x + arm - 2 : x, 23, low + 1], [2, 2, hand - 2], shade(skin, 0.9), 1); // the thumb
    }
  }
}

function body({ part, colour, box, trunkBox, build, top, kind }) {
  const { wide, legs: hipsAt, torso } = build, x = CX - wide / 2;
  const main = colour(part("torso") ? "torso" : "chest_l"), trim = colourHex("trim", { trim: "#e8c547" });
  trunkBox("hips", [x, 14, hipsAt], [wide, 10, 3], shade(main, 0.82));
  trunkBox("chest", [x, 14, hipsAt + 3], [wide, 10, torso - 3], main, 2, ["-z"]);
  const front = 23, mid = hipsAt + 3;
  trunkBox("chest", [x, 14, mid], [wide, 10, 2], shade(main, 0.9)); // a hem, so the chest is not one flat slab
  if (kind === "knight") {
    const red = colour("crest", "cape"), rows = [[10, 3, 6], [8, 2, 4], [6, 1, 3], [2, 1, 2]];
    for (const [w, h, z] of rows) trunkBox("chest", [CX - w / 2, front, mid + z - 1], [w, 2, h], red);
    trunkBox("chest", [CX - 1, front + 1, mid + 2], [2, 2, 6], trim);
    trunkBox("chest", [CX - 3, front + 1, mid + 5], [6, 2, 2], trim);
    trunkBox("chest", [x + 2, front - 1, top - 2], [wide - 4, 3, 2], shade(main, 1.3), 1); // gorget
  } else if (kind === "wizard") {
    trunkBox("hips", [x, 15, hipsAt - 7], [wide, 9, 7], shade(main, 0.9)); // the robe goes on down
    trunkBox("hips", [x - 1, 14, hipsAt - 7], [wide + 2, 11, 2], trim);
    trunkBox("chest", [CX - 2, front, mid], [4, 2, torso - 5], shade(main, 1.25));
    for (const [w, z] of [[2, 8], [4, 7], [6, 6], [4, 5], [2, 4]]) trunkBox("chest", [x + 3, front + 1, mid + z - 1], [w - (w > 2 ? 2 : 0), 1, 1], trim);
    trunkBox("chest", [x + 3, front - 2, top - 2], [wide - 6, 4, 2], trim, 1); // collar
  } else if (kind === "robot") {
    trunkBox("chest", [CX - 6, front, mid + 2], [12, 2, 7], "#39445a", 1);
    trunkBox("chest", [CX - 4, front + 1, mid + 5], [3, 2, 2], "#7ef0ff");
    trunkBox("chest", [CX + 1, front + 1, mid + 5], [3, 2, 2], "#ffb347");
    trunkBox("chest", [CX - 4, front + 1, mid + 3], [8, 2, 1], "#c3cad6");
    trunkBox("chest", [x + 3, front - 2, top - 1], [wide - 6, 4, 2], "#c3cad6", 1);
  } else {
    trunkBox("chest", [CX - 3, front, top - 4], [6, 2, 4], shade(main, 1.75)); // shirt under an open jacket
    for (const [s, at] of [["l", CX - 6], ["r", CX + 3]]) trunkBox("chest", [at, front, top - 2], [3, 3, 2], shade(main, 1.25), 1, [s === "l" ? "+x" : "-x"]);
    trunkBox("chest", [CX - 1, front, mid], [2, 2, torso - 7], shade(main, 0.65));
    trunkBox("chest", [x + 2, front, mid + 2], [5, 2, 4], shade(main, 0.82), 1); // pocket
    trunkBox("chest", [x + 2, front + 1, mid + 5], [5, 2, 1], trim);
  }
  if (!part("belt")) return;
  const band = String(part("belt").colour).startsWith("trim");
  const strap = band ? "#3a2c28" : colour("belt"), gold = band ? colour("belt") : trim;
  box("belt", [x - 1, 13, hipsAt + 1], [wide + 2, 12, 3], strap);
  box("belt", [CX - 3, 24, hipsAt], [6, 2, 5], gold, 1);
  box("belt", [CX - 1, 25, hipsAt + 2], [2, 2, 1], shade(gold, 0.6));
  box("belt", [x, 23, hipsAt - 2], [5, 4, 5], "#8a5a33", 1); // pouch
  box("belt", [x, 26, hipsAt + 1], [5, 2, 2], "#6e4526");
}

export function blockHero(hero) {
  const me = reader(hero);
  legs(me);
  body(me);
  arms(me);
  headAndFace(me);
  headwear(me);
  held(me);
  back(me);
  return { name: hero.name, size: [56, 48, 80], palette: {}, parts: me.boxes, unit: UNIT, source: hero };
}
