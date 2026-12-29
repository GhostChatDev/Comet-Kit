// Trading parts between heroes. node --test tests/part_swap.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { loadManifold } from "../cad/shapes.mjs";
import { buildParts } from "../cad/build.mjs";
import { heroFromWords } from "../site/character-words.js";
import { walkRecipe } from "../site/character-walk.js";
import { findProblems } from "../site/recipe-rules.js";
import { colourHex } from "../site/recipe-voxels.js";
import { PLACES, partsLibrary, swapPart, surprise, placeOf } from "../site/part-swap.js";
import { KEY, readSave, writeSave } from "../site/workshop-save.js";

const M = await loadManifold();
const PRESETS = { knight: "knight", wizard: "wizard", robot: "robot", small: "small hero" };
const hero = (id) => heroFromWords(PRESETS[id]);
const json = JSON.stringify;
const library = partsLibrary();

function* everySwap() {
  for (const base of Object.keys(PRESETS)) for (const place of PLACES) for (const choice of library[place]) {
    for (const match of [false, true]) yield { base, place, choice: choice.id, match, what: `${base} ${place}=${choice.id}${match ? " matched" : ""}` };
  }
}

/** The groups of part names that do not touch the biggest piece of the body. */
function loose(recipe) {
  const parts = buildParts(M, recipe, { whole: true });
  let all = parts[0].solid.clone();
  for (const p of parts.slice(1)) { const next = all.add(p.solid); all.delete(); all = next; }
  const pieces = all.decompose().sort((a, b) => b.volume() - a.volume());
  const out = pieces.slice(1).map((piece) => parts.filter((p) => {
    const hit = p.solid.intersect(piece), inside = hit.volume() > 0.01;
    hit.delete();
    return inside;
  }).map((p) => p.name));
  pieces.forEach((p) => p.delete());
  all.delete();
  parts.forEach((p) => p.solid.delete());
  return out;
}

test("the places and their choices", () => {
  assert.deepEqual(PLACES, ["head", "headwear", "body", "arms", "legs", "back", "held"]);
  for (const place of PLACES) {
    assert.ok(library[place].length >= 2, place);
    assert.equal(library[place].some((c) => c.id === "none"), ["headwear", "back", "held"].includes(place), place);
  }
  const names = (place, id) => library[place].find((c) => c.id === id).parts.map((p) => p.name);
  assert.deepEqual(names("headwear", "robot"), ["antenna", "tip", "hair_top"]); // the maker gives a robot a grey cap too
  assert.deepEqual(names("held", "wizard"), ["staff", "orb"]);
  assert.equal(placeOf("fore_r"), "arms");
});

test("a swap returns a new recipe, and there and back is the first one byte for byte", () => {
  for (const { base, place, choice, match, what } of everySwap()) {
    const first = hero(base), before = json(first);
    const swapped = swapPart(first, place, choice, { match });
    assert.equal(json(first), before, `${what}: the given recipe is not changed`);
    const own = library[place].some((c) => c.id === base) ? base : "none";
    assert.equal(json(swapPart(swapped, place, own, { match })), before, what);
  }
});

test("every place with every choice is still a hero: rules, one body, inside the box, can walk", () => {
  for (const { base, place, choice, match, what } of everySwap()) {
    const next = swapPart(hero(base), place, choice, { match });
    assert.deepEqual(findProblems(next), [], what);
    for (const part of loose(next)) assert.ok(part.every((n) => n === "staff" || n === "orb"), `${what}: ${part} floats`);
    for (const p of next.parts) assert.ok(p.at.every((v, i) => v >= 0 && v + p.size[i] <= next.size[i]), `${what}: ${p.name}`);
    for (const name of ["leg", "shin", "boot", "arm", "fore", "hand"].flatMap((n) => [`${n}_l`, `${n}_r`])) {
      assert.equal(next.parts.filter((p) => p.name === name).length, 1, `${what}: ${name}`);
    }
    assert.deepEqual(findProblems(walkRecipe(next)), [], `${what}: walking`);
  }
});

