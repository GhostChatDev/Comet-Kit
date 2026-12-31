// Plain words to machine parts: the sizes that were said are the sizes that are made.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { partFromWords } from "../mech/words.mjs";
import { buildPart } from "../mech/build.mjs";
import { makePart } from "../mech/report.mjs";

const make = async (text) => { const read = partFromWords(text); assert.ok(read.recipe, `${text}: ${read.problem}`); const made = await makePart(read.recipe); assert.ok(made.ok, `${text}: ${made.problems}`); assert.deepEqual(made.warnings, [], text); return { ...read, ...made }; };
const near = (a, b, by = 0.05) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= by, `${a} is not ${b}`));
const drop = (r) => ({ ...r, parts: r.parts.filter((p) => p.shape !== "hole") });
const volume = async (recipe) => { const { solid } = await buildPart(recipe), v = solid.volume(); solid.delete(); return v; };

const SAID = [
  ["a plate 80 x 50 x 4 mm with 4 M4 holes", [80, 50, 4]], ["an L bracket 60 x 40 x 5 mm with 4 M4 holes", [60, 40, 40]], ["a plate 8 by 5 by 0.4 cm", [80, 50, 4]], ["a box 3 x 2 x 1 inch with 2 mm walls", [76.2, 50.8, 25.4]],
  ["M5 spacer 12 mm high and 14 mm across", [14, 14, 12]], ["a wall hook 70 mm high, 20 mm wide, 30 mm deep and 5 mm thick with two screws", [20, 35, 70]], ["a flange 100 mm across and 8 mm thick with a 40 mm bore and 6 M5 bolts", [100, 100, 8]], ["a door hinge 40 x 50 x 3 mm", [46, 50, 12]],
];
for (const [text, size] of SAID) test(`${text}: that size`, async () => near((await make(text)).size, size, 0.12));

const ALL = ["a bracket", "a strong shelf bracket 80 mm wide with six countersunk M5 holes", "a plate", "a gear", "a 60 mm gear, module 1.5, with a hub", "a flange", "a 50 mm pipe flange with 8 bolts on a 95 mm circle and a hub", "a spacer", "a washer", "a knob", "a knob with a set screw", "a pulley with a hub", "a wheel", "a box with 4 holes", "a hook", "a motor mount", "a NEMA 23 motor mount", "a pillow block", "a shaft clamp", "a hinge"];
test("every kind makes one sound solid from the fewest words", async () => {
  for (const text of ALL) {
    await make(text);
    const { solid } = await buildPart(partFromWords(text).recipe);
    assert.equal(solid.decompose().length, 1, text); solid.delete();
  }
});

test("the words of our own samples make parts too", async () => {
  const samples = JSON.parse(await readFile(new URL("../mech/samples/index.json", import.meta.url), "utf8"));
  for (const { words } of samples) assert.deepEqual((await make(words)).unknown, [], words);
});

test("the holes are as many and as wide as was said, and go right through", async () => {
  for (const [text, count, d, deep] of [["a plate 80 x 50 x 4 mm with 4 M4 holes", 4, 4.5, 4], ["a plate 90 x 40 x 3 mm with 6 holes of 5 mm", 6, 5, 3], ["an L bracket 60 x 40 x 5 mm with 4 M5 holes", 4, 5.5, 5], ["a strong bracket 80 x 60 x 4 mm with 6 M4 holes", 6, 4.5, 4]]) {
    const { recipe } = partFromWords(text), gone = (await volume(drop(recipe))) - (await volume(recipe)), one = (Math.PI * d * d * deep) / 4;
    assert.ok(Math.abs(gone / one - count) < 0.12, `${text}: ${(gone / one).toFixed(2)} holes`);
  }
});

test("guesses, unknown words and things that can not be are said", () => {
  const read = partFromWords("a gear with a 8 mm bore and sparkles");
  assert.ok(read.guessed.some((g) => /teeth/.test(g)) && read.guessed.some((g) => /thick/.test(g)));
  assert.deepEqual(read.unknown, ["sparkles"]);
  assert.deepEqual(partFromWords("a plate 80 x 50 x 4 mm with 4 M4 holes").guessed, []);
  for (const bad of ["a plate 20 x 10 x 3 mm with 20 M8 holes", "a spacer 10 mm across with a 10 mm bore", "a plate with 4 M7 holes", "a box 10 x 10 x 10 mm with 5 mm walls", "a gear with 500 teeth", "a dragon"]) assert.ok(partFromWords(bad).problem, bad);
});

test("strange input does no harm", async () => {
  for (const odd of ["", null, undefined, {}, "plate ".repeat(400), "plate 0 x 0 x 0 mm", "plate -5 mm", "plate 99999 x 99999 mm", "constructor __proto__", "9".repeat(500)]) {
    const read = partFromWords(odd);
    if (read.recipe) { const made = await makePart(read.recipe); assert.ok(made.ok || made.problems.length, String(odd).slice(0, 20)); } else assert.ok(read.problem.length > 10);
  }
});
