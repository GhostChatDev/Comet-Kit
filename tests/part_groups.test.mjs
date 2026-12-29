// The split of a hero into groups. node --test tests/part_groups.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { heroFromWords } from "../site/character-words.js";
import { groupsOf, groupsFromWords, LEVELS } from "../site/part-groups.js";
import { fixture, KINDS, PRESET_WORDS, TRUNK, isBody } from "./heroes_fixture.mjs";

const HEROES = ["knight", "wizard", "robot", "small hero", "", "robot with cape and hat", "big knight"];
const namesOf = (recipe) => [...new Set(recipe.parts.filter((p) => !p.cut).map((p) => p.name))].sort();
const spread = (groups) => groups.flatMap((g) => g.names).sort();
const labels = (groups) => groups.map((g) => g.label);
const find = (groups, label) => groups.find((g) => g.label === label)?.names;

test("every part lands in exactly one group, at every level, for every hero", () => {
  assert.deepEqual(LEVELS, ["simple", "balanced", "detailed"]);
  for (const words of HEROES) for (const level of LEVELS) {
    const recipe = heroFromWords(words);
    const groups = groupsOf(recipe, level);
    assert.deepEqual(spread(groups), namesOf(recipe), `${words} ${level}`);
    assert.equal(new Set(groups.map((g) => g.id)).size, groups.length);
    for (const g of groups) assert.ok(g.names.length, `${g.label} is not empty`);
  }
});

test("Simple, Balanced and Detailed have their own groups", () => {
  const knight = heroFromWords("knight");
  assert.deepEqual(labels(groupsOf(knight, "simple")), ["Head", "Body", "Arms", "Legs", "Gear"]);
  const balanced = groupsOf(knight, "balanced");
  assert.deepEqual(labels(balanced), ["Head", "Headwear", "Body", "Left arm", "Right arm", "Left leg", "Right leg", "Cape or hair"]);
  assert.deepEqual(find(balanced, "Headwear"), ["helm", "crest"]);
  assert.deepEqual(find(balanced, "Left arm"), ["arm_l", "fore_l", "hand_l"]);
  assert.deepEqual(find(balanced, "Right leg"), ["leg_r", "shin_r", "boot_r"]);
  assert.deepEqual(find(groupsOf(heroFromWords("wizard"), "balanced"), "Held item"), ["staff", "orb"]);
  assert.equal(groupsOf(knight, "detailed").length, namesOf(knight).length);
});

test("an unknown part name goes to Gear and a thing that is no hero splits by name", () => {
  const recipe = heroFromWords("knight");
  recipe.parts.push({ name: "lantern", shape: "box", at: [1, 1, 1], size: [2, 2, 2], colour: "glow" });
  for (const level of ["simple", "balanced"]) assert.ok(find(groupsOf(recipe, level), "Gear").includes("lantern"), level);
  const barn = JSON.parse(fs.readFileSync(new URL("../templates/barn/recipe.json", import.meta.url)));
  for (const level of LEVELS) {
    const groups = groupsOf(barn, level);
    assert.deepEqual(spread(groups), namesOf(barn));
    assert.ok(groups.every((g) => g.names.length === 1));
  }
});

test("words name the groups, the rest is Rest, and an unknown word is said", () => {
  const knight = heroFromWords("knight");
  const a = groupsFromWords(knight, "head, hands");
  assert.deepEqual(labels(a.groups), ["Head", "Hands", "Rest"]);
  assert.deepEqual(find(a.groups, "Hands"), ["hand_l", "hand_r"]);
  assert.deepEqual(spread(a.groups), namesOf(knight));
  assert.deepEqual(a.unknown, []);
  const b = groupsFromWords(knight, "Arms and hands, wings helm_x, crest");
  assert.deepEqual(b.unknown, ["wings", "helm_x"]);
  assert.deepEqual(find(b.groups, "Arms"), ["arm_l", "fore_l", "arm_r", "fore_r"]); // hands was named too
  assert.deepEqual(find(b.groups, "Crest"), ["crest"]);
  assert.deepEqual(spread(b.groups), namesOf(knight));
  const c = groupsFromWords(heroFromWords("robot"), "cape, staff");
  assert.deepEqual(c.missing, ["cape", "staff"]);
  assert.deepEqual(labels(c.groups), ["Rest"]);
  for (const word of ["head", "hands", "arms", "legs", "boots", "body", "belt", "cape", "hat", "helmet", "staff"]) {
    assert.deepEqual(groupsFromWords(knight, word).unknown, [], word);
  }
});

test("both kinds of hero split: one body in Simple and Balanced, single pieces in Detailed", () => {
  for (const kind of KINDS) for (const words of PRESET_WORDS) {
    const recipe = fixture(kind, words), body = namesOf(recipe).filter(isBody);
    for (const level of LEVELS) assert.deepEqual(spread(groupsOf(recipe, level)), namesOf(recipe), `${kind} ${words} ${level}`);
    for (const level of ["simple", "balanced"]) {
      assert.deepEqual([...find(groupsOf(recipe, level), "Body")].sort(), body, `${kind} ${words} ${level}`);
    }
    const single = groupsOf(recipe, "detailed");
    assert.ok(single.every((g) => g.names.length === 1) && single.length === namesOf(recipe).length);
  }
});

test("the mouth belongs to the head, and the body's words work on both kinds", () => {
  const wizard = fixture("chest", "wizard");
  for (const level of ["simple", "balanced"]) assert.ok(find(groupsOf(wizard, level), "Head").includes("mouth"), level);
  assert.ok(find(groupsFromWords(wizard, "head").groups, "Head").includes("mouth"));
  for (const kind of KINDS) {
    const knight = fixture(kind, "knight"), trunk = namesOf(knight).filter((n) => TRUNK.includes(n));
    const torso = groupsFromWords(knight, "torso");
    assert.deepEqual(torso.unknown, [], kind);
    assert.deepEqual([...find(torso.groups, "Torso")].sort(), trunk, kind);
    assert.deepEqual([...find(groupsFromWords(knight, "body").groups, "Body")].sort(), [...trunk, "belt"].sort(), kind);
  }
});
