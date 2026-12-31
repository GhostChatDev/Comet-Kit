// "A ninja with a pirate hat": one thing of another ready hero, put on this one.
import { swapPart, placeOf } from "./part-swap.js";
import { heroOf, castLibrary } from "./cast.js";

// Where each thing is worn.
const PLACE = {
  hat: "headwear", helmet: "headwear", hood: "headwear", cape: "back", boots: "legs", trousers: "legs",
  sword: "held", shield: "held", staff: "held", bow: "held", head: "head", body: "body", arms: "arms",
};
const leftHand = (part) => part.at[0] < 16;

/**
 * { hero, instead } with `kind`'s `name` on `hero`, or null where that kind has none. `parts` are the
 * thing's part names (none: the whole place). `instead` names what had to leave a hand.
 */
export function borrow(hero, kind, name, parts) {
  const place = PLACE[name], donor = heroOf(kind);
  const worn = donor.parts.filter((p) => placeOf(p.name) === place && (name !== "bow" || donor.name === "archer_hero"));
  const wanted = parts ? worn.filter((p) => parts.includes(p.name)) : worn;
  if (!wanted.length) return null;
  // A hand holds one thing, so only that hand is emptied. Elsewhere the whole set comes along.
  const theirs = place === "held" ? wanted : worn;
  const keep = place === "held" ? (p) => !theirs.some((t) => t.name === p.name || leftHand(t) === leftHand(p)) : () => false;
  const out = swapPart(hero, place, "theirs", { keep, library: { ...castLibrary(), [place]: [{ id: "theirs", donor, parts: theirs }] } });
  const gone = place !== "held" ? [] : hero.parts.filter((p) => placeOf(p.name) === "held" && p.name !== "orb" && !out.parts.some((q) => q.name === p.name));
  return { hero: out, instead: gone.map((p) => (p.name !== "tool" ? p.name : hero.name === "archer_hero" ? "bow" : "tool")) };
}
