// Every change on every kind gives a recipe that passes the check.
import test from "node:test";
import assert from "node:assert/strict";
import { makeRecipe, KINDS, CHANGES } from "../site/smooth/wish.js";
import { checkRecipe } from "../site/smooth/rules.js";

for (const kind of KINDS) {
  test(`${kind}: each change alone, and all at once`, () => {
    for (const change of CHANGES) assert.deepEqual(checkRecipe(makeRecipe({ kind, ...change })), [], `${kind} ${JSON.stringify(change)}`);
    const all = Object.assign({}, ...CHANGES);
    assert.deepEqual(checkRecipe(makeRecipe({ kind, ...all })), [], `${kind} all`);
  });
}
