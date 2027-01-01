// Machine parts: named sizes, the rules, exact measures, the files and the tools.
//   node --test tests/mech.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { evaluate } from "../mech/expr.mjs";
import { resolvePart } from "../mech/rules.mjs";
import { makePart } from "../mech/report.mjs";
import { readStl } from "../cad/stl.mjs";
import { runToolDirect } from "../mcp/tools.mjs";

const part = (...parts) => ({ kind: "part", name: "t", parts });
const box = (size, extra = {}) => ({ name: "a", shape: "box", size, ...extra });
const near = (a, b, share = 0.005) => assert.ok(Math.abs(a - b) <= b * share, `${a} is about ${b}`);
const guide = fs.readFileSync(new URL("../mech/GUIDE.md", import.meta.url), "utf8");
const bracket = () => JSON.parse(/```json\n([\s\S]*?)```/.exec(guide)[1]);

test("named sizes are worked out, and nothing else runs", () => {
  assert.equal(evaluate("w/2 - 4", { w: 30 }), 11);
  assert.equal(evaluate("-(a+2)*3 + max(a, 10) / min(2, 5)", { a: 4 }), -13);
  for (const bad of ["process.exit(1)", "constructor", "a b", "1/0", "(2", "2**3", "", "x".repeat(200)]) {
    assert.throws(() => evaluate(bad, {}), /./, bad);
  }
});

test("the guide fits an AI and its example builds in one piece without warnings", async () => {
  assert.ok((guide.match(/\w+|[^\w\s]/g) ?? []).length <= 1000);
  const r = await makePart(bracket());
  assert.deepEqual([r.ok, r.warnings, r.size], [true, [], [60, 30, 30]]);
});

test("volumes and weight are right", async () => {
  near((await makePart(part(box([20, 10, 5])))).volumeCm3 * 1000, 1000);
  near((await makePart(part({ name: "r", shape: "tube", d: 20, inner: 10, h: 10 }))).volumeCm3 * 1000, Math.PI * 75 * 10);
  near((await makePart(part(box([20, 20, 10]), { name: "h", shape: "hole", d: 8, at: [0, 0, 10] }))).volumeCm3 * 1000, 4000 - Math.PI * 16 * 10);
  const steel = await makePart({ ...part(box([100, 100, 10])), material: "steel" });
  near(steel.grams, 785);
});

test("a gear has its outside size from teeth and module", async () => {
  const r = await makePart(part({ name: "g", shape: "gear", teeth: 20, module: 2, h: 5 }));
  near(r.size[0], 44, 0.02);
  assert.equal(r.size[2], 5);
});

test("changing a named size changes the part", async () => {
  const longer = bracket();
  longer.params.w += 10;
  assert.deepEqual((await makePart(longer)).size, [70, 30, 30]);
});

test("copies: rows, grids, rings and mirrors", async () => {
  const peg = { name: "p", shape: "cylinder", d: 2, h: 3, at: [10, 5, 4] };
  const plate = box([40, 30, 4]);
  const volume = async (extra) => (await makePart(part(plate, { ...peg, ...extra }))).volumeCm3 * 1000;
  const one = (await volume({})) - 4800;
  near((await volume({ repeat: { count: 3, step: [-4, 0, 0] } })) - 4800, 3 * one, 0.02);
  near((await volume({ grid: { count: [2, 2], step: [-5, -5] } })) - 4800, 4 * one, 0.02);
  near((await volume({ ring: { count: 5 } })) - 4800, 5 * one, 0.02);
  near((await volume({ mirror: "xy" })) - 4800, 4 * one, 0.02);
});

