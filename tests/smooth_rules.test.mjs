import test from "node:test";
import assert from "node:assert/strict";
import { checkRecipe } from "../site/smooth/rules.js";
import { small } from "./smooth_helpers.mjs";

const faults = (change) => { const r = small(); change(r); return checkRecipe(r).join("\n"); };

test("a good recipe has no fault", () => assert.deepEqual(checkRecipe(small()), []));

test("each fault is one plain sentence that names the part", () => {
  assert.match(faults((r) => { r.parts[1].r = [0.1]; }), /part 'arm': r needs two numbers over 0/);
  assert.match(faults((r) => { r.parts[0].size = [0.4, NaN, 0.4]; }), /part 'belly': size/);
  assert.match(faults((r) => { r.parts[0].size = [0.4, 40, 0.4]; }), /part 'belly': size/);
  assert.match(faults((r) => { r.parts[0].shape = "star"; }), /shape/);
  assert.match(faults((r) => { r.parts[0].run = "x()"; }), /unknown key 'run'/);
  assert.match(faults((r) => { r.parts[0].colour = "gold"; }), /colour/);
  assert.match(faults((r) => { r.parts[0].bone = "tail"; }), /bone 'tail'/);
  assert.match(faults((r) => { r.bones[0].parent = "arm"; }), /loop/);
  assert.match(faults((r) => { r.parts = Array.from({ length: 161 }, (_, i) => ({ ...r.parts[0], id: `p${i}` })); }), /160/);
  assert.match(faults((r) => { r.meshes = { body: { over: "body", thick: 0.02 } }; }), /over/);
  assert.match(faults((r) => { r.paint = [{ mesh: "nothing", colour: "skin", shape: "ball", at: [0, 0, 0], size: [1, 1, 1] }]; }), /paint 1/);
});

test("data from a stranger never throws", () => {
  for (const bad of [null, 3, "x", [], {}, { smooth: 1, parts: [null] }, { smooth: 1, parts: {}, bones: 4, paint: "a", colours: 5, meshes: [] }]) {
    assert.ok(checkRecipe(bad).length > 0, JSON.stringify(bad));
  }
  assert.ok(checkRecipe({ ...small(), colours: { __proto__x: "red" } }).length > 0);
  assert.match(faults((r) => { r.parts[0].bone = "constructor"; }), /bone/);
  assert.match(faults((r) => { r.parts[0].colour = "toString"; }), /colour/);
});
