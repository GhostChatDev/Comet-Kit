// Regression tests for two small interaction bugs. Run: node --test tests/farm_and_hero_input.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { makeThing } from "../site/myfarm-store.js";
import { heroFromWords } from "../site/character-words.js";

test("two Add taps put the new things in two visible places, saving the second spot", async () => {
  const store = await import("../site/myfarm-store.js");
  assert.equal(typeof store.nearestFreeSpot, "function", "Add needs a nearest-free-spot chooser");
  const first = makeThing("barn", 0, 0);
  const secondAt = store.nearestFreeSpot([first]);
  const second = makeThing("barn", ...secondAt);
  const thirdAt = store.nearestFreeSpot([first, second]);

  assert.ok(Math.hypot(...secondAt) >= 28 && Math.hypot(...secondAt) <= 28.5, "second thing is in the closest free ring");
  assert.notDeepEqual(thirdAt, [0, 0], "the third thing does not reuse the first spot");
  assert.notDeepEqual(thirdAt, secondAt, "the third thing does not reuse the second spot");
  assert.ok(Math.hypot(thirdAt[0] - secondAt[0], thirdAt[1] - secondAt[1]) >= 28, "the second and third do not overlap");

  const html = fs.readFileSync(new URL("../site/myfarm.js", import.meta.url), "utf8");
  assert.match(html, /nearestFreeSpot\(farm\)/, "the Add button uses the free-spot chooser");
});

test("unknown hero words are named honestly, and an empty box asks for words", async () => {
  const words = await import("../site/character-input.js");
  assert.equal(typeof words.readHeroInput, "function", "the maker needs to read which words it understands");
  assert.equal(typeof words.heroBuildMessage, "function", "the maker needs an honest result message");

  const dragon = words.readHeroInput("a green dragon");
  assert.deepEqual(dragon.unknown, ["dragon"]);
  const message = words.heroBuildMessage(heroFromWords("a green dragon"), dragon);
  assert.match(message, /didn't understand: dragon/i);
  assert.doesNotMatch(message, /from your words/i);

  const empty = words.readHeroInput("  ");
  assert.equal(empty.empty, true);
  assert.match(words.heroBuildMessage(heroFromWords("blue knight"), empty), /type some.*words/i);
});