test("wrong recipes get a sentence, never a crash", async () => {
  const bad = [null, [], { kind: "thing" }, part(), { ...part(box([1, 1, 1])), extra: 1 }, part(box([1, 1])), part(box([0, 1, 1])),
    part(box([2000, 1, 1])), part(box(["w", 1, 1])), part({ name: "a", shape: "blob" }), part(box([5, 5, 5], { colour: "red" })),
    part({ name: "g", shape: "gear", teeth: 3, module: 1, h: 1 }), part({ name: "t", shape: "tube", d: 5, inner: 6, h: 1 }),
    part(box([5, 5, 5], { repeat: { count: 100, step: [1, 0, 0] }, ring: { count: 100 } })), part(box([5, 5, 5], { cut: true })),
    part({ name: "e", shape: "extrude", points: [[0, 0], [1, 1]], h: 2 }), { ...part(box([1, 1, 1])), material: "cheese" },
    { ...part(box([1, 1, 1])), params: { a: "b" } }];
  for (const recipe of bad) {
    const r = await makePart(recipe);
    assert.equal(r.ok, false, JSON.stringify(recipe));
    assert.ok(r.problems.length && r.problems.every((p) => typeof p === "string" && p.length > 10), JSON.stringify(r.problems));
  }
  assert.equal(resolvePart(part(box([1, 1, 1]))).problems.length, 0);
});

test("warnings: a step that does nothing, loose pieces, a tiny hole and a thin wall", async () => {
  const warn = async (...parts) => (await makePart(part(...parts))).warnings.join(" ");
  assert.match(await warn(box([10, 10, 10]), { name: "miss", shape: "hole", d: 3, at: [30, 0, 10] }), /changes nothing/);
  assert.match(await warn(box([10, 10, 10]), { name: "far", shape: "box", size: [3, 3, 3], at: [30, 0, 0] }), /loose|doesn't touch/);
  assert.match(await warn(box([10, 10, 10]), { name: "pin", shape: "hole", d: 1, at: [0, 0, 10] }), /close up/);
  assert.match(await warn(box([20, 0.6, 10])), /mm thick/);
});

test("STL is closed and not mirrored; STEP has one flat face per side", async () => {
  // A block with a tab at +x and +y: its place tells left from right.
  const r = await makePart(part(box([20, 10, 5]), { name: "tab", shape: "box", size: [4, 4, 5], at: [8, 7, 0] }), { files: true });
  const tris = readStl(r.files.stl);
  const edges = new Map();
  for (const t of tris) {
    for (let i = 0; i < 3; i += 1) {
      const key = [t[i], t[(i + 1) % 3]].map((p) => p.map((v) => v.toFixed(4)).join()).sort().join("|");
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
  }
  assert.ok([...edges.values()].every((n) => n === 2), "watertight");
  assert.ok(tris.flat().some(([x, y]) => x === 10 && y === 9), "the tab stays at +x, +y");
  const step = (await makePart(part(box([20, 10, 5])), { files: true, maker: "flat" })).files.step; // the old maker's file; the exact one: mech_exact.test.mjs
  assert.equal((step.match(/FACE_SURFACE/g) ?? []).length, 6);
  assert.equal((step.match(/CARTESIAN_POINT/g) ?? []).length, 9, "8 corners and the origin");
  const loops = [...step.matchAll(/POLY_LOOP\('',\(([^)]*)\)/g)].map((m) => m[1].split(","));
  const walked = new Set(loops.flatMap((l) => l.map((a, i) => `${a} ${l[(i + 1) % l.length]}`)));
  assert.ok([...walked].every((e) => walked.has(e.split(" ").reverse().join(" "))), "every edge is shared by two faces");
  assert.match(step, /FACETED_BREP[\s\S]*END-ISO-10303-21;/);
});

test("the AI tools make, check and show a part", async (t) => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "parts-"));
  t.after(() => fs.rmSync(out, { recursive: true, force: true }));
  const call = (name, args) => runToolDirect(name, args, { outDir: out });
  assert.match((await call("get_guide", { kind: "part" })).content[0].text, /millimetres/);
  assert.match((await call("check_recipe", { recipe: bracket() })).content[0].text, /"sizeMm":\[60,30,30\]/);
  assert.equal((await call("look", { recipe: bracket() })).content[1].mimeType, "image/png");
  const made = JSON.parse((await call("make_part", { recipe: bracket() })).content[0].text);
  for (const key of ["stepPath", "stlPath", "glbPath", "previewPngPath"]) assert.ok(made[key].startsWith(out) && fs.statSync(made[key]).size > 500, key);
  assert.equal((await call("make_part", { recipe: part() })).isError, true);
});
