// A small game from one sentence: the list, each thing by its own tool, one world, one Godot project. One that fails is named and the others go on.
// node --test tests/create_game.test.mjs   (the last test opens the project in Godot when GODOT names the program)
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { create } from "../site/create/agent.js";
import { sayChanges, sayLine } from "../site/create/facts.js";
import { loose } from "../site/create/game-pack.js";
import { readGame } from "../site/create/game-rules.js";
import { clashes, layOut, lightOf, ringOf, RINGS } from "../site/create/game-world.js";
import { makeAndMeasure } from "../site/create/makers.js";
import { unzipped } from "../site/create/unzip.js";

const FARM = JSON.parse(fs.readFileSync(new URL("../site/create/games/small_farm.json", import.meta.url), "utf8")), of = (name) => FARM.things.find((t) => t.name === name);
const small = (...names) => ({ ...structuredClone(FARM), name: "Little farm", things: structuredClone(names.map(of)) });
const wrong = (made) => { assert.equal(made.problem, undefined); return made.lines.filter((l) => l.ok === false).map((l) => l.fact); };
/** An AI that answers by what it is asked for: a list of [words in the order, answer, answer, ...]. */
const actor = (...pairs) => { const asked = []; return { asked, ask: async (order) => { asked.push(order); const pair = pairs.find(([words]) => words.test(order.text)); assert.ok(pair?.length > 1, `nobody answers: ${order.text.slice(0, 300)}`); const answer = pair.length > 2 ? pair.splice(1, 1)[0] : pair[1]; if (answer instanceof Error) throw answer; return { text: JSON.stringify(answer), cost: 0.01 }; } }; };
const HUT = of("barn").recipe, SONG = of("song").recipe, ASKED = "a small farm game with a barn, a cow and a song";
const LIST = { kind: "game", name: "Little farm", style: "low", colours: FARM.colours, things: [{ name: "barn", role: "thing", tool: "thing", tall: 6, say: "a red barn" }, { name: "cow", role: "animal", tool: "thing", tall: 1.5, say: "a brown cow with horns" }, { name: "song", role: "music", tool: "song", say: "a calm song that loops" }], plan: [{ says: "a barn", fact: "has barn", want: true }, { says: "a cow", fact: "has cow", want: true }, { says: "a song", fact: "music", want: true }] };
const MAKERS = () => [[/a red barn/, { plan: [], recipe: HUT }], [/a brown cow/, { plan: [{ says: "horns", fact: "has horn", want: true }], recipe: of("cow").recipe }], [/a calm song/, { plan: [], recipe: SONG }]];

test("a list with a slip is refused with one sentence that says what to mend", () => {
  const said = (change) => { const g = small("barn", "cow"); change(g); return readGame(g).problem ?? ""; };
  assert.equal(readGame(FARM).problem, undefined);
  for (const [change, words] of [[(g) => { g.things = []; }, /thing/], [(g) => { g.style = "oil"; }, /style/], [(g) => { g.things[1].name = "barn"; }, /barn/], [(g) => { g.things[0].tool = "crusher"; }, /tool|crusher/], [(g) => { g.things[0].role = "king"; }, /role|king/], [(g) => { g.things = Array.from({ length: 15 }, (_, i) => ({ ...g.things[0], name: `t${i}` })); }, /14/]]) assert.match(said(change), words);
});

test("nothing stands in something else, and everything that was put somewhere stays near it", () => {
  const box = (name, at, w = 3, role = "thing") => ({ name, role, at, turn: 0, size: { low: [-w / 2, 0, -w / 2], high: [w / 2, 2, w / 2] }, scale: 1 });
  const crowd = [box("player", undefined, 0.6, "player"), ...Array.from({ length: 9 }, (_, i) => box(`hut ${i}`, [i % 2, -5]))], { placed, moved } = layOut(crowd);
  assert.equal(clashes(placed), 0); assert.equal(placed.length, 10); assert.ok(moved.length >= 7); assert.ok(placed.every((p) => Math.hypot(...p.at) <= 40));
  const two = structuredClone(placed); two[2].at = [...two[1].at]; two[2].turn = two[1].turn; assert.ok(clashes(two) > 0, "the check itself sees two things in each other");
  const rings = RINGS.names.map((_, i) => ringOf(i, [1920, 1080])); for (let i = 1; i < rings.length; i += 1) assert.ok(rings[i].radius < rings[i - 1].radius, "what is nearer hides what is farther");
  assert.ok(lightOf("day", "#e8eef6")[1] < lightOf("day", "#86a95c")[1] * 0.8, "a white snowman is still seen on snow"); assert.deepEqual(lightOf("nobody knows", "#86a95c"), lightOf("day", "#86a95c"));
});

