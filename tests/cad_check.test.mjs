import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadManifold } from "../cad/shapes.mjs";
import { buildParts } from "../cad/build.mjs";
import { checkPrint } from "../cad/check.mjs";

const FARM = ["barn", "carrot", "cart", "chest", "fence", "house", "pumpkin", "tree", "well", "wheat", "windmill"];

test("checkPrint: 11 farm recipes at 8 cm give no warning, each in under 2 seconds", async () => {
  const M = await loadManifold();
  for (const name of FARM) {
    const recipe = JSON.parse(readFileSync(`templates/${name}/recipe.json`, "utf8"));
    const parts = buildParts(M, recipe);
    const t0 = performance.now();
    const r = checkPrint(M, parts, { heightCm: 8 });
    const ms = performance.now() - t0;
    assert.deepEqual(r.problems, [], `${name}: ${r.problems.join(" | ")}`);
    assert.ok(ms < 2000, `${name} checkPrint took ${ms.toFixed(0)} ms (limit 2000)`);
    for (const p of parts) p.solid.delete();
  }
});

function wallRecipe(deg) {
  return {
    name: "turned-wall", size: [20, 20, 20],
    parts: [{ name: "wall", shape: "box", at: [2, 9.95, 0], size: [16, 0.1, 20], colour: "red", turn: { axis: "z", pivot: [10, 10, 0], from: deg, to: deg } }],
  };
}

test("checkPrint: a 0.6 mm wall is found straight and turned 45 degrees", async () => {
  const M = await loadManifold();
  for (const deg of [0, 45]) {
    const parts = buildParts(M, wallRecipe(deg));
    const r = checkPrint(M, parts, { heightCm: 12 });
    assert.ok(r.problems.some((s) => s.includes("only 0.6 mm thick, it will break when printed")), `deg ${deg}: ${r.problems.join(" | ")}`);
    for (const p of parts) p.solid.delete();
  }
});
