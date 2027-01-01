// The steps of the create page: measure, correct, change, and never call a wrong thing finished.   node --test tests/create_steps.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { changes, judge, keepSaid, readPlan, sayLine } from "../site/create/facts.js";
import { guideOf, joined, makeAndMeasure } from "../site/create/makers.js";
import { create, textToCopy } from "../site/create/agent.js";
import { openRouter } from "../site/create/openrouter.js";
import { toolOf } from "../site/tools-list.js";

const HOLES = (d) => ({ name: "holes", shape: "hole", d, at: [-20, 0, 5], repeat: { count: 2, step: [40, 0, 0] } });
const PLATE = (d = 5.5) => ({ kind: "part", name: "plate", material: "aluminium", parts: [{ name: "plate", shape: "box", size: [60, 30, 5], round: 4 }, HOLES(d)] });
const PLAN = [{ says: "60 mm wide", fact: "width", want: 60 }, { says: "two holes of 5.5 mm", fact: "hole 5.5", want: 2 }, { says: "holes 40 mm apart", fact: "from holes 1 to holes 2", want: 40, guessed: true }];
const HUT = { heightCm: 12, name: "hut", size: [20, 20, 20], palette: { red: "#b5402f", cream: "#ede0c4" }, parts: [{ name: "wall", shape: "box", at: [2, 2, 0], size: [16, 16, 10], colour: "cream" }, { name: "roof", shape: "gable", along: "y", at: [1, 1, 10], size: [18, 18, 9], colour: "red" }] };
const COIN = { kind: "pixel", name: "gem", size: [16, 16], parts: [{ name: "a", shape: "ellipse", at: [3, 3], size: [9, 9], colour: "#3f6fa8" }] };
const BAKER = { kind: "person", name: "Baker", body: "woman", tall: 1.62, hair: { style: "bun", colour: "#2b1d1f" }, top: { style: "shirt", colour: "#e8e0d0" }, legs: { style: "trousers", colour: "#4a5560" }, shoes: { style: "boots", colour: "#3a2a20" } };
/** An AI that gives these answers, one after another, and keeps what it was asked. */
const actor = (...answers) => { const asked = []; return { asked, ask: async (order) => { asked.push(order); assert.ok(answers.length, `asked once too often: ${order.text.slice(-300)}`); return { text: JSON.stringify(answers.shift()), cost: 0.01 }; } }; };
const right = (made) => { assert.equal(made.problem, undefined); assert.deepEqual(made.lines.filter((l) => l.ok !== true).map(sayLine), []); return made; };

test("a line is green only when it was measured and fits", async () => {
  const { plan, problems } = readPlan([{ says: "a", fact: "n", want: 2 }, { says: "b", fact: "w", want: [1, 3] }, { says: "c", fact: "t", want: true }, { says: "d", fact: "s", want: "Red" }, { says: "e", fact: "list", want: "x" }, { says: "f", fact: "nobody knows", want: 1 }, { says: "bad" }, { fact: "n", want: null }]);
  assert.equal(problems.length, 2);
  const got = (facts) => judge(plan, (f) => facts[f]).then((l) => l.map((x) => x.ok));
  assert.deepEqual(await got({ n: 2, w: 3, t: true, s: "red", list: ["y", "x"] }), [true, true, true, true, true, null]);
  assert.deepEqual(await got({ n: 3, w: 3.1, t: false, s: "blue", list: [] }), [false, false, false, false, false, null]);
  assert.deepEqual(changes(PLATE(5.5), PLATE(6)), [["parts.holes.d", 5.5, 6]]); assert.deepEqual(changes(PLATE(), PLATE()), []);
});

