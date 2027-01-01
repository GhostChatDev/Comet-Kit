// Standard parts, whether a part can be made, and a STEP file opened again.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { libraryList, libraryPart } from "../mech/library.mjs";
import { canItBeMade } from "../mech/made.mjs";
import { inspectPart, measurePart } from "../mech/measure.mjs";
import { changeFeature } from "../mech/change.mjs";
import { fitParts } from "../mech/fit.mjs";
import { makePart } from "../mech/report.mjs";
import { resolvePart } from "../mech/rules.mjs";
import { setStepReader } from "../mech/import.mjs";

const near = (a, b, by = 0.002) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`), good = async (p) => { const r = await p; assert.equal(r.problem, undefined); return r; };
const part = (...parts) => ({ kind: "part", name: "t", parts }), box = (size, more) => ({ name: "block", shape: "box", size, ...more });
const PLATE = { kind: "part", name: "plate", material: "aluminium", parts: [{ name: "plate", shape: "box", size: [60, 30, 5], round: 4 }, { name: "boss", shape: "cylinder", d: 20, h: 15 }, { name: "holes", shape: "hole", d: 5.5, at: [-20, 0, 5], repeat: { count: 2, step: [40, 0, 0] } }] };

test("library: every size of every kind is a right recipe, and names its source", () => {
  assert.equal(Object.keys(libraryList()).length, 5);
  for (const m of [3, 4, 5, 6, 8, 10, 12, 16, 20]) for (const what of [`M${m} x 30 socket head screw`, `M${m} x 30 hex bolt`, `M${m} nut`, `M${m} washer`]) { const r = libraryPart(what); assert.deepEqual(resolvePart(r.recipe).problems, [], what); assert.match(r.source, /^ISO \d+/); }
  for (const b of [623, 624, 625, 626, 608, 6000, 6001, 6002, 6003, 6004, 6005, 6200, 6201, 6202, 6203, 6204, 6205]) { const r = libraryPart(`${b} bearing`); assert.deepEqual(resolvePart(r.recipe).problems, []); assert.ok(r.notes[0].includes("does not turn")); }
  assert.deepEqual(libraryPart("ISO 4762 M5x20").sizes, { d: 5, length: 20, headHigh: 5, headWide: 8.5, key: 4, socketDeep: 2.5, pitch: 0.8, threadLong: 20 });
  assert.deepEqual(libraryPart("608-2RS").sizes, { bore: 8, outside: 22, wide: 7 });
  assert.deepEqual(libraryPart("M6 screw 25 mm long").notes, ["guessed: a socket head cap screw"]); assert.match(libraryPart("M5 x 21 bolt").notes[0], /20 and 25/);
  for (const [ask, says] of [["M7 nut", /size: M3/], ["M5 screw", /how long/], ["a spring", /say what it is/], ["bearing 999", /which bearing/]]) assert.match(libraryPart(ask).problem, says);
});

test("library: a screw is as big as its table says and goes through its hole", async () => {
  const screw = libraryPart("M5 x 30 socket head screw"), m = await good(measurePart(screw.recipe));
  near(m.sizeMm[2], 35); near(m.sizeMm[0], 8.5);
  const long = libraryPart("M5 x 40 socket head screw").recipe; assert.deepEqual(long.parts.map((p) => p.name), ["head", "shank", "thread", "socket"]);
  const plate = part(box([20, 20, 6]), { name: "hole", shape: "hole", d: screw.holes.through, at: [0, 0, 6] }), fit = await good(fitParts(plate, screw.recipe, { at: [0, 0, 6] }));
  assert.equal(fit.relation, "touch", "the head lies on the plate");
  const ball = await good(inspectPart(libraryPart("608 bearing").recipe)); assert.deepEqual(ball.sizeMm, [22, 22, 7]); assert.ok(ball.holes.some((h) => h.d === 8));
});

test("can_it_be_made: print, CNC and sheet, with what is wrong by name and what was not checked", async () => {
  const flat = { ...PLATE, parts: [{ ...PLATE.parts[0], size: [60, 30, 3] }, { ...PLATE.parts[2], at: [-20, 0, 3] }] }, all = await good(canItBeMade(flat));
  for (const how of ["print", "cnc", "sheet"]) { assert.match(all[how].verdict, /^yes, as far as checked/, `${how}: ${JSON.stringify(all[how])}`); assert.ok(all[how].checks.some((c) => c.ok === "not checked")); }
  const pocket = part(box([40, 40, 20]), { name: "pocket", shape: "box", size: [20, 20, 30], at: [0, 0, 5], cut: true }), sharp = (await good(canItBeMade(pocket, { how: "cnc" }))).cnc;
  assert.match(sharp.verdict, /^no: inner corners are round$/); assert.match(sharp.checks[1].says, /pocket:/);
  pocket.parts[1].round = 4; assert.match((await good(canItBeMade(pocket, { how: "cnc" }))).cnc.verdict, /^yes/);
  const step = part(box([40, 40, 10]), { name: "up", shape: "box", size: [20, 40, 20] }); assert.match((await good(canItBeMade(step, { how: "cnc" }))).cnc.verdict, /^yes/, "a step is milled from the side");
  const cave = part(box([40, 40, 20]), { name: "cave", shape: "sphere", d: 12, at: [0, 0, 4], cut: true }); assert.match((await good(canItBeMade(cave, { how: "cnc" }))).cnc.verdict, /^no: a straight tool/);
  const tee = part({ name: "foot", shape: "box", size: [10, 30, 20] }, { name: "roof", shape: "box", size: [40, 30, 5], at: [0, 0, 20] }), print = (await good(canItBeMade(tee, { how: "print" }))).print;
  assert.match(print.verdict, /with support/); assert.match(print.checks.find((c) => c.rule === "overhangs").says, /900 mm².*roof:bottom.*laid on its \w+ side it is 0 mm²/);
  assert.match((await good(canItBeMade(part(box([300, 20, 5])), { how: "print" }))).print.verdict, /^no: size/);
  const edge = part(box([40, 40, 3]), { name: "near", shape: "hole", d: 4, at: [16, 0, 3] }, { name: "tiny", shape: "hole", d: 2, at: [0, 0, 3] });
  assert.match((await good(canItBeMade(edge, { how: "sheet" }))).sheet.verdict, /no: holes at least.*holes one thickness/);
  assert.equal((await good(canItBeMade(PLATE, { how: "sheet" }))).sheet.verdict, "not checked");
});

test("no sample is too thin to print", async () => {
  const dir = new URL("../mech/samples/", import.meta.url);
  for (const { file } of JSON.parse(fs.readFileSync(new URL("index.json", dir), "utf8"))) { const { wall } = await good(measurePart(JSON.parse(fs.readFileSync(new URL(file, dir), "utf8")))); assert.ok(wall.mm >= 1.2, `${file}: ${JSON.stringify(wall)}`); }
});

test("a STEP file is opened, measured the same, and worked on", async () => {
  const text = (await makePart(PLATE, { files: true })).files.step, files = { "plate.step": new TextEncoder().encode(text), "bad.step": new TextEncoder().encode("hello") };
  setStepReader((name) => { if (!files[name]) throw new Error(`there is no ${name}`); return files[name]; });
  const opened = { kind: "part", name: "again", material: "aluminium", parts: [{ name: "base", shape: "import", step: "plate.step" }] }, seen = await good(inspectPart(opened));
  assert.equal(seen.volumeMm3, 11835.337); assert.deepEqual(seen.holes.map((h) => [h.name, h.d, h.at[0]]), [["base bore 1", 5.5, -20], ["base bore 2", 5.5, 20]]);
  const more = structuredClone(opened); more.parts.push({ name: "extra", shape: "hole", d: 4, at: [0, 0, 15] }); near((await good(measurePart(more))).volumeMm3, 11835.337 - Math.PI * 4 * 15);
  for (const [d, volume] of [[6, 11835.337 - Math.PI / 4 * 5.75 * 5], [5, 11835.337 + Math.PI / 4 * 5.25 * 5]]) {
    const made = await good(changeFeature(opened, { say: `base bore 2 ${d} mm` })); near(made.compare.volumeMm3.after, volume);
    assert.deepEqual((await good(inspectPart(made.recipe))).holes.map((h) => h.d).sort(), [d, 5.5].sort());
  }
  assert.match((await measurePart({ ...opened, parts: [{ name: "b", shape: "import", step: "bad.step" }] })).problem, /could not be read|no solid/);
  assert.match(resolvePart({ ...opened, parts: [{ name: "b", shape: "import", step: "../x.step" }] }).problems[0], /plain name/);
  setStepReader(null); assert.match((await measurePart(opened)).problem, /own computer/);
});
