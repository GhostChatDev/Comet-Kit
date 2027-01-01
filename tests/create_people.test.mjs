// People on the create page: detailed, painted and low poly people, the pace, the guides and the guesses. What is measured is the finished file.   node --test tests/create_people.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { toolOf } from "../site/tools-list.js";
import { sayLine } from "../site/create/facts.js";
import { guideOf, makeAndMeasure } from "../site/create/makers.js";
import { guess, toolOfRecipe } from "../site/create/guess.js";
import { factsOf } from "../site/create/moving-facts.js";
import { piecesOf, placed, pointsAt, readMoving } from "../site/create/moving-file.js";
import { tuned } from "../site/create/tuned.js";

const line = (fact, want, more) => ({ says: fact, fact, want, ...more }), KNIGHT = { kind: "hero", words: "knight with a blue cape", look: "blocks" }, WOMAN = { kind: "people", name: "Mara", hair: "bob", hairColour: "silver", outfit: "courier", sliders: { muscle: 0.6 } };
const BAKER = { kind: "painted", who: "baker", age: 40, skin: ["#e8b18a"], hair: ["#6b4326", "short"], top: ["#e8e0d0", "rolled"], legs: ["#5b5478"], apron: ["#f4efe2"], hat: ["#ffffff", "toque"], shoes: ["#6e4630", "boots"], item: ["#a8743f", "peel"] };
const wrong = (made) => { assert.equal(made.problem, undefined); return made.lines.filter((l) => l.ok !== true).map(sayLine); };
const glbOf = (made) => made.files.GLB[1];

test("a detailed person: the words, the height in metres, no skin through the cloth", async () => {
  const made = await makeAndMeasure("people", { ...WOMAN, tall: 1.8, mood: "glad" }, [line("hair", "bob"), line("hair colour", "silver"), line("outfit", "courier"), line("height", 1.8, { give: 0.02 }), line("mood", "glad"), line("muscle", 0.6)]);
  assert.deepEqual(wrong(made), []); assert.deepEqual(made.find("moves"), ["idle", "walk", "strike"]);
  const odd = await makeAndMeasure("people", { ...WOMAN, hair: "mohawk", sliders: { wings: 1 }, hat: "cap" }); assert.equal(odd.find("words not understood"), 3); assert.match(odd.warnings.join(" "), /mohawk.*wings.*hat/s);
  assert.match((await makeAndMeasure("people", { ...WOMAN, tall: 9 })).problem, /tall/);
});

test("a detailed person is a woman, and a man asked for is never called finished", async () => {
  const made = await makeAndMeasure("people", { kind: "people", sliders: { shape: 1, muscle: 1 } }, [line("body", "man")]);
  assert.deepEqual(wrong(made).length, 1); assert.match((await guideOf("people")).text, /can not make him here/);
});

test("a painted person: what is worn, every word known, six moves, feet that hold the ground", async () => {
  const made = await makeAndMeasure("painted", BAKER, [line("hat", "toque"), line("apron", "yes"), line("top colour", "#e8e0d0"), line("item", "peel"), line("age", 40), line("beard", "none"), line("moves", "wave")]);
  assert.deepEqual(wrong(made), []);
  const odd = await makeAndMeasure("painted", { ...BAKER, hat: ["#ffffff", "crown"] }); assert.deepEqual(odd.lines.filter((l) => l.ok === false).map((l) => l.fact), ["words not understood"]);
  assert.ok((await makeAndMeasure("painted", { kind: "x" })).problem);
});

test("a low poly person jumps off the floor, stays down after a fall, and others keep their three moves", async () => {
  const person = { kind: "person", name: "Ben", body: "man", hair: { style: "short", colour: "#6a3b22" }, top: { style: "shirt", colour: "#e8e0d0" }, legs: { style: "trousers", colour: "#39424c" }, shoes: { style: "boots", colour: "#2b2420" } };
  const made = await makeAndMeasure("person", { ...person, moves: ["jump", "fall", "hurt"], show: "cheer" }, [line("plays first", "cheer"), line("moves", "fall"), line("how many moves", 7)]); assert.deepEqual(wrong(made), []);
  const file = readMoving(glbOf(made)), pieces = piecesOf(file), span = (name, at) => { const move = file.moves.find((m) => m.name === name); let [low, high] = [9, -9]; for (const l of pointsAt(file, pieces, placed(file, move, at * move.seconds), (p) => Array.from({ length: p.positions.length / 3 }, (_, i) => i))) for (let i = 1; i < l.length; i += 3) { low = Math.min(low, l[i]); high = Math.max(high, l[i]); } return [low, high]; };
  assert.ok(span("jump", 0.5)[0] > 0.25, `in the air: ${span("jump", 0.5)}`); for (const at of [0, 0.2, 1]) assert.ok(Math.abs(span("jump", at)[0]) < 0.03);
  const [low, high] = span("fall", 1); assert.ok(Math.abs(low) < 0.01 && high < 0.6, `lies on the floor: ${low} ${high}`);
  assert.deepEqual((await makeAndMeasure("person", person)).find("moves"), ["idle", "walk", "strike"], "after the others");
  assert.match((await makeAndMeasure("person", { ...person, moves: ["fly"] })).problem, /jump, hurt, fall, cheer/);
});

test("the pace and the size of a file can be changed without touching its points", async () => {
  const good = glbOf(await makeAndMeasure("people", WOMAN)), slow = tuned(good, { pace: { walk: 0.5 }, size: 2 }), [a, b] = [good, slow].map((g) => readMoving(g)), time = (f, n) => f.moves.find((m) => m.name === n).seconds;
  assert.ok(Math.abs(time(b, "walk") - 2 * time(a, "walk")) < 1e-4); assert.equal(time(b, "strike"), time(a, "strike")); assert.equal(time(b, "idle"), time(a, "idle"));
  assert.ok(Math.abs(factsOf(slow).facts.height - 2 * factsOf(good).facts.height) < 0.02); assert.equal(tuned(good, {}), good);
});

test("the guides name every word, and plain words find the tool", async () => {
  for (const id of ["hero", "moves", "people", "painted"]) { const { text, factWords } = await guideOf(id); assert.ok(text.length > 500 && text.length < 7000 && factWords, id); assert.ok(toolOf(id).joined); }
  assert.match((await guideOf("hero")).text, /pick_up/); assert.match((await guideOf("people")).text, /copper/); assert.match((await guideOf("painted")).text, /toque/);
  for (const [idea, id] of [["a realistic strong man", "person"], ["a realistic woman", "people"], ["a pirate made of clay", "hero"], ["a knight in blocks who waves", "hero"], ["let the knight wave", "moves"], ["a painted baker", "painted"], ["a realistic woman with a silver bob", "people"], ["an old fisherman in a yellow coat", "person"], ["a round table", "thing"], ["a wave sound", "sound"]]) assert.equal(guess(idea), id, idea);
  for (const [recipe, id] of [[KNIGHT, "hero"], [WOMAN, "people"], [BAKER, "painted"]]) assert.equal(toolOfRecipe(recipe), id);
});