test("every joined tool makes its example and passes its own checks; a broken recipe gives one sentence", async () => {
  const good = { house: { kind: "house", of: "chair", look: "low" }, part: PLATE(), thing: HUT, pixel: COIN, sound: { kind: "coin", seed: 3 }, person: BAKER, hero: { kind: "hero", words: "red ninja" }, moves: { kind: "hero", words: "knight", show: "wave" }, people: { kind: "people", hair: "bob" }, painted: { kind: "painted", who: "baker", age: 40, apron: ["#f4efe2"] }, song: { kind: "music", style: "calm", length: 12 }, sheet: { kind: "sheet", of: "cart" }, sprites: { kind: "sprite", who: "smith", colours: { shirt: "#3a6a8a" } }, background: { kind: "background", scene: "desert" } };
  assert.deepEqual([...Object.keys(good), "crusher", "pack"].sort(), [...joined].sort(), "the crusher needs its program: tests/create_crusher.test.mjs; a game has its own: tests/create_game.test.mjs");
  for (const [id, recipe] of Object.entries(good)) {
    const made = right(await makeAndMeasure(id, recipe)); assert.equal(made.lines.length, toolOf(id).checks.length); assert.ok(made.size);
    for (const kind of Object.keys(made.files)) assert.ok(toolOf(id).gives.includes(kind), `${id} ${kind}`);
    const guide = await guideOf(id); assert.ok(guide.text.length > 500 && guide.factWords);
    const broken = await makeAndMeasure(id, { kind: recipe.kind, parts: "?" }); assert.ok(broken.problem || broken.lines.some((l) => l.ok === false), id);
  }
  right(await makeAndMeasure("part", PLATE(), [...PLAN, { says: "can be printed", fact: "can be printed", want: true }, { says: "hole width", fact: "holes 2.d", want: 5.5 }]));
  right(await makeAndMeasure("thing", HUT, [{ says: "12 cm high", fact: "height", want: 12 }, { says: "a roof", fact: "has roof", want: true }]));
  const roof = async (want) => (await makeAndMeasure("thing", HUT, [{ says: "the roof", fact: "roof colour", want }, { says: "a wheel", fact: "wheel colour", want: "#ff0000" }])).lines.slice(0, 2).map((l) => l.ok), now = (await makeAndMeasure("thing", HUT, [{ says: "the roof", fact: "roof colour", want: "#000001" }])).lines[0].got;
  assert.deepEqual(await roof(now[0]), [true, null], "the colour of a named part is measured; a part that is not there is never green"); assert.deepEqual(await roof("#000001"), [false, null]);
  right(await makeAndMeasure("person", BAKER, [{ says: "1.62 m", fact: "height", want: 1.62 }, { says: "a bun", fact: "hair", want: "bun" }, { says: "no hat", fact: "hat", want: "none" }]));
});

test("the checks find what is wrong: a floating roof, a loose block, a full background, a word nobody knows", async () => {
  const wrong = async (id, recipe) => (await makeAndMeasure(id, recipe)).lines.filter((l) => l.ok === false).map((l) => l.fact);
  const high = structuredClone(HUT); high.parts[1].at[2] = 11; assert.deepEqual(await wrong("thing", high), ["floating pieces"]);
  const coin = structuredClone(HUT); coin.size[0] = 30; coin.parts.push({ name: "coin", shape: "cylinder", at: [24, 4, 0], size: [3, 3, 1], colour: "red" }, { name: "on it", shape: "box", at: [24, 4, 1], size: [3, 3, 2], colour: "cream" }); assert.deepEqual(await wrong("thing", coin), [], "what lies on the floor does not float");
  const up = structuredClone(HUT); up.parts.forEach((p) => { p.at[2] += 1; }); up.size[2] = 22; assert.deepEqual(await wrong("thing", up), ["stands on the floor"]);
  const loose = PLATE(); loose.parts.push({ name: "far", shape: "box", size: [5, 5, 5], at: [50, 0, 0] }); assert.deepEqual(await wrong("part", loose), ["pieces"]);
  assert.deepEqual(await wrong("pixel", { ...COIN, parts: [{ name: "a", shape: "rect", at: [0, 0], size: [16, 16], colour: "#3f6fa8" }] }), ["background is right"]);
  assert.deepEqual(await wrong("person", { ...BAKER, wings: 2 }), ["words not understood"]);
});

test("idea, plan, make, measure, correct: a wrong hole is mended, and the cost is added up", async () => {
  const ai = actor({ tool: "part", why: "It needs exact holes." }, { plan: PLAN, recipe: PLATE(5) }, { plan: PLAN, recipe: PLATE(5.5) }), steps = [];
  const got = await create("a plate with two 5.5 holes", { ask: ai.ask, tell: (s) => steps.push(s.at) });
  assert.equal(got.done, true); assert.equal(got.tries, 2); assert.equal(got.id, "part"); assert.ok(Math.abs(got.cost - 0.03) < 1e-9);
  assert.deepEqual(steps, ["pick", "write", "make", "measured", "make", "measured"]);
  assert.match(ai.asked[2].text, /\[WRONG\] two holes of 5.5 mm: wanted 2, measured 0/); assert.match(ai.asked[1].system, /hole 5\.5/);
});

