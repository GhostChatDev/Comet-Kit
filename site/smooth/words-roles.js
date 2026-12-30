// A trade and the one who plies it, and how far off a long word may be and still be read.
import { ROLES, COLOURS } from "./words-list.js";

const PEOPLE = [...Object.keys(ROLES), "kid"];

/** What to do with a second kind word. False: it has no place, and is said to be left out. */
export function secondKind(wish, trade, name, more, beside) {
  if (name === wish.kind) { Object.assign(wish, more); return true; }
  // "A dragon cub": the young one's word says the age, not another animal.
  if (more.age && beside) { wish.age = more.age; return true; }
  if (!beside) return false;
  const person = (k) => PEOPLE.includes(k);
  if (ROLES[name] && !person(wish.kind)) { trade.kinds.push(name); Object.assign(wish, more); return true; }
  if (ROLES[wish.kind] && !ROLES[name]) {
    // The first word was the trade after all: the second is who it is, unless that is only a child.
    if (name !== "kid") { trade.kinds.push(wish.kind); wish.kind = name; }
    Object.assign(wish, more);
    return true;
  }
  if (wish.kind === "kid" && ROLES[name]) { wish.kind = name; return true; }
  return false;
}

/** What the trades bring, only where the sentence itself has said nothing. */
export function dressed(wish, trade) {
  for (const name of trade.kinds) {
    for (const [key, value] of Object.entries(ROLES[name])) {
      if (key === "shield" && wish.bow) continue;
      if (key === "hat" && wish.crown) continue;
      wish[key] ??= value;
    }
    if (name === "princess") wish.colours.main ??= COLOURS.get("pink");
  }
}

/** Two letters off, only for long words that begin alike: "astronot". */
export function slip(word, known) {
  if (word.length < 7 || known.length < 7 || word.slice(0, 4) !== known.slice(0, 4) || Math.abs(word.length - known.length) > 2) return false;
  let row = [...Array(known.length + 1).keys()];
  for (let i = 1; i <= word.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= known.length; j += 1) next.push(Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (word[i - 1] === known[j - 1] ? 0 : 1)));
    row = next;
  }
  return row[known.length] <= 2;
}
