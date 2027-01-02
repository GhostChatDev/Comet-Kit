// Machine parts asked in odd ways: what is written is what was asked, or a sentence says that it is not.
import test from "node:test";
import assert from "node:assert/strict";
import { partFromWords } from "../mech/words.mjs";
import { changeFeature } from "../mech/change.mjs";
import { libraryPart } from "../mech/library.mjs";
import { resolvePart } from "../mech/rules.mjs";
import { makePart } from "../mech/report.mjs";
import { loadEngine } from "../mech/engine.mjs";
import { stepIsWhole, stepOf } from "../mech/exact-files.mjs";

const near = (a, b, by, says) => assert.ok(Math.abs(a - b) <= by, `${says}: ${a} is not ${b}`);
const ball = { name: "ball", shape: "sphere", d: 20 }, pin = { name: "pin", shape: "cylinder", d: 8, h: 30 };
const TURNED = {
  "a turned ball and a pin": [{ ...ball, turn: [30, 0, 0] }, pin],
  "a ball lying on x and a bar": [{ ...ball, axis: "x" }, { name: "bar", shape: "cylinder", d: 8, h: 35, axis: "x" }],
  "two leaning balls": [{ name: "bar", shape: "cylinder", d: 8, h: 40, axis: "x" }, { ...ball, turn: [0, 40, 0], at: [0, 0, -8] }, { ...ball, name: "other", turn: [20, 0, 70], at: [40, 0, -10] }],
};
for (const [says, parts] of Object.entries(TURNED)) test(`STEP: ${says} comes back whole`, async () => {
  const cad = await loadEngine(), made = await makePart({ kind: "part", name: "turned", parts }, { files: true });
  assert.ok(made.ok, `${made.problems}`);
  const back = await cad.importSTEP(new Blob([made.files.step])), [low, high] = back.boundingBox.bounds;
  near(cad.measureVolume(back) / 1000, made.volumeCm3, 0.02, "volume in cm3");
  made.size.forEach((v, i) => near(high[i] - low[i], v, 0.05, "size"));
});

test("STEP: a file that lost a face is noticed", async () => {
  const cad = await loadEngine(), whole = cad.makeCylinder(4, 30), leaning = cad.makeSphere(10).translate(0, 0, 10).rotate(30, [0, 0, 0], [1, 0, 0]).fuse(cad.makeCylinder(4, 30));
  assert.equal(await stepIsWhole(cad, whole, await stepOf(cad, whole, "pin", "#888888")), true);
  assert.equal(await stepIsWhole(cad, leaning, await stepOf(cad, leaning, "ball", "#888888")), false);
  assert.equal(await stepIsWhole(cad, whole, "no file at all"), false);
});

const plate = (text) => { const read = partFromWords(text); assert.ok(read.recipe, `${text}: ${read.problem}`); return { ...read, p: read.recipe.params, holes: read.recipe.parts.find((s) => s.name === "screws")?.grid.count.reduce((a, b) => a * b, 1) ?? 0 }; };

test("words: every number keeps its own unit", () => {
  for (const [text, long, wide, thick] of [
    ["a plate 6 cm x 4 cm x 5 mm", 60, 40, 5], ["a plate 3 inch x 2 inch x 4 mm", 76.2, 50.8, 4], ['a plate 3" x 2" x 1/8"', 76.2, 50.8, 3.175], ["a plate 80 x 50 mm, 1/2 inch thick", 80, 50, 12.7],
    ["a plate 1,000 mm x 500 mm x 4 mm", 1000, 500, 4], ["a plate 8 by 5 by 0.4 cm", 80, 50, 4], ["a plate 80 x 50 x 4,5 mm", 80, 50, 4.5], ["a plate 3 1/2 inch x 2 inch x 1/4 inch", 88.9, 50.8, 6.35],
  ]) { const { p } = plate(text); near(p.long, long, 0.01, text); near(p.wide, wide, 0.01, text); near(p.thick, thick, 0.01, text); }
});

