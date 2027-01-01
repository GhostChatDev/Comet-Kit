// The tools that measure: every answer here is known by hand, none is read from a picture.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { inspectPart, measurePart } from "../mech/measure.mjs";
import { comparePart } from "../mech/compare.mjs";
import { changeFeature } from "../mech/change.mjs";
import { fitParts } from "../mech/fit.mjs";
import { resolvePart } from "../mech/rules.mjs";

const PI = Math.PI, near = (a, b, by = 0.002) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
const PLATE = { kind: "part", name: "plate", material: "aluminium", params: { gap: 40 }, parts: [
  { name: "plate", shape: "box", size: [60, 30, 5], round: 4 }, { name: "boss", shape: "cylinder", d: 20, h: 15 },
  { name: "holes", shape: "hole", d: 5.5, at: ["-gap/2", 0, 5], repeat: { count: 2, step: ["gap", 0, 0] } }] };
const part = (...parts) => ({ kind: "part", name: "t", parts }), box = (size, more) => ({ name: "block", shape: "box", size, ...more });
const good = async (promise) => { const r = await promise; assert.equal(r.problem, undefined); return r; };

test("inspect: every hole, face and edge has a name and a size", async () => {
  const seen = await good(inspectPart(PLATE));
  assert.deepEqual(seen.holes, [{ name: "holes 1", d: 5.5, depth: 5, through: true, at: [-20, 0, 5], axis: "z" }, { name: "holes 2", d: 5.5, depth: 5, through: true, at: [20, 0, 5], axis: "z" }]);
  assert.deepEqual(seen.posts, [{ name: "boss", d: 20, high: 10, at: [0, 0, 15], axis: "z" }]);
  assert.equal(seen.rounds.length, 4); assert.ok(seen.rounds.every((r) => r.r === 4 && r.name.startsWith("plate:round")));
  const names = seen.faces.map((f) => f.name);
  for (const name of ["plate:top", "plate:left", "plate:right", "plate:front", "plate:back", "plate:bottom", "boss:top"]) assert.ok(names.includes(name), `${name} in ${names}`);
  near(seen.faces.find((f) => f.name === "boss:top").area, 100 * PI, 0.01);
  assert.equal(new Set(names).size, names.length, "no name twice");
  assert.equal(seen.edges.length, 33); assert.equal(new Set(seen.edges.map((e) => e.name)).size, 33);
  const foot = seen.edges.find((e) => e.name === "plate:top + boss:round"); assert.equal(foot.d, 20); near(foot.length, 20 * PI);
});

test("inspect: blind holes, counterbores, bores, and a fillet by the name of its step", async () => {
  const seen = await good(inspectPart(part(box([40, 40, 20]), { name: "blind", shape: "hole", d: 6, depth: 8, at: [-10, 0, 20] }, { name: "screw", shape: "hole", d: 5.5, counterbore: { d: 10, depth: 4 }, at: [10, 0, 20] },
    { name: "side", shape: "hole", d: 4, axis: "x", depth: 5, at: [20, 10, 10] }, { name: "soft", shape: "fillet", edges: "block:upright", r: 3 })));
  const by = Object.fromEntries(seen.holes.map((h) => [h.name, h]));
  assert.deepEqual([by.blind.depth, by.blind.through], [8, false]);
  assert.deepEqual([by.screw.d, by.screw.through, by.screw.counterbore], [5.5, true, { d: 10, depth: 4 }]);
  assert.deepEqual([by.side.axis, by.side.at, by.side.through], ["x", [20, 10, 10], false]);
  assert.ok(seen.rounds.length === 4 && seen.rounds.every((r) => r.name.startsWith("soft ") && r.r === 3), JSON.stringify(seen.rounds));
  const ring = await good(inspectPart(part({ name: "ring", shape: "tube", d: 20, inner: 10, h: 5 })));
  assert.deepEqual([ring.holes[0].name, ring.holes[0].d, ring.posts[0].name], ["ring bore", 10, "ring"]);
});

