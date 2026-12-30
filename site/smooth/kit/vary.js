// "Another one": a seed changes what was not asked for, so that two of a kind are told apart:
// the eyes, the markings, the second colour, and a person's hair. What the wish says stays.
import { seeded, shift } from "./palette.js";

const EYES = ["#2f78d0", "#4d9a34", "#b8691a", "#7a3fd0", "#c2457a", "#1f9a94"];
const HAIR = { kid: ["spiky", "short", "tail", "bun"], princess: ["long", "bun", "tail"], farmer: ["short", "tail", "bun"], pirate: ["tail", "short", "long"], knight: ["short", "spiky", "long"] };
// These carry their own marks, which stay as they are.
const MARKED = ["bee", "mushroom"];

export function vary(w, spec, person) {
  if (!w.seed) return { wish: w, spec };
  const rand = seeded(w.seed * 31 + 7), pick = (list) => list[Math.floor(rand() * list.length)];
  const wish = { ...w, colours: { ...w.colours } };
  wish.colours.eyes ??= pick(EYES);
  const turn = pick([-70, -35, 0, 45, 130]);
  const other = { ...spec, second: shift(spec.second, turn) };
  if (person) {
    if (wish.hair === undefined && HAIR[w.kind]) wish.hair = pick(HAIR[w.kind]);
  } else if (wish.stripes === undefined && wish.spots === undefined && !MARKED.includes(w.kind)) {
    const marks = pick(["kept", "spots", "stripes", "none"]);
    if (marks !== "kept") Object.assign(wish, { stripes: marks === "stripes", spots: marks === "spots" });
  }
  return { wish, spec: other };
}
