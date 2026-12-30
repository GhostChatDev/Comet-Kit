import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { checkRecipe } from "../site/smooth/rules.js";
import { makeMeshes } from "../site/smooth/skin.js";
import { openEdges, pieces } from "./smooth_helpers.mjs";

for (const name of ["dragon", "cat", "knight"]) {
  test(`${name}: sound meshes at the game size, standing on the ground`, () => {
    const recipe = JSON.parse(fs.readFileSync(new URL(`../site/smooth/samples/${name}.json`, import.meta.url), "utf8"));
    assert.deepEqual(checkRecipe(recipe), []);
    const made = makeMeshes(recipe, { triangles: 20000 });
    assert.ok(made.triangles <= 20000, `${made.triangles} triangles`);
    assert.ok(made.triangles > 15000, `${made.triangles} triangles`);
    let low = Infinity;
    for (const mesh of made.meshes) {
      assert.equal(openEdges(mesh.indices), 0, mesh.name);
      const total = mesh.indices.length / 3;
      assert.ok(total > 0, mesh.name);
      for (const n of pieces(mesh.indices, mesh.positions.length / 3)) assert.ok(n >= total * 0.01, mesh.name);
      assert.ok(mesh.positions.every(Number.isFinite) && mesh.normals.every(Number.isFinite), mesh.name);
      for (let v = 1; v < mesh.positions.length; v += 3) low = Math.min(low, mesh.positions[v]);
    }
    assert.ok(Math.abs(low) <= 0.01, `lowest point ${low}`);
  });
}