test("arms move to the new body's sides and parts go in at their normal place in the list", () => {
  const small = swapPart(hero("knight"), "body", "small");
  const at = (r, n) => r.parts.find((p) => p.name === n).at;
  assert.equal(at(small, "arm_l")[0], 10);
  assert.equal(at(small, "hand_r")[0], 19);
  const held = swapPart(swapPart(hero("knight"), "held", "wizard"), "headwear", "robot");
  assert.deepEqual(held.parts.map((p) => p.name).filter((n) => /antenna|eye_l|staff|cape|belt/.test(n)), ["belt", "antenna", "eye_l", "staff", "cape"]);
});

test("an incoming part has its own colour names; Match my hero uses the hero's colours", () => {
  const knight = hero("knight");
  const shade = (r, n) => colourHex(r.parts.find((p) => p.name === n).colour, r.palette);
  const robotArms = swapPart(knight, "arms", "robot");
  assert.equal(shade(robotArms, "arm_l"), "#8b98a8");
  assert.equal(shade(robotArms, "torso"), shade(knight, "torso"));
  assert.equal(robotArms.palette.main, knight.palette.main);
  const matched = swapPart(knight, "arms", "robot", { match: true });
  assert.equal(shade(matched, "arm_l"), shade(knight, "torso"));
  assert.deepEqual(matched.palette, knight.palette);
  // A colour picked on the page counts: "the hero's colours" are the ones it wears now.
  const green = structuredClone(knight);
  green.parts.find((p) => p.name === "torso").colour = "#5c8f3e";
  assert.equal(shade(swapPart(green, "headwear", "wizard", { match: true }), "brim"), "#5c8f3e");
});

test("Surprise me: the same seed makes the same hero, and never Math.random", () => {
  assert.ok(!fs.readFileSync(new URL("../site/part-swap.js", import.meta.url), "utf8").includes("Math.random("));
  const seen = new Set();
  for (let seed = 1; seed <= 60; seed += 1) {
    const made = surprise(seed);
    assert.equal(json(surprise(seed)), json(made));
    assert.deepEqual(findProblems(made), [], `seed ${seed}`);
    assert.deepEqual(findProblems(walkRecipe(made)), [], `seed ${seed}: walking`);
    for (const part of loose(made)) assert.ok(part.every((n) => n === "staff" || n === "orb"), `seed ${seed}: ${part} floats`);
    seen.add(json(made));
  }
  assert.ok(seen.size > 40, `${seen.size} different heroes`);
});

test("the save is kept under comet.workshop; a damaged or old one starts fresh and says so", () => {
  const items = new Map([["comet.hero", "mine"]]);
  const store = { getItem: (k) => items.get(k) ?? null, setItem: (k, v) => items.set(k, v) };
  assert.equal(KEY, "comet.workshop");
  assert.deepEqual(readSave(store), { saved: null, problem: "" });
  const recipe = swapPart(hero("knight"), "head", "robot"), start = hero("knight");
  writeSave(store, { recipe, start });
  assert.equal(items.get("comet.hero"), "mine");
  assert.deepEqual(readSave(store), { saved: { recipe, start }, problem: "" });
  for (const bad of ["{", "null", "7", json({ v: 0, recipe, start }), json({ v: 1, recipe }), json({ v: 1, recipe: { ...recipe, parts: [] }, start }), json({ v: 1, recipe, start: { name: "x" } })]) {
    items.set(KEY, bad);
    const read = readSave(store);
    assert.equal(read.saved, null, bad);
    assert.match(read.problem, /started fresh/, bad);
  }
  const broken = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("full"); } };
  assert.equal(readSave(broken).saved, null);
  assert.equal(writeSave(broken, { recipe, start }), false);
});