test("measure: size, volume, weight, middle, thinnest wall; distance and angle between two named things", async () => {
  const all = await good(measurePart(PLATE));
  assert.deepEqual(all.sizeMm, [60, 30, 15]); near(all.volumeMm3, 11835.337); near(all.grams, 11835.337 / 1000 * 2.7, 0.01); assert.deepEqual(all.wall.mm, 5);
  near(all.middle[2], ((11835.337 - 1000 * PI) * 2.5 + 1000 * PI * 10) / 11835.337); // plate below, 10 mm of boss above it
  const between = async (from, to, recipe = PLATE) => good(measurePart(recipe, { from, to }));
  near((await between("holes 1", "holes 2")).centres, 40); near((await between("hole 1", "hole 2")).gap, 34.5);
  near((await between("plate:left", "plate:right")).distance, 60); near((await between("plate:bottom", "boss:top")).distance, 15);
  near((await between("holes 2", "plate:right")).centre, 10); near((await between("plate:top", "plate:left")).angle, 90);
  const ramp = part(box([20, 20, 10]), { name: "ramp", shape: "box", size: [60, 60, 10], turn: [0, 30, 0], at: [0, 0, 8], cut: true });
  near((await between("ramp:slope", "block:bottom", ramp)).angle, 30, 0.01);
  const thin = await good(measurePart(part(box([40, 20, 10]), { name: "bore", shape: "hole", d: 8, at: [0, 5, 10] })));
  near(thin.wall.mm, 1, 0.001);
  assert.match((await measurePart(PLATE, { from: "hole 7", to: "boss" })).problem, /no "hole 7".*holes 1/);
});

test("change_feature: make hole 2 6 mm, and everything else stays", async () => {
  const made = await good(changeFeature(PLATE, { say: "make hole 2 6 mm" }));
  assert.deepEqual(resolvePart(made.recipe).problems, []); assert.equal(PLATE.parts[2].repeat.count, 2, "the recipe it was given is not touched");
  const seen = await good(inspectPart(made.recipe)), old = await good(inspectPart(PLATE));
  assert.deepEqual(seen.holes.map((h) => [h.name, h.d, ...h.at]), [["holes 1", 5.5, -20, 0, 5], ["holes 2", 6, 20, 0, 5]]);
  assert.deepEqual(seen.posts, old.posts); assert.deepEqual(seen.rounds, old.rounds); assert.deepEqual(seen.sizeMm, old.sizeMm);
  near(made.compare.removedMm3, PI / 4 * (36 - 30.25) * 5); near(made.compare.addedMm3, 0); assert.deepEqual(made.compare.changed.map((c) => c.name), ["holes 2"]);
  made.recipe.params.gap = 30; // the named size still moves both
  assert.deepEqual((await good(inspectPart(made.recipe))).holes.map((h) => h.at[0]), [-15, 15]);
  for (const [say, test] of [["boss height 20", (r) => r.parts[1].h === 20], ["make the holes 6 mm", (r) => r.parts[2].d === 6 && r.parts[2].repeat.count === 2], ["plate corner radius 2", (r) => r.parts[0].round === 2], ["boss radius 8", (r) => r.parts[1].d === 16], ["plate 80 mm long", (r) => r.parts[0].size[0] === 80], ["hole 1 3 mm deep", (r) => r.parts[2].depth === 3 && r.parts[3].depth === undefined]]) {
    const one = await good(changeFeature(PLATE, { say })); assert.ok(test(one.recipe), `${say}: ${JSON.stringify(one.recipe.parts)}`);
  }
  assert.equal((await good(changeFeature(PLATE, { feature: "holes 1", set: { counterbore: { d: 10, depth: 2 } } }))).recipe.parts[3].counterbore, undefined);
  const named = await good(changeFeature({ ...PLATE, params: { gap: 40, bore: 5.5 }, parts: [PLATE.parts[0], { ...PLATE.parts[2], d: "bore" }] }, { say: "holes 7 mm" }));
  assert.deepEqual([named.recipe.params.bore, named.recipe.parts[1].d], [7, "bore"], "a named size used only here is changed by its name");
  for (const [ask, says] of [[{ say: "make it nicer" }, /holes 1/], [{ say: "hole 2" }, /what size/i], [{ say: "hole 9 6 mm" }, /hole/], [{ feature: "boss", set: { d: -4 } }, /"d"/], [{ say: "boss 2 or 3" }, /one number/]]) assert.match((await changeFeature(PLATE, ask)).problem, says);
});

test("change_feature: one of a ring, a grid and a mirrored pair; the others stay where they are", async () => {
  const at = (r) => r.holes.map((h) => h.at.map((v) => Math.round(v * 1e3) / 1e3 + 0).join()).sort();
  for (const more of [{ at: [20, 0, 5], ring: { count: 6 } }, { at: [-20, -10, 5], grid: { count: [3, 2], step: [20, 20] } }, { at: [20, 10, 5], mirror: "xy" }]) {
    const recipe = part({ name: "disc", shape: "cylinder", d: 60, h: 5 }, { name: "screws", shape: "hole", d: 4, ...more });
    const old = await good(inspectPart(recipe)), made = await good(changeFeature(recipe, { feature: "screws 3", set: { d: 6 } })), seen = await good(inspectPart(made.recipe));
    assert.deepEqual(at(seen), at(old)); assert.deepEqual(seen.holes.filter((h) => h.d === 6).map((h) => h.at), [old.holes.find((h) => h.name === "screws 3").at]);
    near(made.compare.removedMm3, PI / 4 * 20 * 5); near(made.compare.addedMm3, 0);
  }
});