test("after 3 tries the best one is shown and is not called finished", async () => {
  const ai = actor({ plan: PLAN, recipe: PLATE(5) }, { plan: PLAN, recipe: { kind: "part", name: "x", parts: [] } }, { plan: PLAN, recipe: { ...PLATE(5), parts: [{ name: "plate", shape: "box", size: [50, 30, 5] }, HOLES(5)] } });
  const got = await create("a plate", { ask: ai.ask, only: "part" });
  assert.equal(got.done, false); assert.equal(got.tries, 1); assert.deepEqual(got.made.lines.filter((l) => l.ok === false).map((l) => l.fact), ["hole 5.5"]);
  const none = await create("a plate", { ask: actor({}, {}, {}).ask, only: "part" }); assert.match(none.stop, /3 tries/); assert.equal(none.picture, true);
});

test("the next sentence changes the same thing, and what changed is counted by code", async () => {
  const ai = actor({ plan: [{ says: "two holes of 6 mm", fact: "hole 6", want: 2 }, PLAN[0]], recipe: PLATE(6) });
  const got = await create("holes 6 mm", { ask: ai.ask, now: { id: "part", recipe: PLATE(5.5), plan: PLAN } });
  assert.equal(got.done, true); assert.deepEqual(got.changed, [["parts.holes.d", 5.5, 6]]); assert.match(ai.asked[0].text, /keep every other word/);
  const hair = await create("longer hair", { ask: actor({ recipe: { ...BAKER, hair: { style: "long", colour: "#2b1d1f" } }, plan: [{ says: "long hair", fact: "hair", want: "long" }] }).ask, now: { id: "person", recipe: BAKER, plan: [] } });
  assert.equal(hair.done, true, JSON.stringify(hair.made?.lines)); assert.deepEqual(hair.changed, [["hair.style", "bun", "long"]]);
});

test("the look: an opinion is kept as an opinion, and a poor shape is never finished", async () => {
  const look = () => ["data:image/png;base64,AA=="], plan = [{ says: "a roof", fact: "has roof", want: true }], tall = structuredClone(HUT); tall.heightCm = 14;
  const ai = actor({ plan, recipe: HUT }, { good: false, opinion: "Too low.", recipe: tall }, { good: true, opinion: "Clearly a hut." }), got = await create("a hut", { ask: ai.ask, only: "thing", look });
  assert.deepEqual([got.done, got.opinion, got.recipe.heightCm, ai.asked[1].pictures.length], [true, "Clearly a hut.", 14, 1]);
  const poor = await create("a hut", { ask: actor({ plan, recipe: HUT }, { good: false, opinion: "It is a box." }).ask, only: "thing", look }); assert.equal(poor.done, false); assert.equal(poor.opinion, "It is a box.");
  for (const [answer, says] of [[{ cannot: "There is no rolling pin." }, /no rolling pin/], ["what?", /no clear opinion/], [{ opinion: "Hm." }, /Hm/]]) { const no = await create("a hut", { ask: actor({ plan, recipe: HUT }, answer).ask, only: "thing", look }); assert.equal(no.done, false); assert.match(no.opinion, says); }
});

test("a mended shape keeps its better guess, what the person said stays, and an old fault is not forgotten", async () => {
  const look = () => ["data:image/png;base64,AA=="], said = { says: "60 mm wide", fact: "width", want: 60 }, guess = { says: "a closed hole", fact: "holes", want: 2, guessed: true }, open = { kind: "part", name: "plate", parts: [{ name: "plate", shape: "box", size: [60, 30, 5] }] };
  assert.deepEqual(keepSaid([said, guess], [{ ...said, want: 50 }, { says: "no hole", fact: "holes", want: 0 }]), [said, { says: "no hole", fact: "holes", want: 0, guessed: true }]);
  const ai = actor({ plan: [said, guess], recipe: PLATE() }, { good: false, opinion: "It must be open.", plan: [{ ...said, want: 50 }, { ...guess, want: 0 }], recipe: open }, { good: true, opinion: "Open now." }), got = await create("an open plate", { ask: ai.ask, only: "part", look });
  assert.deepEqual([got.done, got.recipe.parts.length, got.plan.map((l) => l.want)], [true, 1, [60, 0]]); assert.deepEqual(got.asked, ["an open plate"]);
  const poor = { id: "part", recipe: PLATE(), plan: [said], asked: ["an open plate"], done: false, opinion: "It is closed." }, next = actor({ plan: [said], recipe: PLATE(6) }, { good: false, opinion: "Still closed." }), later = await create("holes 6 mm", { ask: next.ask, now: poor, look });
  assert.equal(later.done, false); for (const { text } of next.asked) assert.match(text, /"an open plate", then "holes 6 mm"[^]*not good yet: It is closed/);
  const end = await create("wider", { ask: actor({ cannot: "It is as wide as it can be." }).ask, now: poor }); assert.match(end.stop, /^Nothing was changed\. It is as wide/); assert.equal(end.picture, false);
  for (const id of joined) assert.doesNotMatch((await guideOf(id)).text, /My wish|describe here/);
});

