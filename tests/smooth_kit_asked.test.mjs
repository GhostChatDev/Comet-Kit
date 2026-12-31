// What is asked for is made, shows, and fits; what cannot be made is said.
import test from "node:test";
import assert from "node:assert/strict";
import { wishFromWords } from "../site/smooth/words.js";
import { makeRecipe } from "../site/smooth/wish.js";
import { assertSound } from "./smooth_kit_checks.mjs";

const read = (s) => wishFromWords(s);
const wish = (s) => read(s).wish;
const made = (w) => makeRecipe(typeof w === "string" ? wish(w) : w);
const ids = (recipe, id) => recipe.parts.filter((p) => p.id === id || p.id.startsWith(`${id} `));
const has = (recipe, id) => ids(recipe, id).length > 0;

test("a trade word dresses a creature, said before it or after it", () => {
  for (const s of ["a robot princess", "a princess robot"]) {
    assert.equal(wish(s).kind, "robot", s);
    assert.ok(wish(s).crown && wish(s).wand, s);
    assert.equal(wish(s).colours.main, "#f07ab0", s);
  }
  assert.equal(wish("a blue princess robot").colours.main, "#2f78d0");
  assert.equal(wish("a bear knight").hat, "helmet");
  assert.ok(made("a knight octopus").parts.some((p) => p.mesh === "plume"), "a helmet shows it");
});

test("a trade's things never push out what was asked", () => {
  const w = wish("a knight frog with a bow");
  assert.ok(w.bow && w.sword);
  assert.notEqual(w.shield, true);
  assert.ok(has(made(w), "string"), "the bow is made");
  assert.equal(wish("a knight cat with a top hat").hat, "top");
});

test("a trade and a child make that person, and a long word may be two letters off", () => {
  assert.equal(wish("an astronaut kid").kind, "astronaut");
  assert.equal(wish("a little astronot boy").kind, "astronaut");
});

test("what has no place is said, and takes no colour from the rest", () => {
  const r = read("a kid with a green alien friend");
  assert.deepEqual(r.dropped, ["alien"]);
  assert.equal(r.wish.colours.main, undefined);
  assert.deepEqual(read("a red cat").dropped, []);
});

test("one eye with words between, and colours after everything go to the body", () => {
  assert.ok(wish("an octopus with one big eye").oneEye);
  assert.ok(wish("an octopus with one big eye").bigEyes);
  const g = wish("a ghost with horns, blue and black");
  assert.equal(g.colours.main, "#2f78d0");
  assert.equal(g.colours.second, "#33333d");
  assert.equal(wish("a cat with a hat that is green").colours.hat, "#3f9e4a");
});

test("big, small, tall and fat change the shape, not only the height in metres", () => {
  const share = (w, id) => {
    const r = made(w);
    return { head: ids(r, "head")[0].size[0], legs: ids(r, "leg")[0].from[1], belly: ids(r, "belly")[0].size[0], r };
  };
  const plain = share("a bear"), big = share("a big bear"), small = share("a small bear"), tall = share("a tall bear"), fat = share("a fat bear");
  assert.ok(big.head / big.legs < (plain.head / plain.legs) * 0.9, "big: less head for its legs");
  assert.ok(small.head / small.legs > (plain.head / plain.legs) * 1.1, "small: more head");
  assert.ok(tall.head / tall.legs < (plain.head / plain.legs) * 0.75, "tall");
  assert.ok(fat.belly > plain.belly * 1.25, `fat: ${fat.belly} over ${plain.belly}`);
});

test("moods open and shut the eyes so that they differ", () => {
  const open = (w) => made(w).eyes[0].open;
  assert.ok(open("a happy bear") >= 56 && open("a cute bear") >= 56 && open("a baby bear") >= 56);
  assert.ok(open("a bear") >= 52);
  assert.ok(open("an angry bear") <= 28);
});

test("nothing is put on that was not asked for, when other things were", () => {
  assert.equal(has(made("a dog with a backpack"), "scarf"), false);
  assert.equal(has(made("a rabbit with a pink hat"), "scarf"), false);
  assert.equal(has(made("a cat with a blue scarf"), "bell"), false);
  // Bare, they keep what the kind wears.
  assert.ok(has(made("a cat"), "scarf") && has(made("a cat"), "bell"));
});

test("a hat sits over the eyes, not across them", () => {
  for (const s of ["a frog with a wizard hat", "a frog with a top hat", "a fish with a cap", "a turtle with a straw hat", "a rabbit with a cap"]) {
    const r = made(s), eye = r.eyes[0];
    const brim = ids(r, "brim")[0] ?? ids(r, "dome")[0];
    assert.ok(brim.at[1] - brim.size[1] * (brim.id === "brim" ? 1 : 0) >= eye.at[1] + eye.r * 0.8, `${s}: ${brim.at[1]} and the eye ${eye.at[1]} + ${eye.r}`);
    assertSound(r, s);
  }
});

test("each hat has its own colour when none is said, and hair stays under it", () => {
  assert.equal(made("a frog with a wizard hat").colours.hat, "#5a3fae");
  assert.equal(made("a frog with a red wizard hat").colours.hat, "#d8342c");
  assert.equal(made("a ninja with a straw hat").colours.hat, "#e9bf63");
  assert.ok(has(made("a ninja with a straw hat"), "cap of hair"), "no bare skull under the hat");
  assert.equal(has(made("a kid with a cap"), "spike of hair"), false);
});

test("spikes asked on a turtle stand on its shell, and a bee gets no cat marks", () => {
  const t = made("a turtle with spikes");
  assert.ok(ids(t, "spike").filter((p) => p.mesh === "dome" || p.bone === "chest").length >= 5);
  assert.equal(made("a bee with stripes").paint.filter((p) => p.colour === "stripe").length, 0);
});

test("the dressed creatures hold together", () => {
  for (const s of ["a knight fish with a bow", "a robot princess", "an octopus with one big eye", "a big angry bear knight"]) assertSound(made(s), s);
});
