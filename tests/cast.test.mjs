// The eight ready heroes. node --test tests/cast.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { CAST, KINDS, heroOf, castLibrary } from "../site/cast.js";
import { dress } from "../site/looks.js";
import { buildLook } from "../site/look-build.js";
import { swapPart, surprise } from "../site/part-swap.js";
import { heroFromWords } from "../site/character-words.js";
import { partNames, groupsOf } from "../site/part-groups.js";
import { findProblems } from "../site/recipe-rules.js";
import { walkRecipe } from "../site/character-walk.js";
import { loadManifold } from "../cad/shapes.mjs";
import { buildParts } from "../cad/build.mjs";

const M = await loadManifold();
const NAMES = ["knight", "wizard", "robot", "adventurer", "archer", "ninja", "farmer", "pirate"];
const shape = (recipe, names) => JSON.stringify(recipe.parts.filter((p) => !names || names.includes(p.name)).map((p) => [p.at, p.size, p.colour]));
const HATS = ["helm", "crest", "brim", "hat_top", "hair_top", "antenna", "tip"];

test("eight heroes are ready, each made from its own word", () => {
  assert.deepEqual(CAST.map(([, words]) => words).filter((w) => w !== "small hero"), NAMES);
  for (const name of NAMES) assert.equal(heroOf(name).name, `${name}_hero`);
  assert.equal(heroOf("a brave ranger").name, "archer_hero");
});

test("each holds something or wears something of its own, and every one looks different", () => {
  const held = (name) => partNames(heroOf(name)).filter((n) => ["sword", "shield", "staff", "orb", "tool"].includes(n));
  for (const name of NAMES) assert.ok(held(name).length, `${name} holds nothing`);
  const seen = new Set(NAMES.map((name) => shape(dress(heroOf(name), "blocks"))));
  assert.equal(seen.size, NAMES.length);
  for (const where of [["head", "eye_l", "eye_r", "mouth"], HATS, ["chest_l", "chest_r"], ["tool", "sword", "staff"]]) {
    const drawn = NAMES.map((name) => shape(dress(heroOf(name), "blocks"), where));
    assert.ok(new Set(drawn).size >= (where.includes("tool") ? 6 : 7), `${where}: ${new Set(drawn).size} different`);
  }
});

test("words for colour and size still work", () => {
  const chest = (words) => heroOf(words).parts.find((p) => p.name === "chest_l");
  const hex = (words) => heroOf(words).palette[chest(words).colour];
  assert.equal(hex("blue ninja"), "#3f6fa8");
  assert.notEqual(hex("ninja"), "#3f6fa8");
  assert.ok(chest("big pirate").size[0] > chest("small pirate").size[0]);
});

test("every ready hero is a good recipe that walks, keeps its names in blocks and builds closed", () => {
  for (const name of NAMES) {
    const hero = heroOf(name);
    assert.deepEqual(findProblems(hero), [], name);
    const walk = walkRecipe(hero);
    for (const state of walk.states) {
      const { states: _states, ...one } = walk;
      assert.deepEqual(findProblems({ ...one, parts: walk.parts.filter((p) => p.in.includes(state)).map(({ in: _in, ...p }) => p) }), [], `${name} ${state}`);
    }
    const drawn = dress(hero, "blocks");
    assert.deepEqual([...partNames(drawn)].sort(), [...partNames(hero)].sort(), name);
    for (const p of drawn.parts) assert.ok([...p.at, ...p.size].every(Number.isInteger) && p.at[2] >= 0, `${name}: ${p.name} ${p.at}`);
    const parts = buildLook(M, drawn, buildParts);
    for (const p of parts) assert.equal(p.solid.status(), "NoError", `${name} ${p.name}`);
    parts.forEach((p) => p.solid.delete());
    assert.ok(groupsOf(hero, "balanced").some((g) => g.label === "Held item"), name);
  }
});

test("a swapped hat or tool keeps whose it was", () => {
  const library = castLibrary();
  const mixed = swapPart(swapPart(heroOf("pirate"), "headwear", "archer", { library }), "held", "farmer", { library });
  const drawn = dress(mixed, "blocks");
  assert.equal(shape(drawn, ["tool"]), shape(dress(heroOf("farmer"), "blocks"), ["tool"]));
  assert.notEqual(shape(drawn, ["hat_top"]), shape(dress(heroOf("pirate"), "blocks"), ["hat_top"]));
  assert.equal(drawn.parts.filter((p) => p.name === "hat_top").length, dress(heroOf("archer"), "blocks").parts.filter((p) => p.name === "hat_top").length);
  for (let seed = 1; seed <= 30; seed += 1) {
    const hero = surprise(seed, { library });
    assert.deepEqual([...partNames(dress(hero, "blocks"))].sort(), [...partNames(hero)].sort(), `seed ${seed}`);
  }
});

test("an older hero with no mark is still drawn by its name", () => {
  const old = heroFromWords("knight");
  assert.equal(shape(dress(old, "blocks"), ["chest_l"]), shape(dress(heroOf("knight"), "blocks"), ["chest_l"]));
});

test("the list of kinds only ever grows, so saved heroes keep their clothes", () => {
  assert.deepEqual(KINDS, ["hero", "knight", "wizard", "robot", "adventurer", "archer", "ninja", "farmer", "pirate"]);
});

test("a closed happy eye is one arch, not three dots that read as a cross", () => {
  for (const [who, name] of [["farmer", "eye_l"], ["farmer", "eye_r"], ["archer", "eye_r"]]) {
    const eye = dress(heroOf(who), "blocks").parts.filter((p) => p.name === name && p.at[2] < dress(heroOf(who), "blocks").size[2]);
    const widest = Math.max(...eye.filter((p) => p.colour === heroOf(who).palette[heroOf(who).parts.find((q) => q.name === name).colour]).map((p) => p.size[0]));
    assert.ok(widest >= 3, `${who} ${name}: the top of the arch is one bar (${widest})`);
  }
});
