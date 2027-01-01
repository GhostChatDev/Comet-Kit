// People on the create page: heroes in every look, detailed people, painted people. What is measured is the finished file.   node --test tests/create_people.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { toolOf } from "../site/tools-list.js";
import { sayLine } from "../site/create/facts.js";
import { guideOf, makeAndMeasure } from "../site/create/makers.js";
import { guess, toolOfRecipe } from "../site/create/guess.js";
import { factsOf } from "../site/create/moving-facts.js";
import { readMoving } from "../site/create/moving-file.js";
import { tuned } from "../site/create/tuned.js";
import { LOOKS } from "../site/ai-guides.js";

const line = (fact, want, more) => ({ says: fact, fact, want, ...more }), KNIGHT = { kind: "hero", words: "knight with a blue cape", look: "blocks" }, WOMAN = { kind: "people", name: "Mara", hair: "bob", hairColour: "silver", outfit: "courier", sliders: { muscle: 0.6 } };
const BAKER = { kind: "painted", who: "baker", age: 40, skin: ["#e8b18a"], hair: ["#6b4326", "short"], top: ["#e8e0d0", "rolled"], legs: ["#5b5478"], apron: ["#f4efe2"], hat: ["#ffffff", "toque"], shoes: ["#6e4630", "boots"], item: ["#a8743f", "peel"] };
const wrong = (made) => { assert.equal(made.problem, undefined); return made.lines.filter((l) => l.ok !== true).map(sayLine); };
const glbOf = (made) => made.files.GLB[1];

test("a hero is made in every look, stands, has two hands, and every one of its 25 moves moves", async () => {
  for (const look of LOOKS) {
    const made = await makeAndMeasure("hero", { ...KNIGHT, look }, [line("look", look), line("has cape", true), line("has bow", false), line("how many moves", 25), line("height", 1.6, { give: 0.02 })]);
    assert.deepEqual(wrong(made), [], look); assert.ok(made.size && made.triangles > 1000);
  }
});

test("a hero's height, colours, swapped hat and the pace of a move are in the file", async () => {
  const plan = [line("height", 2), line("cape colour", "#2f5fa8"), line("plays first", "wave"), line("seconds of walk", 2, { give: 0.6 }), line("has sword", true)];
  const grown = { ...KNIGHT, height: 2, colours: { cape: "#2f5fa8" }, swap: { headwear: "wizard" }, show: "wave" }, plain = await makeAndMeasure("hero", grown), made = await makeAndMeasure("hero", { ...grown, pace: { walk: 0.5 } }, plan);
  assert.deepEqual(wrong(made), []);
  const seconds = (one) => one.find("seconds of walk"); assert.ok(Math.abs(seconds(made) - 2 * seconds(plain)) < 0.02, "half the pace takes twice as long");
  assert.ok(Math.abs(made.find("speed of walk") - plain.find("speed of walk") / 2) < 0.02, "and goes half as fast over the ground");
  for (const [recipe, says] of [[{ words: "a sandwich" }, /sandwich/], [{ look: "marble" }, /look/], [{ show: "fly" }, /fly/], [{ height: 90 }, /height/], [{ swap: { headwear: "sofa" } }, /sofa/], [{ pace: { walk: 0 } }, /pace/]]) assert.match(JSON.stringify(await makeAndMeasure("hero", { ...KNIGHT, ...recipe }).then((m) => m.problem ?? m.warnings)), says);
  const odd = await makeAndMeasure("hero", { ...KNIGHT, words: "knight with a surfboard" }); assert.deepEqual(odd.lines.filter((l) => l.ok === false).map((l) => l.fact), ["words not understood"]);
});

