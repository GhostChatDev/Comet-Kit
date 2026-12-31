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

test("a size, a girl, a boy or bare hair changes nothing, and the line says so", () => {
  for (const words of ["a boy", "girl, hair", "a big orc", "viking with a big axe"]) {
    const got = understand(words);
    assert.equal(got.hero, null, words);
    assert.doesNotMatch(spoken(got), /Understood/, words);
  }
  assert.equal(spoken(understand("giant knight")), "Understood: knight.");
  assert.equal(understand("small hero").hero.name, "hero");
});

test("staff, bow and hood are known, and said only where the hero has them", () => {
  const got = understand("purple wizard with a hat and big staff");
  assert.deepEqual([got.unknown, got.missing], [[], []]);
  assert.match(spoken(got), /staff/);
  assert.match(spoken(understand("archer with a bow and hood")), /^Understood: archer, bow, hood\./);
  assert.deepEqual(understand("knight with a bow").missing, ["bow"]);
  assert.equal(understand("staff").hero, null);
});

test("another hero's thing is put on this one, not turned into that hero", () => {
  const has = (words, name) => Boolean(part(words, name));
  assert.equal(understand("knight with a wizard hat").hero.name, "knight_hero");
  assert.ok(has("knight with a wizard hat", "hat_top") && !has("knight with a wizard hat", "helm"));
  assert.ok(has("ninja with a pirate hat", "brim"), "the pirate hat has a brim, the ninja hood has none");
  assert.equal(part("ninja with a red pirate hat", "brim").colour, "#b5402f");
  assert.equal(spoken(understand("knight with a wizard staff")), "Understood: knight, wizard staff in place of the shield.");
  assert.ok(has("knight with a wizard staff", "sword") && !has("knight with a wizard staff", "shield"), "only that hand is emptied");
  assert.equal(spoken(understand("farmer with a knight shield and a wizard staff")), "Understood: farmer, wizard staff. Left out: knight shield.");
  assert.deepEqual(understand("knight with a robot helmet").missing, ["robot helmet"]);
  assert.equal(understand("wizard hat").hero.name, "wizard_hero", "alone, it asks for the wizard");
});

test("a whole list is taken away, but not what is wanted after it", () => {
  const worn = (words) => ["cape", "sword", "shield", "helm"].filter((n) => part(words, n));
  assert.deepEqual(worn("knight without a helmet or sword"), ["cape", "shield"]);
  assert.deepEqual(worn("knight without helmet, sword or shield"), ["cape"]);
  assert.deepEqual(worn("knight with no cape and a sword"), ["sword", "shield", "helm"]);
  assert.deepEqual(worn("knight, no cape, sword and shield"), ["sword", "shield", "helm"]);
  assert.deepEqual(worn("a knight that doesn't have a sword"), ["cape", "shield", "helm"]);
});

test("every word that is not used is said", () => {
  for (const [words, line] of [
    ["knight ninja", "Understood: ninja. Left out: knight."],
    ["blue and gold knight", "Understood: blue, knight. Left out: gold."],
    ["girl knight", "Understood: knight. Left out: girl."],
    ["knight with a big red sword", "Understood: knight, red sword. Left out: big."],
    ["a knight, not a wizard", "Understood: knight. Left out: wizard."],
    ["knight 2 swords", "Understood: knight, sword. Not known yet: 2."],
    ["knight فارس", "Understood: knight. Not known yet: فارس."],
    ["knight with a bow", "Understood: knight. No bow on this hero. Try \"archer bow\"."],
    ["knight one two three four five six", "Understood: knight. Not known yet: one, two, three, four and 2 more."],
  ]) assert.equal(spoken(understand(words)), line, words);
  assert.match(spoken(understand(`knight ${"very ".repeat(70)}`)), /Only the first 60 words were read\./);
});