test("what this box can not do is said, with the way out, and nothing is made up", async () => {
  const one = (...a) => create("x", { ask: actor(...a).ask });
  const heavy = await one({ tool: "crusher", why: "a light model" }); assert.match(heavy.stop, /needs Rust on your computer, so nothing was made/); assert.match(heavy.sentence, /crusher\/README\.md/);
  const keep = [process.env.COMET_BLENDER, process.env.COMET_PYTHON]; process.env.COMET_BLENDER = process.env.COMET_PYTHON = "/nowhere/at-all";
  const house = await one({ tool: "house", why: "a cottage" }, { plan: [{ says: "of clay", fact: "look", want: "clay" }], recipe: { kind: "house", of: "cottage", look: "clay" } }); ["COMET_BLENDER", "COMET_PYTHON"].forEach((k, i) => { if (keep[i] === undefined) delete process.env[k]; else process.env[k] = keep[i]; });
  assert.match(house.stop, /needs Blender, and there is none on this computer, so nothing was made/); assert.match(house.sentence, /things\/GUIDE\.md/); assert.ok(!house.made);
  assert.match((await one({ tool: "pack", why: "a game" }, { cannot: "A flat game is not made here." })).stop, /A flat game/);
  const no = await one({ cannot: "A real face is beyond this." }); assert.equal(no.picture, true); assert.equal((await create("x", { only: "sprites", ask: actor({ cannot: "No hood." }).ask })).picture, false, "a photo is no way to a pixel person"); assert.match((await one({ tool: "toString" })).stop, /did not name a tool/);
  assert.match(await textToCopy("a hook", { id: "part" }), /Make: a hook$/);
});

test("the key goes only to openrouter.ai, the cost is kept, and the limit stops before anything is sent", async () => {
  const sent = [], answer = (body, ok = true, status = 200) => ({ ok, status, json: async () => body }), list = { data: [{ id: "anthropic/claude-sonnet-5.6", pricing: { prompt: "0.000002", completion: "0.00001" } }] };
  let reply = answer({ choices: [{ message: { content: "{}" } }], usage: { cost: 0.0123 } });
  const ai = openRouter({ fetcher: async (url, how) => { sent.push([url, how]); return url.endsWith("/models") ? answer(list) : reply; } }), order = { system: "s", text: "t", most: 1000 };
  await assert.rejects(ai.ask(order), /no key/); assert.equal(sent.length, 0);
  ai.setKey(" made-up-for-this-test "); assert.deepEqual(await ai.ask(order), { text: "{}", cost: 0.0123 }); assert.equal(ai.spent, 0.0123);
  assert.ok(sent.every(([url]) => url.startsWith("https://openrouter.ai/"))); assert.equal(sent[0][1], undefined, "the price list is asked without the key"); assert.equal(sent[1][1].headers.Authorization, "Bearer made-up-for-this-test");
  assert.doesNotMatch(JSON.stringify(ai), /made-up/);
  reply = answer({ choices: [], usage: { prompt_tokens: 1000, completion_tokens: 100 } }); assert.ok(Math.abs((await ai.ask(order)).cost - 0.003) < 1e-9);
  const before = sent.length; ai.setLimit(0.02); await assert.rejects(ai.ask(order), /Stopped by your limit/); assert.equal(sent.length, before);
  ai.setLimit(5); reply = answer({}, false, 401); await assert.rejects(ai.ask(order), /does not know this key/); ai.forget(); await assert.rejects(ai.ask(order), /no key/);
});
