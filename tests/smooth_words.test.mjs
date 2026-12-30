// From a sentence to a wish.
import test from "node:test";
import assert from "node:assert/strict";
import { wishFromWords } from "../site/smooth/words.js";
import { makeRecipe } from "../site/smooth/wish.js";

const wish = (s) => wishFromWords(s).wish;

test("each colour goes to its own thing", () => {
  const w = wish("a red dragon with gold wings and blue eyes");
  assert.equal(w.kind, "dragon");
  assert.equal(w.colours.main, "#d8342c");
  assert.equal(w.colours.wings, "#e9b23a");
  assert.equal(w.colours.eyes, "#2f78d0");
  assert.equal(w.wings, "skin");
});

test("two colours, colours after the word, and hats", () => {
  const w = wish("a black and white cat with a hat that is green");
  assert.equal(w.kind, "cat");
  assert.equal(w.colours.main, "#33333d");
  assert.equal(w.colours.second, "#f4f1ea");
  assert.equal(w.colours.hat, "#3f9e4a");
  assert.ok(w.hat);
});

test("sizes, moods, plurals and counts", () => {
  const w = wish("Two tiny angry BUNNIES with big eyes, long tail, horns and a sword!");
  assert.equal(w.kind, "rabbit");
  assert.ok(w.size < 1);
  assert.equal(w.mood, "angry");
  assert.equal(w.bigEyes, true);
  assert.equal(w.tail, "long");
  assert.equal(w.horns, true);
  assert.equal(w.sword, true);
  assert.equal(wish("a one-eyed baby fox").oneEye, true);
  assert.equal(wish("a one-eyed baby fox").age, "baby");
  assert.equal(wish("an old fat wizard").age, "old");
  assert.ok(wish("an old fat wizard").chub > 1);
  assert.equal(wish("a bee winged bear").wings, "bee");
  assert.equal(wish("a knight without a sword").sword, false);
  assert.equal(wish("a puppy").age, "baby");
});

test("a backpack and a crown take their own colour", () => {
  assert.equal(wish("an astronaut with an orange backpack").colours.pack, "#f08a2e");
  assert.equal(wish("a princess with a silver crown").colours.crown, "#c6d0dd");
  assert.equal(makeRecipe(wish("a princess with a silver crown")).colours.crown, "#c6d0dd");
});

test("one letter wrong is read, and what is not known is said", () => {
  const made = wishFromWords("a purpel dragno with a jetpack");
  assert.equal(made.wish.kind, "dragon");
  assert.equal(made.wish.colours.main, "#8a4fc9");
  assert.deepEqual(made.unknown, ["jetpack"]);
  assert.ok(made.used.includes("dragno (dragon)"), made.used.join());
  assert.deepEqual(wishFromWords("a submarine").unknown, ["submarine"]);
});

test("it never throws, and the wish can always be made", () => {
  for (const s of ["", "   ", null, undefined, 7, "!!!", "x".repeat(5000), "constructor __proto__ toString", "red ".repeat(400)]) {
    const made = wishFromWords(s);
    assert.ok(Array.isArray(made.used) && Array.isArray(made.unknown) && made.wish.kind, String(s).slice(0, 20));
    makeRecipe(made.wish);
  }
});

test("the tool writes a recipe and says what it did not know", async () => {
  const { execFileSync } = await import("node:child_process");
  const fs = await import("node:fs"), os = await import("node:os"), path = await import("node:path");
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "smooth-"));
  const said = execFileSync(process.execPath, [new URL("../tools/smooth_words.mjs", import.meta.url).pathname, "a red fox with a jetpack", "--out", out, "--no-pictures"], { encoding: "utf8" });
  assert.match(said, /unknown: jetpack/);
  assert.equal(JSON.parse(fs.readFileSync(path.join(out, "recipe.json"), "utf8")).smooth, 1);
  fs.rmSync(out, { recursive: true });
});

