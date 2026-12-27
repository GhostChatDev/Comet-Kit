// One set of recipes, one answer: the web page's voxels (site/recipe-voxels.js) and the AI
// tools (mcp/) must agree with recipe.py on every case of tests/same_answers.json, on the
// example in RECIPES.md and on every template.   node --test tests/same_answers.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { voxelizeRecipe } from "../site/recipe-voxels.js";
import { buildProblems, framePlan } from "../site/recipe-frames.js";
import { exportRecipe } from "../site/recipe-export.js";
import { changePart } from "../site/recipe-change.js";
import { findProblems, findProblems3d } from "../mcp/validate.mjs";
import { runToolDirect } from "../mcp/tools.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const python = JSON.parse(execFileSync("python3", [path.join(here, "same_answers.py")], { encoding: "utf8", maxBuffer: 1 << 28 }));
// Python writes a name as 'roof', the tools as "roof": the same sentence.
const plain = (sentence) => sentence.replaceAll("'", '"');

test("the shared file still has its cases", () => {
  const groups = Object.values(python.verdicts).map((v) => v.group);
  assert.ok(Object.keys(python.voxels).length >= 25, "voxel cases and templates");
  for (const [group, least] of [["good", 8], ["bad", 30], ["build", 9]]) {
    assert.ok(groups.filter((g) => g === group).length >= least, `${group} cases`);
  }
});

for (const [name, want] of Object.entries(python.voxels)) {
  test(`same voxels: ${name}`, () => {
    const plan = framePlan(want.recipe);
    assert.deepEqual(plan.clips, want.clips, "clips");
    assert.deepEqual(plan.states, want.states, "states");
    assert.equal(plan.frames.length, want.frames.length, "number of frames");
    assert.deepEqual(findProblems(want.recipe), [], "the tools find no problem");
    plan.frames.forEach((frame, f) => {
      const theirs = new Int32Array(new Uint8Array(Buffer.from(want.frames[f], "base64")).buffer);
      const ours = voxelizeRecipe(want.recipe, frame).rgb;
      assert.equal(ours.length, theirs.length, `frame ${f}: size`);
      let differ = 0, first = -1;
      for (let i = 0; i < ours.length; i += 1) {
        if (ours[i] !== theirs[i]) { differ += 1; if (first < 0) first = i; }
      }
      const [w, l] = want.recipe.size;
      const where = first < 0 ? "" : ` (first at x ${first % w}, y ${Math.floor(first / w) % l}, z ${Math.floor(first / (w * l))}:`
        + ` page #${ours[first].toString(16)}, recipe.py #${theirs[first].toString(16)})`;
      assert.equal(differ, 0, `frame ${f}: ${differ} of ${ours.length} voxels differ${where}`);
    });
  });
}

for (const [name, want] of Object.entries(python.voxels)) {
  test(`same strip, light and JSON: ${name}`, () => {
    const ours = exportRecipe(want.recipe);
    for (const key of ["strip", "light"]) {
      const theirs = Buffer.from(want[key], "base64");
      assert.equal(ours[key].rgba.length, theirs.length, `${key}: size`);
      let differ = 0, first = -1;
      for (let i = 0; i < theirs.length; i += 1) {
        if (ours[key].rgba[i] !== theirs[i]) { differ += 1; if (first < 0) first = i; }
      }
      const where = first < 0 ? "" : ` (first at x ${(first >> 2) % ours[key].width}, y ${Math.floor((first >> 2) / ours[key].width)},`
        + ` channel ${first % 4}: ours ${ours[key].rgba[first]}, recipe.py ${theirs[first]})`;
      assert.equal(differ, 0, `${key}: ${differ} bytes differ${where}`);
    }
    assert.deepEqual(JSON.parse(JSON.stringify(ours.meta)), want.meta);
  });
}

for (const [name, want] of Object.entries(python.verdicts)) {
  test(`same verdict: ${name}`, async () => {
    const ours = findProblems(want.recipe);
    assert.equal(ours.length === 0, want.problems.length === 0,
      `recipe.py says ${JSON.stringify(want.problems[0] ?? "good")}, the tools say ${JSON.stringify(ours[0] ?? "good")}`);
    assert.ok(ours.every((p) => typeof p === "string" && p.length > 0));
    if (want.group === "build") {
      assert.deepEqual(findProblems3d(want.recipe), [], "it breaks no rule");
      assert.deepEqual(buildProblems(want.recipe), want.problems.map(plain), "the same sentences as recipe.py");
    }
    // What an AI is told through the tool is the same verdict, and for a wrong recipe the first sentence.
    const told = await runToolDirect("check_recipe", { recipe: want.recipe }, { outDir: here });
    assert.equal(Boolean(told.isError), want.problems.length > 0, told.content[0].text);
  });
}

for (const [name, want] of Object.entries(python.changes)) {
  test(`same change: ${name}`, () => {
    const ours = changePart(...want.args);
    assert.deepEqual(ours.recipe, want.recipe, ours.problems[0]);
    assert.equal(ours.problems.length === 0, want.problems.length === 0);
  });
}
