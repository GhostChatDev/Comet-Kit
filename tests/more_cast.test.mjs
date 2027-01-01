// The ten further heroes. node --test tests/more_cast.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { MORE_CAST, castLibrary, heroOf } from "../site/cast.js";
import { ALL_KINDS, KINDS, MORE_KINDS } from "../site/block-kinds.js";
import { dress } from "../site/looks.js";
import { buildLook } from "../site/look-build.js";
import { partNames } from "../site/part-groups.js";
import { swapPart } from "../site/part-swap.js";
import { findProblems } from "../site/recipe-rules.js";
import { understand } from "../site/hero-words.js";
import { loadManifold } from "../cad/shapes.mjs";
import { buildParts } from "../cad/build.mjs";

const M = await loadManifold(), NAMES = MORE_CAST.map(([, words]) => words);

test("their numbers come after the first nine, in this order", () => {
  assert.deepEqual(ALL_KINDS, [...KINDS, "viking", "samurai", "princess", "astronaut", "doctor", "chef", "skater", "police", "grandpa", "grandma"]);
  assert.deepEqual(NAMES, MORE_KINDS);
});

test("each is a good recipe, holds something, builds closed and keeps its names in blocks", () => {
  for (const name of NAMES) {
    const hero = heroOf(name), drawn = dress(hero, "blocks");
    assert.equal(hero.name, `${name}_hero`);
    assert.deepEqual(findProblems(hero), [], name);
    assert.ok(partNames(hero).some((n) => ["sword", "tool"].includes(n)), name);
    assert.deepEqual([...partNames(drawn)].sort(), [...partNames(hero)].sort(), name);
    for (const p of drawn.parts) assert.ok([...p.at, ...p.size].every(Number.isInteger) && p.at[2] >= 0 && p.size.every((v) => v > 0), `${name}: ${p.name} ${p.at} ${p.size}`);
    const parts = buildLook(M, drawn, buildParts);
    for (const p of parts) assert.equal(p.solid.status(), "NoError", `${name} ${p.name}`);
    parts.forEach((p) => p.solid.delete());
  }
});

test("every one looks different: head, chest, hat and held thing", () => {
  const shape = (name, names) => JSON.stringify(dress(heroOf(name), "blocks").parts.filter((p) => names.includes(p.name)).map((p) => [p.at, p.size, p.colour]));
  for (const where of [["hat_top"], ["chest_l", "chest_r"], ["tool", "sword"], ["head", "mouth", "eye_l"]]) assert.equal(new Set(NAMES.map((n) => shape(n, where))).size, NAMES.length, `${where}`);
});

test("each has a card with a picture, and its parts can be swapped onto others", () => {
  const html = fs.readFileSync(new URL("../site/make.html", import.meta.url), "utf8");
  for (const [label, words] of MORE_CAST) {
    assert.match(html, new RegExp(`data-preset="${words}" aria-label="${label}"`));
    assert.ok(fs.existsSync(new URL(`../site/assets/heroes/${words}.png`, import.meta.url)), words);
  }
  const mixed = dress(swapPart(heroOf("knight"), "headwear", "chef", { library: castLibrary() }), "blocks"), hat = (d) => JSON.stringify(d.parts.filter((p) => p.name === "hat_top"));
  assert.equal(hat(mixed), hat(dress(heroOf("chef"), "blocks")));
});

test("words make them on the Make page", () => {
  for (const [words, name] of [["norseman", "viking"], ["red samurai", "samurai"], ["a queen", "princess"], ["police", "police"], ["my grandmother", "grandma"]]) assert.equal(understand(words).hero?.name, `${name}_hero`, words);
});
