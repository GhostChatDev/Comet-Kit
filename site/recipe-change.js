// recipe.change() in JavaScript: change the words of one named part and nothing else
// (tests/same_answers.test.mjs holds it against recipe.py).
import { findProblems, findProblems3d } from "./recipe-rules.js";

const SAFE_FOR_ALL = ["colour", "noise", "seed", "in", "glow", "shadow"];

/** The numbers of the pieces called `part`. "roof#2" is the second piece called roof. */
export function findPart(recipe, part) {
  const hash = part.lastIndexOf("#");
  const name = hash >= 0 ? part.slice(0, hash) : part;
  const nth = hash >= 0 ? part.slice(hash + 1) : "";
  const found = recipe.parts.map((p, i) => [p, i]).filter(([p]) => p.name === name).map(([, i]) => i);
  if (/^\d+$/.test(nth)) return Number(nth) > 0 ? found.slice(Number(nth) - 1, Number(nth)) : [];
  return found;
}

/**
 * { recipe, problems }: a copy of the recipe with `part` changed by the words in `changes`
 * (null takes a word away). A new size without "at" keeps the part centred on its foot.
 * With problems, recipe is null and nothing changed.
 */
export function changePart(recipe, part, changes) {
  const fail = (...problems) => ({ recipe: null, problems });
  const rules = findProblems3d(recipe);
  if (rules.length) return fail(...rules);
  if (!changes || typeof changes !== "object" || Array.isArray(changes) || !Object.keys(changes).length || "name" in changes) {
    return fail('say what to change, like {"colour": "blue"}; the name of a part stays');
  }
  const pieces = findPart(recipe, String(part));
  if (!pieces.length) {
    return fail(`there is no part "${part}": the parts are ${[...new Set(recipe.parts.map((p) => p.name))].join(", ")}`);
  }
  if (pieces.length > 1 && !Object.keys(changes).every((k) => SAFE_FOR_ALL.includes(k))) {
    return fail(`"${part}" has ${pieces.length} pieces: change the size or place of one, like "${part}#1"`);
  }
  const changed = structuredClone(recipe);
  for (const i of pieces) {
    const piece = changed.parts[i];
    const { at, size } = piece;
    for (const [key, value] of Object.entries(structuredClone(changes))) {
      if (value === null) delete piece[key];
      else piece[key] = value;
    }
    if ("size" in changes && !("at" in changes) && !findProblems3d(changed).length) {
      piece.at = [0, 1].map((k) => at[k] + Math.floor((size[k] - piece.size[k]) / 2)).concat(at[2]);
    }
  }
  const problems = findProblems(changed);
  return problems.length ? fail(...problems) : { recipe: changed, problems: [] };
}
