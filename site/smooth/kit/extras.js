// The things any character can wear and hold.
import { hat } from "./hats.js";
import { scarf, cape, glasses, backpack } from "./wear.js";
import { held, carried } from "./held.js";

export function extras(b, w, spec, body, between) {
  const has = (key) => w[key] ?? spec[key];
  const { head } = body;
  const style = w.hat ?? (w.crown === undefined ? spec.hat : undefined);
  if (w.crown ?? (w.hat ? false : spec.crown)) hat(b, "crown", head, between, body.eye);
  else if (style) hat(b, style, head, between, body.eye);
  // What a kind wears of itself gives way to what is asked to be worn.
  const dressed = ["hat", "crown", "backpack", "cape", "glasses"].some((key) => w[key]);
  if ((w.scarf ?? (dressed ? false : spec.scarf)) && body.neck) scarf(b, { ...body.neck, k: body.k, bell: spec.bell && w.scarf === undefined });
  if (has("cape") && !body.fourLegs) cape(b, { y: body.wingY + 0.15 * body.k, low: body.capeLow, k: body.k });
  if (has("glasses") && body.eye) glasses(b, body.eye, head);
  else if (has("glasses")) glassesOn(b, head);
  if (has("backpack")) {
    if (body.fourLegs) saddle(b, body);
    else backpack(b, { y: body.packY, k: body.k, straps: !body.bareStraps });
  }
  const things = Object.fromEntries(["sword", "cutlass", "staff", "fork", "wand", "shield", "bow"].map((key) => [key, has(key)]));
  // What is asked for takes the hand before what the kind brings.
  if (w.staff || w.bow) Object.assign(things, { cutlass: false, fork: false, wand: false, ...(w.staff && !w.sword ? { sword: false } : {}), ...(w.bow && !w.shield ? { shield: false } : {}) });
  // "No sword" is no blade of any sort.
  if (w.sword === false) things.cutlass = false;
  if (w.wand && !w.sword) Object.assign(things, { sword: false, cutlass: false, fork: false, staff: false });
  if (w.sword) Object.assign(things, { fork: false, wand: false, cutlass: false });
  if (body.fourLegs) carried(b, things, body);
  else {
    const person = b.recipe.plan === "person";
    b.afloat = !!body.afloat;
    held(b, things, body.hands, person ? 1 : 0.85, body.poleTop ?? head.at[1] + head.ry * 0.75, body.lean ?? (person ? 0 : 0.42));
    b.afloat = false;
  }
}

/** The eyes of a person are known by the recipe: glasses go over those. */
function glassesOn(b, head) {
  const [eye] = b.recipe.eyes;
  if (eye) glasses(b, { x: Math.abs(eye.at[0]), y: eye.at[1], z: eye.at[2], r: eye.r, one: !eye.mirror && eye.at[0] === 0 }, head);
}

/** Two bags over the sides of an animal on four legs. */
function saddle(b, body) {
  b.mesh("pack", { look: "soft", fine: 1.4 });
  const [, y, z] = body.torso.at;
  const x = b.hit([3, y, z], [-1, 0, 0])?.[0] ?? 0.3;
  b.part("bag", "box", { at: [x + 0.04, y - 0.03, z], size: [0.1, 0.16, 0.19], round: 0.08 }, "pack", { mesh: "pack", mirror: true, bone: "chest" });
  b.curve("saddle strap", [[x, y + 0.08, z], [x * 0.7, b.top(x * 0.7, z, y + 0.3) + 0.015, z], [0, b.top(0, z, y + 0.3) + 0.015, z]], [0.05, 0.05, 0.05], "pack deep", { mesh: "pack", mirror: true, bone: "chest" });
}