test("a file where a move stands still, a hand is missing or the walk slides is found", async () => {
  const good = glbOf(await makeAndMeasure("hero", KNIGHT)), change = (edit) => { const file = readMoving(good), view = new DataView(good.buffer, good.byteOffset), long = view.getUint32(12, true); edit(file.json); let text = JSON.stringify(file.json); text += " ".repeat((4 - (text.length % 4)) % 4); const head = new TextEncoder().encode(text), out = new Uint8Array(20 + head.length + good.length - 20 - long), to = new DataView(out.buffer); out.set(good.subarray(0, 20)); to.setUint32(8, out.length, true); to.setUint32(12, head.length, true); out.set(head, 20); out.set(good.subarray(20 + long), 20 + head.length); return out; };
  const facts = (edit) => factsOf(change(edit)).facts;
  assert.equal(facts(() => {})["moves that stand still"], 0);
  assert.equal(facts((j) => { j.animations[1].channels = j.animations[1].channels.slice(0, 1); })["moves that stand still"], 1);
  assert.equal(facts((j) => { j.nodes.find((n) => n.name === "hand_l").name = "x"; j.nodes.find((n) => n.name === "hand_l joint").name = "y"; }).hands, 1);
  assert.equal(facts((j) => { j.scenes[0].nodes = [j.nodes.push({ name: "up", translation: [0, 0.3, 0], children: j.scenes[0].nodes }) - 1]; })["stands on the floor"], false);
  assert.equal(facts((j) => { j.scenes[0].nodes = [j.nodes.push({ name: "beside", translation: [0, 0, 0.6], children: j.scenes[0].nodes }) - 1]; })["turns on the spot"], false);
  // A dance that calls itself a walk does not go evenly over the ground.
  const slides = facts((j) => { const walk = j.animations.find((a) => a.name.startsWith("walk")), dance = j.animations.find((a) => a.name.startsWith("dance")); walk.channels = dance.channels; walk.samplers = dance.samplers; });
  assert.ok(slides["walk holds the ground"] < 85, `a dance called a walk: ${slides["walk holds the ground"]}`);
});

test("a detailed person: the words, the height in metres, no skin through the cloth", async () => {
  const made = await makeAndMeasure("people", { ...WOMAN, tall: 1.8, mood: "glad" }, [line("hair", "bob"), line("hair colour", "silver"), line("outfit", "courier"), line("height", 1.8, { give: 0.02 }), line("mood", "glad"), line("muscle", 0.6)]);
  assert.deepEqual(wrong(made), []); assert.deepEqual(made.find("moves"), ["idle", "walk", "strike"]);
  const odd = await makeAndMeasure("people", { ...WOMAN, hair: "mohawk", sliders: { wings: 1 }, hat: "cap" }); assert.equal(odd.find("words not understood"), 3); assert.match(odd.warnings.join(" "), /mohawk.*wings.*hat/s);
  assert.match((await makeAndMeasure("people", { ...WOMAN, tall: 9 })).problem, /tall/);
});

test("a painted person: what is worn, every word known, six moves, feet that hold the ground", async () => {
  const made = await makeAndMeasure("painted", BAKER, [line("hat", "toque"), line("apron", "yes"), line("top colour", "#e8e0d0"), line("item", "peel"), line("age", 40), line("beard", "none"), line("moves", "wave")]);
  assert.deepEqual(wrong(made), []);
  const odd = await makeAndMeasure("painted", { ...BAKER, hat: ["#ffffff", "crown"] }); assert.deepEqual(odd.lines.filter((l) => l.ok === false).map((l) => l.fact), ["words not understood"]);
  assert.ok((await makeAndMeasure("painted", { kind: "x" })).problem);
});

test("the pace and the size of a file can be changed without touching its points", async () => {
  const good = glbOf(await makeAndMeasure("people", WOMAN)), slow = tuned(good, { pace: { walk: 0.5 }, size: 2 }), [a, b] = [good, slow].map((g) => readMoving(g)), time = (f, n) => f.moves.find((m) => m.name === n).seconds;
  assert.ok(Math.abs(time(b, "walk") - 2 * time(a, "walk")) < 1e-4); assert.equal(time(b, "strike"), time(a, "strike")); assert.equal(time(b, "idle"), time(a, "idle"));
  assert.ok(Math.abs(factsOf(slow).facts.height - 2 * factsOf(good).facts.height) < 0.02); assert.equal(tuned(good, {}), good);
});

test("the guides name every word, and plain words find the tool", async () => {
  for (const id of ["hero", "moves", "people", "painted"]) { const { text, factWords } = await guideOf(id); assert.ok(text.length > 500 && text.length < 7000 && factWords, id); assert.ok(toolOf(id).joined); }
  assert.match((await guideOf("hero")).text, /pick_up/); assert.match((await guideOf("people")).text, /copper/); assert.match((await guideOf("painted")).text, /toque/);
  for (const [idea, id] of [["a pirate made of clay", "hero"], ["a knight in blocks who waves", "hero"], ["let the knight wave", "moves"], ["a painted baker", "painted"], ["a realistic woman with a silver bob", "people"], ["an old fisherman in a yellow coat", "person"], ["a round table", "thing"], ["a wave sound", "sound"]]) assert.equal(guess(idea), id, idea);
  for (const [recipe, id] of [[KNIGHT, "hero"], [WOMAN, "people"], [BAKER, "painted"]]) assert.equal(toolOfRecipe(recipe), id);
});
