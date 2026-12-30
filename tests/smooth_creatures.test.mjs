// The creatures that are not built like a person: each its own frame, and what cannot be is said.
import test from "node:test";
import assert from "node:assert/strict";
import { makeRecipe, refused, KINDS } from "../site/smooth/wish.js";
import { assertSound } from "./smooth_kit_checks.mjs";

const NEW = ["frog", "penguin", "fish", "octopus", "bee", "turtle", "slime", "ghost", "mushroom", "tree spirit", "robot", "alien", "monster"];
const names = (kind) => makeRecipe({ kind }).bones.map((b) => (b.mirror ? `${b.name}*` : b.name));
const count = (kind, start) => names(kind).filter((n) => n.startsWith(start)).reduce((s, n) => s + (n.endsWith("*") ? 2 : 1), 0);

test("all of part 4 of the plan is there", () => {
  for (const kind of [...NEW, "bird"]) assert.ok(KINDS.includes(kind), kind);
  assert.equal(KINDS.length, 29);
  for (const kind of NEW) assert.equal(makeRecipe({ kind }).plan, kind.replace(" ", "-"), kind);
});

test("a fish has no legs, an octopus eight arms, a slime no limbs, a ghost no legs", () => {
  assert.equal(count("fish", "leg"), 0);
  assert.equal(count("fish", "arm"), 0);
  assert.equal(count("octopus", "arm"), 8);
  assert.equal(count("octopus", "leg"), 0);
  for (const limb of ["leg", "arm", "hand", "foot"]) assert.equal(count("slime", limb), 0, limb);
  assert.equal(count("ghost", "leg"), 0);
});

test("what makes no sense is not put on, and is said", () => {
  assert.deepEqual(refused({ kind: "fish", cape: true, scarf: true, hat: "top" }), ["scarf", "cape"]);
  assert.deepEqual(refused({ kind: "slime", legs: 1.3, backpack: true }), ["long or short legs", "backpack"]);
  assert.deepEqual(refused({ kind: "frog", legCount: 4 }), ["another count of legs"]);
  assert.deepEqual(refused({ kind: "cat", cape: true }), []);
  assert.ok(!makeRecipe({ kind: "fish", cape: true }).parts.some((p) => p.mesh === "cape"));
});

test("with no hand, a sword and a shield float beside, clear of the body", () => {
  for (const kind of ["ghost", "slime", "fish"]) {
    const recipe = makeRecipe({ kind, sword: true, shield: true });
    assert.ok(recipe.parts.some((p) => p.mesh.endsWith(" afloat")), kind);
    assertSound(recipe, kind);
  }
  assert.ok(!makeRecipe({ kind: "frog", sword: true }).parts.some((p) => p.mesh.endsWith(" afloat")));
});

test("a hat and a weapon fit the odd ones too", () => {
  for (const wish of [{ kind: "slime", hat: "wizard" }, { kind: "mushroom", hat: "top", horns: true }, { kind: "octopus", sword: true, crown: true }, { kind: "turtle", staff: true, stripes: true, spikes: true }, { kind: "tree spirit", spots: true, cape: true }]) {
    assertSound(makeRecipe(wish), JSON.stringify(wish));
  }
});

test("another seed changes more than a shade", () => {
  for (const kind of KINDS) {
    const look = (seed) => {
      const r = makeRecipe({ kind, seed });
      return JSON.stringify([r.parts.map((p) => p.id), r.paint.map((p) => [p.colour, p.shape]), r.colours.iris]);
    };
    assert.ok(new Set([1, 2, 3, 4, 5, 6].map(look)).size >= 3, kind);
  }
});

test("a face on the body keeps no strap over it, and a beard is for people", () => {
  for (const kind of ["mushroom", "monster", "frog", "tree spirit"]) assert.ok(!makeRecipe({ kind, backpack: true }).parts.some((p) => p.mesh === "straps"), kind);
  assert.deepEqual(refused({ kind: "frog", beard: true }), ["beard"]);
  assert.ok(!makeRecipe({ kind: "bird", hat: "cap" }).parts.some((p) => p.mesh === "tuft"));
});