test("words: a hole that was asked is there, in its size", () => {
  for (const [text, count, d] of [["with 4 holes 5 mm", 4, 5], ["with 4 holes 5 mm diameter", 4, 5], ["with 4 M6x1 holes", 4, 6.6], ["with 4 M5 x 20 screws", 4, 5.5], ["with 4 1/4 inch holes", 4, 6.35], ["with four 6 mm holes", 4, 6]]) {
    const { p, holes } = plate(`a plate 80 x 50 x 4 mm ${text}`); assert.equal(holes, count, text); near(p.screw, d, 0.01, text);
  }
  assert.equal(plate("a plate 80 x 50 x 4 mm,4 M4 holes").holes, 4);
  for (const text of ["with a 10 mm hole", "with a hole of 10 mm", "with a 10 mm hole in the middle"]) assert.equal(plate(`a plate 80 x 50 x 4 mm ${text}`).p.bore, 10, text);
  const both = plate("a plate 80 x 50 x 4 mm with a 10 mm hole and 4 M4 holes"); assert.equal(both.p.bore, 10); assert.equal(both.holes, 4); assert.equal(both.p.screw, 4.5);
  const ring = partFromWords("a spacer 20 mm diameter, 8 mm hole, 15 mm high").recipe.params; assert.deepEqual([ring.across, ring.inside, ring.high], [20, 8, 15]);
  assert.equal(plate("a plate 80 x 50 x 4 mm with corner radius 5 mm").recipe.parts[0].round, 5); assert.ok(partFromWords("a plate 80 x 50 x 4 mm with corner radius 40 mm").problem);
});

test("words: what no drawing took up is named", () => {
  for (const [text, left] of [["a wheel 60 mm across with 4 M4 holes", /4 holes/], ["a knob 30 mm across with 12 teeth", /12 teeth/], ["a plate 80 x 50 x 4 mm and 30 mm high", /30 mm high/], ["a washer with 20 mm hub", /20 mm hub|hub/]]) {
    const read = partFromWords(text); assert.ok(read.problem || read.unknown.some((w) => left.test(w)), `${text}: ${JSON.stringify(read.unknown)}`);
  }
  assert.deepEqual(plate("a plate 80 x 50 x 4 mm with 4 M4 holes").unknown, []);
});

test("one change: a new size is made, anything else is refused and never made as a size", async () => {
  const recipe = { kind: "part", name: "plate", parts: [{ name: "plate", shape: "box", size: [60, 30, 5] }, { name: "holes", shape: "hole", d: 8, at: [-20, 0, 5], repeat: { count: 2, step: [40, 0, 0] } }] };
  for (const say of ["make hole 2 1 mm bigger", "make hole 2 smaller by 1 mm", "move hole 2 10 mm to the left", "make the plate 1 mm thicker", "remove hole 2 and 3 mm", "hole 2 should not be 6 mm", "turn hole 2 30 degrees"]) assert.match((await changeFeature(recipe, { say })).problem ?? "", /say the new size/, say);
  for (const [say, d] of [["make hole 2 6 mm", 6], ["make hole 2 1 cm", 10], ["make hole 2 0.5 inch", 12.7]]) { const made = await changeFeature(recipe, { say }); assert.ok(made.recipe, `${say}: ${made.problem}`); assert.equal(made.recipe.parts.at(-1).d, d, say); }
});

test("the library: a pitch is no length, and every screw it offers can be made", () => {
  for (const [text, long] of [["M20x2.5 hex bolt 60 mm long", 60], ["M16x2x80 bolt", 80], ["M5 x 20 socket head screw", 20], ["M8 bolt 30 mm long", 30]]) assert.equal(libraryPart(text).sizes?.length, long, text);
  assert.match(libraryPart("M8 x 1 x 30 bolt").problem, /pitch/);
  for (const iso of ["ISO 4017", "ISO 4762"]) for (const m of [3, 4, 5, 6, 8, 10, 12, 16, 20]) for (const long of [10, 75, 80, 120, 150, 200]) {
    const { recipe, notes, sizes } = libraryPart(`${iso} M${m} x ${long}`); assert.deepEqual(resolvePart(recipe).problems, [], `${iso} M${m} x ${long}`);
    if (iso === "ISO 4017" && sizes.threadLong < long) assert.ok(notes.some((n) => /only the last/.test(n)));
  }
});
