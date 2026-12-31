// Sound, on the ground, nothing floating or sunk, the same bytes each time: a part of the kinds.
import test from "node:test";
import assert from "node:assert/strict";
import { makeMeshes } from "../site/smooth/skin.js";
import { makeRecipe } from "../site/smooth/wish.js";
import { assertSound, bytes } from "./smooth_kit_checks.mjs";

for (const kind of ["princess", "farmer", "astronaut", "kid"]) {
  test(kind, () => {
    const made = assertSound(makeRecipe({ kind }), kind);
    assert.equal(bytes(makeMeshes(makeRecipe({ kind }), { triangles: 20000 })), bytes(made), kind);
  });
}
