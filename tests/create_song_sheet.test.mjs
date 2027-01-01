// Songs, direction sheets and sprite people on the create page: what is measured is the finished file.   node --test tests/create_song_sheet.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { sayLine } from "../site/create/facts.js";
import { guess, toolOfRecipe } from "../site/create/guess.js";
import { readIndexed } from "../site/create/indexed.js";
import { heardIn } from "../site/create/make-song.js";
import { guideOf, makeAndMeasure } from "../site/create/makers.js";
import { CAST_WEARS, spread, thingsOf } from "../site/create/cast-wears.js";
import { namesOf } from "../site/sprite-colours.js";
import { toolOf } from "../site/tools-list.js";

const line = (fact, want, more) => ({ says: fact, fact, want, ...more }), wrong = (made) => { assert.equal(made.problem, undefined); return made.lines.filter((l) => l.ok !== true).map(sayLine); };
const size = (png) => { const v = new DataView(png.buffer, png.byteOffset); return [v.getUint32(16), v.getUint32(20)]; };

test("a song: length, the tempo heard in the sound, a loop without a click", async () => {
  const loop = await makeAndMeasure("song", { kind: "music", style: "chiptune", tempo: 140, length: 24, loop: true }, [line("length", 24, { give: 0.9 }), line("tempo", 140, { give: 1 }), line("loop", true), line("style", "chiptune"), line("bars", 14)]);
  assert.deepEqual(wrong(loop), []); assert.match(loop.files.WAV[0], /\.wav$/); assert.equal(loop.show.kind, "sound");
  const calm = await makeAndMeasure("song", { kind: "music", style: "calm", intensity: "quiet", length: 20 }, [line("tempo", 72, { give: 1 }), line("intensity", "quiet"), line("loop", false)]); assert.deepEqual(wrong(calm), []);
  assert.match((await makeAndMeasure("song", { kind: "sword" })).problem, /music/); assert.match((await makeAndMeasure("song", { kind: "music", style: "polka" })).problem, /style/);
});

test("the ear of the song is not fooled: a click, a hole and another tempo are heard", () => {
  const sr = 44100, n = sr * 12, beat = (bpm) => { const c = new Float32Array(n); for (let t = 0; t < 12; t += 60 / bpm) for (let i = 0; i < 4000 && Math.round(t * sr) + i < n; i += 1) c[Math.round(t * sr) + i] += 0.6 * Math.exp(-i / 900) * Math.sin(i / 20); return c; };
  const fine = beat(100), wrongTempo = heardIn(fine, fine, 110, true); assert.ok(Math.abs(wrongTempo.tempo - 100) < 0.5, `${wrongTempo.tempo}`);
  const click = beat(100); click[n - 1] = 0.5; click[0] = -0.3; assert.equal(heardIn(click, click, 100, true).click, true); assert.equal(heardIn(fine, fine, 100, true).click, false);
  const hole = beat(100); hole.fill(0, sr * 4, sr * 7); assert.ok(heardIn(hole, hole, 100, true).silence >= 2.9);
});

