// The Studio finds the closest ready thing for plain words, with no AI, and says what it did.
//   node --test tests/studio_find.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { catalogue, findReady, paint, saying } from "../site/studio-find.js";
import { findProblems } from "../site/recipe-rules.js";
import { resolvePart } from "../mech/rules.mjs";
import { TEMPLATES } from "../audio/templates.mjs";

const root = new URL("../", import.meta.url);
const read = (file) => fs.readFileSync(new URL(file, root), "utf8");
const load = async () => catalogue(async (path) => read(path), TEMPLATES);
const found = async (wish, kind = "thing") => findReady(wish, await load(), kind);

test("the catalogue holds the ready things, parts, sounds, songs and pixel art", async () => {
  const all = await load();
  const of = (kind) => all.filter((i) => i.kind === kind).length;
  assert.ok(of("thing") === 61 && of("part") === 8 && of("sound") === 24 && of("song") === 8 && of("pixel") >= 1);
  for (const item of all) assert.ok((await item.load()), item.name);
});

test("plain words find the closest ready thing of any kind", async () => {
  const names = async (wish, kind) => (await found(wish, kind))?.item.name;
  assert.equal(await names("a red barn"), "barn");
  assert.equal(await names("two little houses"), "house");
  assert.equal(await names("a rusty sword hit"), "rusty-heavy-sword");
  assert.equal(await names("big boom"), "big-explosion");
  assert.equal(await names("a gear with 20 teeth"), "spur_gear");
  assert.equal(await names("music for a boss fight"), "boss-fight");
  assert.equal(await names("knight", "pixel"), "knight");
});

test("when nothing fits it says nothing, not a wrong thing", async () => {
  for (const wish of ["a 40 mm spacer", "a purple dragon", "a water dragon", "qqqq", "", "red", "123 !!"]) assert.equal(await found(wish), null, wish);
});

test("colours paint the thing, or the piece named after them", async () => {
  const green = await found("a green barn"), roof = await found("a barn with a green roof");
  const barn = await green.item.load();
  const all = paint(barn, green), top = paint(barn, roof);
  assert.deepEqual([findProblems(all), findProblems(top)], [[], []]);
  const colour = (recipe, name) => recipe.parts.find((p) => p.name === name).colour;
  assert.match(colour(all, "wall"), /^#/);
  assert.equal(colour(all, "roof"), colour(barn, "roof"), "only the main colour changes");
  assert.match(colour(top, "roof"), /^#/);
  assert.equal(colour(top, "wall"), colour(barn, "wall"));
  assert.equal(colour(barn, "wall"), "red", "the ready recipe is not changed");
  const gear = await found("a blue gear");
  const part = paint(await gear.item.load(), gear);
  assert.deepEqual(resolvePart(part).problems, []);
  assert.notEqual(part.colour, (await gear.item.load()).colour);
});

test("it says honestly what it did", async () => {
  assert.equal(saying(await found("a red barn")), "Closest ready thing: Barn, painted red.");
  assert.equal(saying(await found("a green roof barn")), "Closest ready thing: Barn, roof painted green.");
  assert.equal(saying(await found("a rusty sword hit")), "Closest ready thing: Rusty heavy sword. Not matched: hit.");
  assert.equal(saying(await found("a golden coin sound")), "Closest ready thing: Coin. A sound has no colour.");
});

test("words about a person make a hero, words about a thing do not", async () => {
  const { findHero } = await import("../site/studio-find.js");
  const hero = findHero("a red wizard", "thing");
  assert.equal(hero.recipe.name, "wizard_hero");
  assert.match(hero.said, /^Understood: red/);
  assert.ok(findHero("knight with a golden sword", "thing"));
  assert.ok(findHero("someone brave", "thing") === null);
  for (const [wish, kind] of [["a wizard tower", "thing"], ["a robot chair", "thing"], ["a green barn", "hero"], ["knight", "pixel"], ["big boom", "thing"]]) assert.equal(findHero(wish, kind), null, wish);
});

test("a plain word never brings another kind of thing", async () => {
  for (const wish of ["a shield", "sword", "door", "a dog", "phone holder"]) assert.equal(await found(wish), null, wish);
  assert.equal((await found("a tall pine tree")).item.title, "Park tree in autumn");
  assert.equal((await found("thunder")).item.kind, "sound");
  assert.equal((await found("a door sound")).item.kind, "sound");
  for (const wish of ["happy music", "calm music"]) {
    const got = await found(wish);
    assert.equal(got.item.kind, "song", wish);
    assert.match(saying(got), /Not matched: (happy|calm)\./);
  }
});

test("a plain person is still a person in the Studio", async () => {
  const { findHero } = await import("../site/studio-find.js");
  assert.equal(findHero("a girl", "thing").recipe.name, "hero");
  assert.match(findHero("a girl", "hero").said, /^A plain hero/);
});