test("the creatures have their words, and their own parts their colours", () => {
  for (const [s, kind] of [["a toad", "frog"], ["a penguin", "penguin"], ["a goldfish", "fish"], ["an octopus", "octopus"], ["a bumblebee", "bee"], ["a tortoise", "turtle"],
    ["a blob", "slime"], ["a ghost", "ghost"], ["a toadstool", "mushroom"], ["a tree spirit", "tree spirit"], ["a robot", "robot"], ["a martian", "alien"], ["a monster", "monster"]]) {
    assert.equal(wish(s).kind, kind, s);
    assert.deepEqual(wishFromWords(s).unknown, [], s);
  }
  assert.equal(wish("a turtle with a purple shell").colours.shell, "#8a4fc9");
  assert.equal(wish("a mushroom with a blue cap").colours.main, "#2f78d0");
  assert.equal(wish("a mushroom with a blue cap").hat, undefined);
  assert.equal(wish("a tree spirit with pink leaves").colours.main, "#f07ab0");
  assert.equal(wish("a bee winged bear").kind, "bear");
  assert.equal(wish("a bee with wings").wings, "bee");
});

test("a real word is not taken for one a letter off", () => {
  for (const word of ["mouse", "horse", "house", "moon", "star", "rose", "boat", "beat", "cart", "coat hanger"]) {
    const made = wishFromWords(`a ${word}`);
    assert.ok(!made.used.some((u) => u.includes("(")), `${word}: ${made.used.join()}`);
  }
  assert.equal(wish("a purpel dragno").colours.main, "#8a4fc9");
});

test("a trade before an animal dresses the animal", () => {
  const w = wish("a knight frog with a cape");
  assert.equal(w.kind, "frog");
  assert.equal(w.sword, true);
  assert.equal(w.shield, true);
  assert.equal(wish("a wizard cat").kind, "cat");
  assert.equal(wish("a wizard cat").hat, "wizard");
  assert.equal(wish("a pirate octopus without a sword").sword, false);
  assert.equal(wish("a princess with a dog").kind, "princess");
  assert.equal(wish("a princess with a golden wand").colours.wand, "#e9b23a");
  assert.deepEqual(wishFromWords("a princess with a golden wand").unknown, []);
});

test("what the words say is what is made", () => {
  const has = (s, id) => makeRecipe(wish(s)).parts.some((p) => p.id === id);
  assert.equal(has("a ninja with no sword", "blade"), false);
  assert.equal(has("a ninja", "blade"), true);
  assert.equal(has("a pirate with a long white beard", "moustache"), true);
  assert.equal(makeRecipe(wish("a pirate with a white beard")).colours.beard, "#f4f1ea");
  assert.equal(makeRecipe(wish("a pirate with a blue coat")).colours.vest, "#2f78d0");
  assert.equal(wish("a bee with a tiny crown").size, undefined);
  assert.equal(wish("a knight with a big sword").size, undefined);
  assert.equal(wish("a big knight").size, 1.5);
  assert.equal(wish("a rabbit with angel wings").colours.wings, "#f4f1ea");
  assert.equal(wish("a rabbit with red angel wings").colours.wings, "#d8342c");
  assert.equal(has("a fox with a bow", "shield"), false);
  assert.equal(has("a fox with a bow", "string"), true);
});

test("a silver staff is silver and a top hat stands tall and flat", () => {
  assert.equal(wish("a wizard with a silver staff").colours.staff, "#c6d0dd");
  const made = makeRecipe(wish("a wizard with a silver staff"));
  const pole = made.parts.find((p) => p.id === "pole");
  assert.equal(made.colours[pole.colour], "#c6d0dd");
  // A drum: flat bars turned about its own middle, taller than its half width, with small corners.
  const bars = makeRecipe({ kind: "slime", hat: "top" }).parts.filter((p) => p.id.startsWith("crown of hat"));
  assert.equal(bars.length, 6);
  for (const bar of bars) assert.ok(bar.size[1] > bar.size[0] && bar.round < bar.size[0] * 0.2);
});