test("a ready thing or an own recipe from 4 or 8 sides, or as a strip for any angle", async () => {
  const barn = await makeAndMeasure("sheet", { kind: "sheet", of: "barn", directions: 8, scale: 2 }, [line("directions", 8), line("pictures", 8)]);
  assert.deepEqual(wrong(barn), []); const meta = JSON.parse(barn.files.JSON[1]); assert.deepEqual(size(barn.files.PNG[1]), [meta.cell[0], meta.cell[1] * 8]);
  const game = new TextDecoder().decode(await barn.files.Godot[1]()); assert.match(game, /clips\[clip\] if clips\[clip\] != "" else null/, "a thing without moves turns too: its rows have no move name");
  const gem = { name: "gem", size: [12, 12, 12], palette: { blue: "#3f6fa8" }, parts: [{ name: "gem", shape: "sphere", at: [1, 1, 1], size: [10, 10, 10], colour: "blue" }] };
  assert.deepEqual(wrong(await makeAndMeasure("sheet", { kind: "sheet", of: gem, directions: 4 }, [line("directions", 4)])), []);
  const strip = await makeAndMeasure("sheet", { kind: "sheet", of: "cart", directions: "any" }, [line("directions", "any"), line("slices", [5, 80])]); assert.deepEqual(wrong(strip), []); assert.ok(strip.files.PNG && strip.files.Light && strip.files.JSON);
  const night = await makeAndMeasure("sheet", { kind: "sheet", of: gem, hour: 22 }, [line("hour", 22), line("has gem", true), line("gem colour", "#3f6fa8")]); assert.deepEqual(wrong(night), []); assert.equal(wrong(await makeAndMeasure("sheet", { kind: "sheet", of: gem }, [line("has scarf", true), line("gem colour", "#ff0000")])).length, 2);
  const mill = await makeAndMeasure("sheet", { kind: "sheet", of: "windmill", directions: 4 }, [line("pictures", [8, 200])]); assert.deepEqual(wrong(mill), [], "what turns keeps turning");
  assert.match((await makeAndMeasure("sheet", { kind: "sheet", of: "spaceship" })).problem, /barn/); assert.match((await makeAndMeasure("sheet", { kind: "sheet", of: "barn", directions: 5 })).problem, /4, 8 or "any"/);
});

test("sprite people: new colours in every move and direction, the drawing untouched", async () => {
  const made = await makeAndMeasure("sprites", { kind: "sprite", who: "chef", colours: { apron: "#3f8a4a" }, show: "run" }, [line("who", "chef"), line("apron colour", "#3f8a4a"), line("directions", 8), line("moves", "run"), line("plays first", "run"), line("how many moves", 9)]);
  assert.deepEqual(wrong(made), []);
  // The colour list was changed, not the dots; and of the list only what the smith's apron owns: not his boots and gloves, which are of the same leather.
  const smith = await makeAndMeasure("sprites", { kind: "sprite", who: "smith", colours: { apron: "#2f5fa8" } }, [line("apron colour", "#2f5fa8")]); assert.deepEqual(wrong(smith), []);
  const plain = await readIndexed(new Uint8Array(fs.readFileSync(new URL("../pixel/people/sprites-new/smith.png", import.meta.url)))), now = await readIndexed(smith.files.PNG[1]), { parts } = JSON.parse(smith.files.JSON[1]);
  assert.deepEqual(now.dots, plain.dots); assert.deepEqual([now.width, now.height], [plain.width, plain.height]); const leather = parts.find((p) => p.name === "leather").places, own = new Set(Object.keys(spread("smith", { apron: "#2f5fa8" })).flatMap((n) => { const [name, at] = n.split("."), { places } = parts.find((p) => p.name === name); return at ? places[at] : Object.values(places).flat(); }));
  const other = Array.from({ length: plain.table.length / 3 }, (_, n) => n).filter((n) => [0, 1, 2].some((k) => plain.table[n * 3 + k] !== now.table[n * 3 + k])); assert.ok(other.length > 3); assert.deepEqual(other.filter((n) => !own.has(n)), [], "nothing else changes its colour"); assert.ok(leather.skirt.some((n) => other.includes(n)) && ![...leather.feet, ...leather.arms].some((n) => other.includes(n)));
  const odd = await makeAndMeasure("sprites", { kind: "sprite", who: "chef", colours: { wings: "#ffffff" } }); assert.equal(wrong(odd).length, 1, "a colour he does not have is a red line");
  // Found with a real AI: the hunter was "finished" with a red hood he does not wear, because the colour red was set.
  const hunter = (plan, who = "hunter") => makeAndMeasure("sprites", { kind: "sprite", who, colours: { [who === "hunter" ? "red" : "trim"]: "#c0202a" } }, plan);
  assert.match(wrong(await hunter([{ says: "a red hood", fact: "red colour", want: "#c0202a" }])).join(), /no hood on the hunter/); assert.equal(wrong(await hunter([line("has hood", true)])).length, 1);
  assert.deepEqual(wrong(await hunter([line("has hood", false), { says: "no hat", fact: "who", want: "hunter" }, { says: "a long bow", fact: "has bow", want: true }])), []); 
  // A real AI found this too: the rogue's hood is not his "trim", so a line that leans on the trim is wrong, and one that names the hood is right.
  const rogue = (colours, plan) => makeAndMeasure("sprites", { kind: "sprite", who: "rogue", colours }, plan); assert.equal(wrong(await rogue({ trim: "#c0202a" }, [{ says: "a red hood", fact: "trim colour", want: "#c0202a" }, line("has hood", true)])).length, 1);
  assert.deepEqual(wrong(await rogue({ hood: "#c0202a" }, [{ says: "a red hood", fact: "hood colour", want: "#c0202a" }, line("has hood", true)])), []);
  assert.match((await makeAndMeasure("sprites", { kind: "sprite", who: "dragon" })).problem, /knight/);
});

