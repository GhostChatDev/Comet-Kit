// The sample's poses: the hero maker's own hero, moved limb by limb for each thing it does.
// Run: node --test tests/sample_poses.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { POSE_NAMES, poseRecipe, poseFor } from "../site/sample-poses.js";
import { createFight, stepFight } from "../site/sample-rules.js";
import { MOVES } from "../site/sample-moves.js";
import { heroFromWords } from "../site/character-words.js";
import { findProblems } from "../site/recipe-rules.js";
import { buildProblems } from "../site/recipe-frames.js";

const HEROES = ["blue knight with a red cape and helmet", "big purple robot", "tiny wizard with a big staff", ""];

test("every pose of every kind of hero is a recipe the kit accepts", () => {
  for (const words of HEROES) {
    for (const name of POSE_NAMES) {
      const recipe = poseRecipe(heroFromWords(words), name);
      assert.deepEqual(findProblems(recipe), [], `${words}: ${name}`);
      assert.deepEqual(buildProblems(recipe), [], `${words}: ${name}`);
      assert.equal(recipe.parts.length, heroFromWords(words).parts.length, "no part is lost or added");
    }
  }
});

test("a strike reaches forward, and the foe's wind-up is raised high", () => {
  const base = heroFromWords("knight");
  const front = (name) => Math.max(...poseRecipe(base, name).parts.filter((p) => p.name === "hand_r").map((p) => p.at[1] + p.size[1]));
  const top = (name) => Math.max(...poseRecipe(base, name).parts.filter((p) => p.name === "hand_r").map((p) => p.at[2] + p.size[2]));
  assert.ok(front("jab-strike") >= front("ready") + 8);
  assert.ok(front("jab-wind") < front("ready"));
  assert.ok(top("swing-wind") >= top("ready") + 15);
});

test("the pose follows the fight: wind-up, strike, recovery, walking", () => {
  let state = createFight(1);
  assert.equal(poseFor(state, "hero"), "ready");
  const seen = [];
  state = stepFight(state, { jab: true }).state;
  for (let i = 0; i < MOVES.jab.windup + MOVES.jab.active + MOVES.jab.recover; i += 1) {
    seen.push(poseFor(state, "hero"));
    state = stepFight(state, {}).state;
  }
  assert.deepEqual([...new Set(seen)], ["jab-wind", "jab-strike", "jab-back", "ready"]);
  assert.match(poseFor(state, "hero", 1), /^walk[0-7]$/);
});

test("walking frames follow the ground covered, so feet do not slide", () => {
  const state = createFight(1);
  const at = (voxels) => poseFor(state, "hero", 1, voxels);
  assert.deepEqual([0, 1, 2, 3, 4, 12, -1].map(at), ["walk0", "walk0", "walk1", "walk2", "walk3", "walk0", "walk7"]);
});

test("the raised guard stays in the picture for a moment after it has blocked", () => {
  const state = createFight(1);
  Object.assign(state.foe, { act: "reel", t: 3, length: 60 });
  assert.equal(poseFor(state, "hero"), "guard");
  assert.match(poseFor(state, "hero", 1), /^walk/);
  state.foe.t = 20;
  assert.equal(poseFor(state, "hero"), "ready");
});