test("compare: what changed between two versions, in the recipe and in the shape", async () => {
  const same = await good(comparePart(PLATE, structuredClone(PLATE)));
  assert.deepEqual([same.same, same.addedMm3, same.removedMm3, same.changed, same.recipe], [true, 0, 0, [], []]);
  const later = structuredClone(PLATE); later.parts[1].h = 25; later.parts.push({ name: "extra", shape: "hole", d: 3, at: [0, 0, 25] });
  const two = await good(comparePart(PLATE, later));
  assert.deepEqual(two.sizeMm, { before: [60, 30, 15], after: [60, 30, 25] });
  near(two.addedMm3, (100 - 2.25) * PI * 10); near(two.removedMm3, 2.25 * PI * 15);
  assert.deepEqual(two.added.map((f) => f.name), ["extra"]); assert.ok(two.changed.some((f) => f.name === "boss" && f.after.high === 20));
  assert.ok(two.recipe.some((line) => line.includes("boss") && line.includes("15") && line.includes("25")), two.recipe.join("|"));
});

test("fit: apart, touching, overlapping, and the play between a pin and its hole", async () => {
  const plate = part(box([30, 30, 10]), { name: "bore", shape: "hole", d: 10, at: [0, 0, 10] }), pin = (d) => part({ name: "pin", shape: "cylinder", d, h: 20 });
  const loose = await good(fitParts(plate, pin(9.6), { at: [0, 0, -5] }));
  assert.equal(loose.relation, "apart"); near(loose.gap, 0.2); assert.deepEqual(loose.pairs.map((p) => [p.hole, p.post, p.play, p.tightest]), [["bore", "pin", 0.4, 0.2]]);
  const aside = await good(fitParts(plate, pin(9.6), { at: [0.1, 0, -5] })); near(aside.gap, 0.1); near(aside.pairs[0].offMiddle, 0.1);
  const tight = await good(fitParts(plate, pin(10.2), { at: [0, 0, -5] }));
  assert.equal(tight.relation, "overlap"); near(tight.overlapMm3, PI / 4 * (104.04 - 100) * 10); near(tight.pairs[0].play, -0.2);
  const on = await good(fitParts(plate, part(box([30, 30, 5])), { at: [0, 0, 10] })); assert.equal(on.relation, "touch"); near(on.gap, 0);
});

test("found on the sample parts: a named size, a bore, walls of nothing, and names that do not mix", async () => {
  const ring = part({ name: "disc", shape: "cylinder", d: 60, h: 5 }, { name: "bolts", shape: "hole", d: "bolt", at: [20, 0, 5], ring: { count: 4 } }); ring.params = { bolt: 6 };
  const one = await good(changeFeature(ring, { say: "bolts 2 7 mm" }));
  assert.deepEqual([one.compare.changed.map((c) => c.name), one.recipe.params.bolt], [["bolts 2"], 6], "one of four: the size they share stays");
  const tube = part({ name: "hub", shape: "tube", d: 20, inner: 8, h: 10 }), wide = await good(changeFeature(tube, { say: "hub bore 9 mm" }));
  assert.deepEqual([wide.recipe.parts[0].d, wide.recipe.parts[0].inner], [20, 9]);
  assert.equal((await good(changeFeature(part({ name: "g", shape: "gear", teeth: 12, module: 2, h: 5, bore: 6 }), { feature: "g bore", set: { d: 7 } }))).recipe.parts[0].bore, 7);
  const rim = await good(inspectPart(part({ name: "rim", shape: "revolve", profile: [[0, 0], [20, 0], [20, 4], [12, 4], [12, 9], [0, 9]] })));
  assert.deepEqual(rim.posts.map((p) => p.name), ["rim (24 mm)", "rim (40 mm)"]);
  // By hand: the tube is (10 - 6) / 2; the screw head lies 0.5 from the back of the lug; the other one 1 mm beside a rim that is cut at 45 degrees.
  for (const [file, least] of [["hinge_leaf", 2], ["shaft_clamp", 0.5], ["bearing_block", Math.SQRT1_2]]) { const m = await good(measurePart(JSON.parse(fs.readFileSync(new URL(`../mech/samples/${file}.json`, import.meta.url), "utf8")))); near(m.wall.mm, least, 0.001); assert.ok(m.wall.places > 1000, `${file}: ${JSON.stringify(m.wall)}`); if (file === "hinge_leaf") assert.ok(m.wall.sharp, "its round cuts leave sharp edges, and that is said"); }
});
