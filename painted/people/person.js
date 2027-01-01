// A recipe becomes a painted person: the bones, the colours and the pieces from back to front.
import { lerp } from "./brush.js";
import { readRecipe } from "./recipe.js";
import { palette } from "./tones.js";
import { bones, GROUND } from "./bones.js";
import { leg, arm, freeHand, freeGrip, holdPalm, holdFingers } from "./limbs.js";
import { body, clothes, tails, shoulders } from "./clothes.js";
import { head, face } from "./face.js";
import { backHair, frontHair, beard } from "./hair.js";
import { hat, hatBack } from "./hats.js";
import { item, holdOf, ITEMS } from "./items.js";
import { poseAt, boardOf } from "./moves.js";

// `clip` and `t` (0 to 1): a moment of a move (moves.js); without them as the recipe stands.
export function person(recipe, clip, t) {
  const r = typeof recipe === "string" ? readRecipe(recipe) : recipe, J0 = bones(r, holdOf(r));
  const pal = palette({ skin: r.skin.colour, hair: r.hair.colour, beard: r.beard.colour || r.hair.colour, top: r.top.colour, legs: r.legs.colour, apron: r.apron.colour || "#e6d3a8", belt: r.belt.colour || "#6e3a2c",
    scarf: r.scarf.colour || "#b8433c", hat: r.hat.colour || r.top.colour, shoes: r.shoes.colour, wood: "#9a6238", metal: "#8d9bb8", gold: "#e6a838", bread: "#d08a3e" });
  const w = J0.far.wrist, turn = J0.angle = ITEMS[r.item.style]?.angle || 0; J0.palm = 36 * lerp(1, .74, J0.young); J0.grip = [w[0] + J0.palm * Math.cos(turn), w[1] + J0.palm * Math.sin(turn) - 2];
  const J = poseAt(J0, r, clip, t), angle = J.angle, b = { r, J, J0, pal }, pieces = {
    "back hair": (c) => { c.save(); hatBack(c, b); c.restore(); backHair(c, b); }, tails: r.scarf.style === "tails" && ((c) => tails(c, b)),
    "far leg": (c) => leg(c, b, "farLeg", true), "near leg": (c) => leg(c, b, "nearLeg", false), body: (c) => body(c, b), clothes: (c) => clothes(c, b),
    "far arm": (c) => arm(c, b, "far", true), "near arm": (c) => arm(c, b, "near", false), hands: (c) => { holdPalm(c, b, angle); freeHand(c, b); },
    shoulders: r.scarf.on && ((c) => shoulders(c, b)), head: (c) => head(c, b), beard: r.beard.on && ((c) => beard(c, b)), face: (c) => face(c, b), hair: r.hair.style !== "none" && r.hat.style !== "hood" && ((c) => frontHair(c, b)),
    hat: r.hat.on && ((c) => hat(c, b)), item: (r.item.on || r.other.style === "basket") && ((c) => item(c, b)), grip: (c) => { holdFingers(c, b, angle); freeGrip(c, b); },
  };
  const list = Object.entries(pieces).filter(([, draw]) => draw).map(([name, draw]) => ({ name, draw }));
  if (J.behind) list.unshift(...list.splice(list.findIndex((p) => p.name === "item"), 1));       // swung back, the thing is behind the head
  const [x, y] = J0.chin, near = 150 * J.head / 1.08;
  return { name: `${r.who}/${r.seed}`, recipe: r, bones: J, at: boardOf(clip), ground: GROUND, face: [x - near + 4, y - near * 2 + 25, near * 2, near * 2.28], pieces: list };
}
