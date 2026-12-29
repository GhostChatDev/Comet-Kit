// Shoulders and hips turn opposite ways as the hero walks; the head stays steady.
// Run: node --test tests/twist.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { walkRecipe } from "../site/character-walk.js";
import { heroFromWords } from "../site/character-words.js";

test("chest turns against hips, smoothly, and the head does not turn", () => {
  const base = heroFromWords("girl with a cape");
  const recipe = walkRecipe(base);
  const forward = (i, name) => recipe.parts.find((p) => p.name === name && p.in[0] === `walk${i}`).at[1]
    - base.parts.find((p) => p.name === name).at[1];
  const hips = [];
  for (let i = 0; i < 8; i += 1) {
    const hip = forward(i, "hips_l") - forward(i, "hips_r");
    const chest = forward(i, "chest_l") - forward(i, "chest_r");
    assert.equal(chest + hip, 0, `frame ${i}: chest and hips are opposite`);
    const strideTwist = forward(i, "hips_l") - forward(i, "hips_r");
    assert.ok(Math.abs(strideTwist) <= 2, `frame ${i}: torso turn stays small`);
    assert.equal(forward(i, "head"), 0, `frame ${i}: head steady`);
    hips.push(strideTwist);
  }
  assert.deepEqual(hips, [0, 2, 2, 2, 0, -2, -2, -2]);
  hips.forEach((v, i) => assert.ok(Math.abs(hips[(i + 1) % 8] - v) <= 2, `no snap after frame ${i}`));
});