test("whoever is steered can jump, also when the recipe forgot it", async () => {
  const game = small("farmer"); delete game.things[0].recipe.moves; const made = await makeAndMeasure("pack", game, []); assert.deepEqual(wrong(made), []); assert.deepEqual(made.show.moves.map(([m]) => m), ["jump", "strike"]);
});

test("the project holds every file it names, and names every file it holds", async () => {
  const made = await makeAndMeasure("pack", small("farmer", "barn", "cow", "song"), [{ says: "a cow", fact: "has cow", want: true }, { says: "a hen", fact: "has hen", want: true }, { says: "the farmer walks", fact: "player walks", want: true }, { says: "as tall as a cow", fact: "cow: height", want: [1.3, 1.7] }]);
  assert.deepEqual(wrong(made), ["has hen"]); const files = new Map((await unzipped(await made.files.Godot[1]())).map((f) => [f.name.replace(/^[^/]+\//, ""), f.bytes]));
  for (const name of ["project.godot", "main.tscn", "main.gd", "barn.glb", "cow.glb", "farmer.glb", "song.wav"]) assert.ok(files.has(name), name);
  assert.deepEqual(loose(files), { missing: [], unused: [] }); files.delete("cow.glb"); files.set("hen.glb", new Uint8Array(4)); const open = loose(files); assert.match(open.missing.join(), /cow\.glb/); assert.match(open.unused.join(), /hen\.glb/);
});

test("the checks see another style, strange colours and a thing that did not come out", async () => {
  const game = small("barn", "cow"); game.things.push({ ...structuredClone(of("tree")), recipe: { kind: "house", of: "tree", look: "toy" } }); game.things[1].recipe.palette = { ...game.things[1].recipe.palette, cream: "#20e0ff", brown: "#ff20e0" }; game.missing = [{ name: "hen", why: "it did not come out" }];
  const made = await makeAndMeasure("pack", game, []), found = wrong(made); for (const fact of ["missing things", "things outside the colours"]) assert.ok(found.includes(fact), `${fact}: ${found}`);
  assert.ok(found.includes("things of another style") || made.warnings.some((w) => /tree/.test(w)), "a toy tree among flat things is seen"); assert.ok(made.warnings.some((w) => /^hen is missing/.test(w)));
});

test("one sentence: a list, every thing by its own tool, each told as soon as it is ready, then one game", async () => {
  const ai = actor([/a small farm game/, { tool: "pack", why: "Several things in one world." }, LIST], ...MAKERS()), steps = [];
  const got = await create(ASKED, { ask: ai.ask, tell: (s) => { steps.push([s.at, s.name, Boolean(s.made)]); } });
  assert.equal(got.stop, undefined); assert.deepEqual(got.made.lines.filter((l) => l.ok === false).map(sayLine), []); assert.equal(got.done, true); assert.equal(got.id, "pack"); assert.deepEqual(got.recipe.things.map((t) => t.name), ["barn", "cow", "song"]);
  assert.deepEqual(steps.filter(([at]) => at === "ready"), [["ready", "barn", true], ["ready", "cow", true], ["ready", "song", true]]); assert.ok(Math.abs(got.cost - 0.05) < 1e-9, `${got.cost}`);
  assert.ok(ai.asked.filter((o) => /a red barn|a brown cow/.test(o.text)).every((o) => o.text.includes(FARM.colours[0])), "each maker hears the colours of the game"); assert.match(ai.asked.find((o) => /a brown cow/.test(o.text)).text, /1\.5 m tall.*looks to the front/);
});

test("one that fails does not stop the others, is named, and the game is then not called finished", async () => {
  const ai = actor([/^Make: a small/, LIST], ...MAKERS().filter(([w]) => !w.test("a brown cow")), [/a brown cow/, { cannot: "No cow today." }]), got = await create(ASKED, { ask: ai.ask, only: "pack" });
  assert.equal(got.done, false); assert.deepEqual(got.recipe.things.map((t) => t.name), ["barn", "song"]); assert.deepEqual(got.recipe.missing.map((m) => m.name), ["cow"]); assert.match(got.recipe.missing[0].why, /No cow today/);
  assert.ok(wrong(got.made).includes("missing things") && wrong(got.made).includes("has cow")); assert.ok((await got.made.files.Godot[1]()).length > 1000, "what is there can be taken along");
  const limit = actor([/^Make: a small/, LIST], ...MAKERS().filter(([w]) => w.test("a red barn")), [/a brown cow|a calm song/, new Error("Stopped by your limit")]), part = await create(ASKED, { ask: limit.ask, only: "pack" });
  assert.deepEqual(part.recipe.things.map((t) => t.name), ["barn"]); assert.equal(part.recipe.missing.length, 2); assert.match(part.recipe.missing[0].why, /limit/);
  const none = await create(ASKED, { ask: actor([/./, { kind: "game", things: "?" }]).ask, only: "pack" }); assert.match(none.stop, /list of the game did not come out/);
});

test("the next sentence makes only what it touches", async () => {
  const now = { id: "pack", recipe: small("barn", "cow", "song"), plan: LIST.plan, asked: [ASKED] }, keep = JSON.stringify(now.recipe.things);
  const ai = actor([/^The game now/, { remove: ["song"], place: [{ name: "cow", at: [4, 2] }], ground: "#90b060", plan: [] }]), got = await create("no song, and the cow more to the right", { ask: ai.ask, now });
  assert.equal(ai.asked.length, 1, "nothing was made anew"); assert.equal(sayChanges(got.changed, true), 'Changed: ground "#86a95c" → "#90b060"; cow stands otherwise; song is gone. Everything else stayed.'); assert.deepEqual(got.recipe.things.map((t) => t.name), ["barn", "cow"]); assert.deepEqual(got.recipe.things[1].at, [4, 2]); assert.deepEqual(got.recipe.things[0], now.recipe.things[0]); assert.equal(JSON.stringify(now.recipe.things), keep, "the older one stays as it was");
  const blue = structuredClone(of("cow").recipe); blue.palette.red = "#3f6fa8"; const two = actor([/^The game now/, { change: [{ name: "cow", say: "a blue collar" }] }], [/a blue collar/, { plan: [], recipe: blue }]), later = await create("give the cow a blue collar", { ask: two.ask, now });
  assert.equal(later.recipe.things.find((t) => t.name === "cow").recipe.palette.red, "#3f6fa8"); assert.equal(two.asked.length, 2); assert.equal(sayChanges(later.changed, true), "Changed: cow is made anew. Everything else stayed.");
  // What was said last counts: night takes the place of sunset, and a line that is no longer true goes; what was not touched stays.
  const sunny = { id: "pack", recipe: small("barn", "sky", "song"), asked: ["a farm at sunset with a song"], plan: [{ says: "sunset", fact: "mood", want: "sunset" }, { says: "a sky at sunset", fact: "has sky", want: true }, { says: "a song", fact: "music", want: true }] };
  const day = actor([/^The game now/, { change: [{ name: "sky", say: "the meadow by day" }], untrue: ["A sky at sunset"], plan: [{ says: "by day", fact: "mood", want: "day" }] }], [/the meadow by day/, { plan: [], recipe: { kind: "background", scene: "meadow" } }]), noon = await create("make it day", { ask: day.ask, now: sunny });
  assert.equal(noon.done, true, noon.made?.lines.filter((l) => l.ok === false).map(sayLine).join()); assert.deepEqual(noon.plan.slice(0, 2).map((l) => [l.says, Boolean(l.guessed)]), [["a song", false], ["by day", false]]);
  const no = await create("x", { ask: actor([/^The game now/, { change: [{ name: "pig", say: "pink" }] }]).ask, now }); assert.match(no.stop, /^Nothing was changed\. .*no "pig"/);
});

test("the small farm opens in Godot without an error", { skip: !process.env.GODOT && "GODOT does not name a program" }, async () => {
  const made = await makeAndMeasure("pack", FARM, [{ says: "opens", fact: "Godot errors", want: 0 }]); assert.deepEqual(wrong(made), [], made.warnings.join("\n"));
  const slip = (await import("../site/create/godot-run.js")).godotSays, files = new Map((await unzipped(await made.files.Godot[1]())).map((f) => [f.name.replace(/^[^/]+\//, ""), f.bytes]));
  files.set("main.gd", new TextEncoder().encode("extends Node3D\nfunc _ready() -> void:\n\tnobody_knows_this()\n")); assert.ok((await slip(files)).errors.length, "the check itself sees a slip");
});
