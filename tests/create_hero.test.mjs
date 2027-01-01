// Heroes on the create page, in every look, with all their moves. What is measured is the finished file.   node --test tests/create_hero.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../site/create/agent.js";
import { sayLine } from "../site/create/facts.js";
import { guideOf, makeAndMeasure } from "../site/create/makers.js";
import { factsOf } from "../site/create/moving-facts.js";
import { readMoving } from "../site/create/moving-file.js";
import { LOOKS, readHeroAnswer } from "../site/ai-guides.js";
import { ALL_KINDS } from "../site/block-kinds.js";

const { text: factsText } = await guideOf("hero");
const line = (fact, want, more) => ({ says: fact, fact, want, ...more }), KNIGHT = { kind: "hero", words: "knight with a blue cape", look: "blocks" }, WOMAN = { kind: "people", name: "Mara", hair: "bob", hairColour: "silver", outfit: "courier", sliders: { muscle: 0.6 } };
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
  for (const kind of ALL_KINDS) assert.ok(readHeroAnswer({ kind: "hero", words: kind }).hero, `the guide names ${kind}`);
  const viking = await makeAndMeasure("hero", { kind: "hero", words: "viking with a blue shield" }, [line("has shield", true)]); assert.deepEqual(wrong(viking), []);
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

test("a hero says whose hat he wears, which move dips and what a slower walk starts from", async () => {
  const made = await makeAndMeasure("hero", { kind: "hero", words: "pirate", swap: { headwear: "wizard", held: "knight" } }, [line("hat of", "wizard"), line("shield of", "knight"), line("hat of", "pirate")]);
  assert.deepEqual(made.lines.slice(0, 3).map((l) => l.ok), [true, true, false]); for (const w of made.warnings) assert.match(w, /^in the move [a-z_]+ something dips/);
  let heard = ""; await create("walk slower", { ask: async ({ text }) => { heard ||= text; return { text: '{"cannot": "no"}' }; }, now: { id: "hero", recipe: {}, plan: [], facts: made.facts } });
  assert.match(heard, /It measures now:.*speed of walk 0?\.?\d/); assert.doesNotMatch(heard, /seconds of/);
});

test("every hero is measured with what is really on him: an axe is no bow, a helmet no hood", async () => {
  for (const [words, has, not] of [["viking", ["axe", "shield", "helmet", "cape"], ["bow", "hood"]], ["archer", ["bow", "quiver", "hat"], ["cape", "axe"]], ["ninja", ["hood", "sword"], ["cape", "bow"]], ["farmer", ["fork", "hat"], ["bow"]], ["grandma", ["bag"], ["hat", "hood"]]]) {
    const made = await makeAndMeasure("hero", { kind: "hero", words }, [...has.flatMap((w) => [line(`has ${w}`, true), line(w, true), line("wears and holds", w)]), ...not.map((w) => line(`has ${w}`, false))]);
    assert.ok(made.find("deepest under the floor") < 12, `${words}: ${made.find("deepest under the floor")} cm under the floor`); // a fork went 44 cm through it
    assert.deepEqual(made.lines.filter((l) => l.ok !== true).map((l) => `${words}: ${sayLine(l)}`), []);
  }
  for (const kind of ALL_KINDS) assert.ok(factsText.includes(`${kind}: `), kind);
});
