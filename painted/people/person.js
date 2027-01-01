// A recipe becomes a painted person: the bones, the colours and the pieces from back to front.
import { readRecipe } from "./recipe.js";
import { palette } from "./tones.js";
import { bones, GROUND } from "./bones.js";
import { leg, arm, freeHand, freeGrip, holdPalm, holdFingers } from "./limbs.js";
import { body, clothes, tails, shoulders } from "./clothes.js";
import { head, face } from "./face.js";
import { backHair, frontHair, beard } from "./hair.js";
import { hat, hatBack } from "./hats.js";
import { item, holdOf, ITEMS } from "./items.js";

export function person(recipe) {
  const r = typeof recipe === "string" ? readRecipe(recipe) : recipe, J = bones(r, holdOf(r)), angle = ITEMS[r.item.style]?.angle || 0;
  const pal = palette({ skin: r.skin.colour, hair: r.hair.colour, beard: r.beard.colour || r.hair.colour, top: r.top.colour, legs: r.legs.colour, apron: r.apron.colour || "#e6d3a8", belt: r.belt.colour || "#6e3a2c",
    scarf: r.scarf.colour || "#b8433c", hat: r.hat.colour || r.top.colour, shoes: r.shoes.colour, wood: "#9a6238", metal: "#8d9bb8", gold: "#e6a838", bread: "#d08a3e" });
  const w = J.far.wrist; J.grip = [w[0] + 36 * Math.cos(angle), w[1] + 36 * Math.sin(angle) - 2];
  const b = { r, J, pal }, pieces = {
    "back hair": (c) => { c.save(); hatBack(c, b); c.restore(); backHair(c, b); }, tails: r.scarf.style === "tails" && ((c) => tails(c, b)),
    "far leg": (c) => leg(c, b, J.farLeg, true), "near leg": (c) => leg(c, b, J.nearLeg, false), body: (c) => body(c, b), clothes: (c) => clothes(c, b),
    "far arm": (c) => arm(c, b, J.far, true), "near arm": (c) => arm(c, b, J.near, false), hands: (c) => { holdPalm(c, b, angle); freeHand(c, b); },
    shoulders: r.scarf.on && ((c) => shoulders(c, b)), head: (c) => head(c, b), beard: r.beard.on && ((c) => beard(c, b)), face: (c) => face(c, b), hair: r.hair.style !== "none" && r.hat.style !== "hood" && ((c) => frontHair(c, b)),
    hat: r.hat.on && ((c) => hat(c, b)), item: (r.item.on || r.other.style === "basket") && ((c) => item(c, b)), grip: (c) => { holdFingers(c, b, angle); freeGrip(c, b); },
  };
  const [x, y] = J.chin, near = 150 * J.head / 1.08;
  return { name: `${r.who}/${r.seed}`, recipe: r, bones: J, at: [-20, 60, 960, 1000], ground: GROUND, face: [x - near + 4, y - near * 2 + 25, near * 2, near * 2.28], pieces: Object.entries(pieces).filter(([, draw]) => draw).map(([name, draw]) => ({ name, draw })) };
}
