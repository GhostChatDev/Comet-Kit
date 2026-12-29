// What the page needs for looks: one lit choice, the look in the save, a belt that fits.
// node --test tests/looks_page.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { heroFromWords } from "../site/character-words.js";
import { readSave, writeSave, KEY } from "../site/workshop-save.js";
import { partsLibrary, wornChoice } from "../site/part-swap.js";

test("only one choice is worn at a time, and it is the hero's own where two are alike", () => {
  const library = partsLibrary();
  for (const words of ["knight", "wizard", "robot", "small hero"]) {
    const hero = heroFromWords(words);
    for (const place of ["head", "legs", "arms", "body"]) assert.equal(wornChoice(hero, place, library, false), words.split(" ")[0], `${words} ${place}`);
  }
  assert.equal(wornChoice(heroFromWords("purple hero"), "body", library, false), null);
});

test("the save keeps the look; an older save opens in classic", () => {
  const kept = new Map(), store = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
  const recipe = heroFromWords("knight");
  writeSave(store, { recipe, start: recipe, look: "blocks" });
  assert.equal(readSave(store).saved.look, "blocks");
  for (const extra of [{}, { look: "nonsense" }]) {
    kept.set(KEY, JSON.stringify({ v: 1, recipe, start: recipe, ...extra }));
    assert.equal(readSave(store).saved.look, undefined); // the page opens it as classic
  }
});

test("the classic belt goes one cell round the hips, not out like a shelf", () => {
  const hero = heroFromWords("knight");
  const belt = hero.parts.find((p) => p.name === "belt"), hips = hero.parts.find((p) => p.name === "hips_l");
  assert.equal(belt.at[1], hips.at[1] - 1);
  assert.equal(belt.size[1], hips.size[1] + 2);
});
