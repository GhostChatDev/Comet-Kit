// The block look's head: a big face with a shine in each eye, and a mood for each kind of hero.
import { CX, INK, WHITE, shade } from "./block-hero.js";
import { MORE_KINDS } from "./block-kinds.js";
import { moreFace } from "./block-more.js";

const FRONT = 25; // face details start one cell inside the head, so they stand one cell proud

export function headAndFace(me) {
  const { part, colour, box, top, kindOf, robot } = me;
  if (!part("head")) return;
  const kind = kindOf("head");
  // The plain knight's skin is silver, like its armour; with big blocks the face wants to be a face.
  const skin = kind === "knight" && colour("head") === "#d9dee6" ? "#f0c69a" : colour("head"), z = top;
  box("head", [CX - 8, 12, z], [16, 14, 14], skin, 3);
  if (robot) {
    box("head", [CX - 7, FRONT - 1, z + 3], [14, 3, 8], INK, 1);
    box("head", [CX - 4, FRONT, z + 1], [8, 2, 1], shade(skin, 0.6));
    for (const [s, x] of [["l", CX - 9], ["r", CX + 7]]) {
      box("head", [x, 16, z + 4], [2, 6, 6], shade(skin, 0.7), 1, [s === "l" ? "+x" : "-x"]);
    }
  }
  for (const [s, x] of [["l", CX - 6], ["r", CX + 3]]) {
    if (!part(`eye_${s}`)) continue;
    if (robot) { box(`eye_${s}`, [x, FRONT + 1, z + 5], [3, 2, 4], colour(`eye_${s}`)); continue; }
    const dark = colour(`eye_${s}`);
    if (kind === "farmer" || (kind === "archer" && s === "r")) { // happy, or winking
      box(`eye_${s}`, [x, FRONT, z + 7], [3, 2, 1], dark); // one arch: a bar with its ends turned down
      for (const end of [x - 1, x + 3]) box(`eye_${s}`, [end, FRONT, z + 6], [1, 2, 1], dark);
    } else if (kind === "pirate" && s === "l") { // an eye patch and its strap
      box(`eye_${s}`, [x - 1, FRONT, z + 4], [5, 3, 5], INK, 1);
      box(`eye_${s}`, [CX - 8, FRONT, z + 9], [16, 2, 1], INK);
    } else {
      box(`eye_${s}`, [x, FRONT, z + 4], [3, 2, kind === "ninja" ? 3 : 5], dark);
      box(`eye_${s}`, [s === "l" ? x : x + 1, FRONT + 1, z + (kind === "ninja" ? 5 : 7)], [2, 2, 2], WHITE);
    }
    // Brows carry the mood: a knight means business, a wizard is wise, a hero is glad.
    const brow = ["wizard", "grandpa", "grandma"].includes(kind) ? "#e9e6df" : "#4a2f1f";
    const inner = s === "l" ? x + 1 : x;
    if (kind === "knight") box(`eye_${s}`, [inner, FRONT, z + 9], [2, 2, 1], brow);
    else if (kind === "ninja") { // brows that meet low: all business
      box(`eye_${s}`, [s === "l" ? x + 2 : x, FRONT + 1, z + 7], [1, 2, 1], INK);
      box(`eye_${s}`, [s === "l" ? x : x + 1, FRONT + 1, z + 8], [2, 2, 1], INK);
    } else if (kind !== "pirate" || s === "r") box(`eye_${s}`, [x, FRONT, z + 10], [3, 2, 1], brow);
    box(`eye_${s}`, [s === "l" ? CX - 7 : CX + 5, FRONT - 1, z + 2], [2, 2, 1], shade("#e8767a", 1.15)); // a rosy cheek
  }
  if (robot) return;
  if (MORE_KINDS.includes(kind)) moreFace(kind, me);
  const lips = part("mouth") ? colour("mouth") : "#8a3f38", name = part("mouth") ? "mouth" : "head";
  if (kind === "ninja") return; // the mask covers it
  if (kind === "knight") box(name, [CX - 2, FRONT, z + 2], [4, 2, 1], lips);
  else if (kind === "adventurer" || kind === "farmer") { // a wide open grin
    box(name, [CX - 3, FRONT, z + 1], [6, 2, 3], shade(lips, 0.7));
    box(name, [CX - 3, FRONT + 1, z + 3], [6, 1, 1], WHITE);
    box(name, [CX - 2, FRONT + 1, z + 1], [4, 1, 1], "#e8767a");
  } else if (kind === "pirate") { // a crooked smile over a short beard
    box(name, [CX - 2, FRONT, z + 2], [4, 2, 1], lips);
    box(name, [CX + 2, FRONT, z + 3], [1, 2, 1], lips);
    box(name, [CX - 7, FRONT - 1, z], [14, 2, 2], "#4a2f1f");
    box(name, [CX - 3, FRONT, z - 2], [6, 3, 2], "#4a2f1f", 1);
  } else {
    box(name, [CX - 2, FRONT, z + 1], [4, 2, 1], lips);
    for (const x of [CX - 3, CX + 2]) box(name, [x, FRONT, z + 2], [1, 2, 1], lips);
  }
  if (kind !== "wizard" || !part("mouth")) return;
  // A beard in steps, ever narrower, with a two-part moustache on top of it.
  const beard = "#e4e0d6";
  for (const [w, h, low, deep, tone] of [[14, 3, -2, 3, 1], [12, 2, -4, 4, 0.95], [8, 2, -6, 4, 1], [4, 2, -8, 3, 0.95]]) {
    box("mouth", [CX - w / 2, FRONT - 1, z + low], [w, deep, h], shade(beard, tone));
  }
  for (const x of [-8, 6]) box("mouth", [CX + x, FRONT - 2, z - 1], [2, 3, 6], shade(beard, 0.92), 1); // whiskers
  box("mouth", [CX - 6, FRONT + 1, z + 1], [5, 2, 2], WHITE);
  box("mouth", [CX + 1, FRONT + 1, z + 1], [5, 2, 2], WHITE);
  box("mouth", [CX - 2, FRONT + 2, z], [4, 1, 1], lips);
}