test("the guides say what there is, the checks can not be passed by silence, and plain words find the tool", async () => {
  const cast = JSON.parse(fs.readFileSync(new URL("../pixel/people/sprites-new/index.json", import.meta.url))).people.map((p) => p.name); assert.deepEqual(Object.keys(CAST_WEARS).sort(), cast.sort());
  // Every colour name in brackets is one this person really has.
  for (const who of cast) { const has = [...namesOf(JSON.parse(fs.readFileSync(new URL(`../pixel/people/sprites-new/${who}.json`, import.meta.url))).parts).keys()]; for (const [, names] of CAST_WEARS[who].matchAll(/\(([^)]*)\)/g)) for (const n of names.split(", ")) assert.ok(has.includes(n), `${who}: ${n}`); }
  // Two things that somebody may want in two colours never share a name.
  for (const [who, a, b] of [["chef", "hat", "jacket"], ["officer", "cap", "shirt"], ["officer", "shirt", "trousers"], ["runner", "headband", "top"], ["nurse", "shirt", "trousers"], ["mechanic", "cap", "toolbox"], ["bard", "cap", "tunic"], ["smith", "apron", "boots"], ["king", "crown", "cape"], ["clerk", "suit", "shoes"]]) { const things = thingsOf(who); assert.ok(things.has(a) && things.has(b), `${who}: ${a}, ${b}`); assert.deepEqual(things.get(a).filter((n) => things.get(b).includes(n)), [], `${who}: ${a} and ${b}`); }
  for (const [id, words] of [["song", ["chiptune", "boss", "last_phase", "tempo"]], ["sheet", ["barn", "windmill", "\"any\""]], ["sprites", ["swordsman", "apron", "cheer"]]]) {
    const { text, factWords } = await guideOf(id); for (const w of words) assert.ok(text.includes(w), `${id}: ${w}`); assert.ok(text.length < 14000, `${id}: ${text.length}`);
    assert.ok(toolOf(id).joined && toolOf(id).checks.length > 1 && factWords.length > 20);
  }
  for (const [idea, id] of [["a happy chiptune loop", "song"], ["calm music for a farm", "song"], ["the barn from 8 sides", "sheet"], ["a cart as a strip", "sheet"], ["a sprite sheet of the smith with a red apron", "sprites"], ["a pixel knight who walks in eight directions", "sprites"]]) assert.equal(guess(idea), id, idea);
  assert.deepEqual([{ kind: "music" }, { kind: "sheet" }, { kind: "sprite" }].map(toolOfRecipe), ["song", "sheet", "sprites"]);
});

test("a colour name that is not there is answered with what is there", async () => {
  const { readSprite } = await import("../site/ai-guides.js"), known = () => ["navy.body", "navy.legs", "dark.feet"], said = (n) => readSprite({ kind: "sprite", who: "officer", colours: { [n]: "#102030" } }, known).warnings;
  assert.deepEqual(said("blue.legs"), ['officer has no "blue.legs"; "legs" has navy.legs']); assert.deepEqual(said("dark.head"), ['officer has no "dark.head"; there is dark.feet']);
  assert.deepEqual(said("pink"), ['officer has no "pink"']); assert.deepEqual(said("navy.legs"), []);
});
