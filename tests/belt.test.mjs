// The belt moves with the hips, so no half of it disappears as the hero walks.
// Run: node --test tests/belt.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { walkRecipe, walkOffsets, WALK_STATES } from "../site/character-walk.js";
import { heroFromWords } from "../site/character-words.js";
import { voxelizeRecipe } from "../site/recipe-voxels.js";
import { findProblems } from "../site/recipe-rules.js";

test("the whole belt shows from the front in every walk frame", () => {
  const base = heroFromWords("green hero"); // 8 wide, x 12..19
  const recipe = walkRecipe(base);
  WALK_STATES.forEach((state, i) => {
    const { rgb, w, l } = voxelizeRecipe(recipe, { state });
    const z = 14 + walkOffsets(i).bob;
    const front = (x) => {
      for (let y = l - 1; y >= 0; y -= 1) if (rgb[z * l * w + y * w + x]) return rgb[z * l * w + y * w + x];
      return 0;
    };
    // Gold trim has more red than blue; the green body under it does not stand a chance of that.
    for (let x = 12; x < 20; x += 1) {
      const colour = front(x);
      assert.ok((colour >> 16) > 150 && (colour & 255) < 130, `${state} x ${x}: belt hidden (${colour.toString(16)})`);
    }
  });
});

test("the biggest hero still fits the recipe limit", () => {
  for (const words of ["robot knight wizard with a hat and cape", "knight wizard cape", "robot knight hair"]) {
    assert.deepEqual(findProblems(walkRecipe(heroFromWords(words))), [], words);
  }
});
