// The ideas of the create page: each is made and measured, and every line of its plan is green.   node --test tests/create_examples.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { EXAMPLES } from "../site/create/examples.js";
import { guess } from "../site/create/guess.js";
import { sayLine } from "../site/create/facts.js";
import { makeAndMeasure } from "../site/create/makers.js";

/** A game also says whether Godot opens it. Where there is no Godot that one line must say "not measured", never "right"; where there is one it must be right. */
const noGodot = Boolean(spawnSync(process.env.GODOT || "godot", ["--version"]).error), asItShould = (l) => (l.fact === "Godot errors" && noGodot ? l.ok === null : l.ok === true);

test("every example has a name of its own and its own little picture", () => {
  assert.ok(EXAMPLES.length >= 22); assert.equal(new Set(EXAMPLES.map((e) => e.id)).size, EXAMPLES.length);
  for (const { id } of EXAMPLES) assert.ok(fs.statSync(new URL(`../site/assets/create/${id}.jpg`, import.meta.url)).size > 800, `${id}: picture`);
});
for (const one of EXAMPLES) test(`${one.title}: every line of the plan is right`, async () => {
  const made = await makeAndMeasure(one.tool, await one.recipe(), one.plan);
  assert.equal(made.problem, undefined); assert.deepEqual(made.planProblems, []); assert.deepEqual(made.lines.filter((l) => !asItShould(l)).map(sayLine), []);
  assert.equal(guess(one.idea), one.tool, "without an AI the words alone find the tool");
});
