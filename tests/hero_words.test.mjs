// What a hero's words mean, on every hero page. node --test tests/hero_words.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { understand, spoken } from "../site/hero-words.js";

const part = (words, name) => understand(words).hero.parts.find((p) => p.name === name);

test("common spelling slips are read, and real words are left alone", () => {
  for (const [words, name] of [["purpel wizzard", "wizard_hero"], ["knigt with a sword", "knight_hero"], ["green archr", "archer_hero"]]) {
    assert.equal(understand(words).hero.name, name, words);
  }
  assert.deepEqual(understand("crown tail").unknown, ["crown", "tail"]);
});

test("a colour belongs to the word after it; no and without take a thing away", () => {
  assert.equal(understand("robot with blue eyes").hero.palette.glow, "#3f6fa8");
  assert.equal(part("girl with blue eyes", "eye_l").colour, "#3f6fa8");
  assert.equal(part("knight with a golden sword", "sword").colour, "#d4a72c");
  assert.equal(part("knight with a red helmet", "helm").colour, "#b5402f");
  assert.equal(part("girl with a green dress", "chest_l").colour, "main");
  assert.equal(understand("girl with a green dress").hero.palette.main, "#5c8f3e");
  assert.equal(understand("girl with long brown hair").hero.palette.hair, "#7a5230");
  for (const words of ["no cape knight", "knight without a cape"]) {
    assert.equal(part(words, "cape"), undefined, words);
    assert.ok(part(words, "helm"), words);
  }
});

test("it says what it understood and what it did not, and never paints something else instead", () => {
  const got = understand("firefighter with red helmet");
  assert.deepEqual(got.unknown, ["firefighter"]);
  assert.equal(got.hero, null, "a helmet it cannot make changes nothing");
  assert.match(spoken(got), /Not known yet: firefighter\./);
  assert.match(spoken(got), /No helmet on this hero/);
  assert.equal(spoken(understand("knight, red cape, jetpack")), "Understood: knight, red cape. Not known yet: jetpack.");
  assert.ok(spoken(understand(`knight ${"a".repeat(400)}`)).length < 90);
});

test("empty, nonsense and other scripts change nothing and say so", () => {
  for (const words of ["", "   ", "qqqq", "a the with", '{"parts":1}']) assert.equal(understand(words).hero, null, words);
  for (const words of ["123 !!", "فارس أحمر"]) assert.match(spoken(understand(words)), /only read English words/);
});


test("while typing, a half written word is not yet unknown", () => {
  assert.deepEqual(understand("knight wi", { typing: true }).unknown, []);
  assert.deepEqual(understand("knight jetpack", { typing: true }).unknown, ["jetpack"]);
});
