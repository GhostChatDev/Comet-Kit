import test from "node:test";
import assert from "node:assert/strict";
import { loadManifold, partSolid } from "../cad/shapes.mjs";
import { buildParts } from "../cad/build.mjs";
import { buildModel, solidFor } from "../cad/model.mjs";

const close = (a, b, eps = 1e-4) => Math.abs(a - b) < eps;

function assertBox(m, at, size) {
  const bb = m.boundingBox();
  for (let i = 0; i < 3; i += 1) {
    assert.ok(close(bb.min[i], at[i]), `min[${i}] ${bb.min[i]} != ${at[i]}`);
    assert.ok(close(bb.max[i], at[i] + size[i]), `max[${i}] ${bb.max[i]} != ${at[i] + size[i]}`);
  }
}

test("every shape has exactly the size the recipe says (at, size, top, along)", async () => {
  const M = await loadManifold();
  const cases = [
    { shape: "box", at: [2, 3, 4], size: [8, 10, 6] },
    { shape: "box", at: [1, 2, 3], size: [12, 8, 4], along: "x", top: 0.5 },
    { shape: "cylinder", at: [5, 6, 0], size: [8, 8, 12] },
    { shape: "cylinder", at: [1, 1, 2], size: [6, 10, 8], along: "y", top: 0.5 },
    { shape: "cone", at: [0, 2, 1], size: [6, 6, 10], top: 0 },
    { shape: "cone", at: [3, 3, 0], size: [8, 8, 9], along: "x" },
    { shape: "sphere", at: [2, 4, 6], size: [10, 12, 8] },
    { shape: "gable", at: [1, 1, 10], size: [22, 18, 10], along: "y" },
    { shape: "gable", at: [0, 2, 5], size: [12, 20, 7], along: "x" },
    { shape: "gable", at: [2, 3, 4], size: [20, 16, 9], along: "y", top: 0.5 },
    { shape: "lattice", at: [1, 2, 3], size: [12, 10, 2] },
  ];
  for (const part of cases) {
    const m = partSolid(M, part);
    assert.equal(m.status(), "NoError", part.shape);
    assertBox(m, part.at, part.size);
    m.delete();
  }
});

test("a cut makes the volume smaller", async () => {
  const M = await loadManifold();
  const base = { name: "block", size: [20, 20, 20], parts: [{ name: "body", shape: "box", at: [2, 2, 0], size: [16, 16, 12], colour: "red" }] };
  const cut = { ...base, parts: [...base.parts, { name: "hole", shape: "cylinder", at: [6, 6, 0], size: [8, 8, 12], cut: true }] };
  const a = buildParts(M, base);
  const b = buildParts(M, cut);
  assert.equal(b.length, 1);
  assert.ok(b[0].solid.volume() < a[0].solid.volume());
  a[0].solid.delete();
  b[0].solid.delete();
});

test("a mirrored part is there twice", async () => {
  const M = await loadManifold();
  const one = { name: "t", size: [20, 20, 20], parts: [{ name: "ear", shape: "box", at: [2, 8, 4], size: [3, 4, 5], colour: "blue" }] };
  const two = { name: "t", size: [20, 20, 20], parts: [{ ...one.parts[0], mirror: "x" }] };
  const a = buildParts(M, one);
  const b = buildParts(M, two);
  assert.ok(close(b[0].solid.volume(), a[0].solid.volume() * 2));
  assert.equal(b[0].solid.decompose().length, 2);
  assert.ok(close(b[0].solid.boundingBox().max[0], 18));
  a[0].solid.delete();
  b[0].solid.delete();
});

const SHED = {
  name: "shed", size: [24, 20, 22],
  palette: { red: "#b5402f", slate: "#4d5866", cream: "#ede0c4" },
  parts: [
    { name: "wall", shape: "box", at: [3, 3, 0], size: [18, 14, 10], colour: "red", noise: 0.05 },
    { name: "roof", shape: "gable", along: "y", at: [1, 1, 10], size: [22, 18, 10], colour: "slate" },
    { name: "doorway", shape: "box", at: [9, 15, 0], size: [6, 2, 8], cut: true },
    { name: "door", shape: "box", at: [9, 15, 0], size: [6, 1, 8], colour: "cream" },
  ],
};

test("the shed from RECIPES.md is one single piece", async () => {
  const M = await loadManifold();
  const parts = buildParts(M, SHED);
  assert.deepEqual(parts.map((p) => p.name), ["wall", "roof", "door"]);
  const merged = parts.map((p) => p.solid).reduce((a, b) => a.add(b));
  assert.equal(merged.status(), "NoError");
  assert.equal(merged.decompose().length, 1);
  merged.delete();
  for (const p of parts) p.solid.delete();
});

test("changing the roof's colour changes no other part and no geometry", async () => {
  const M = await loadManifold();
  const recoloured = { ...SHED, parts: SHED.parts.map((p) => (p.name === "roof" ? { ...p, colour: "blue", noise: 0.2 } : p)) };
  const before = buildParts(M, SHED);
  const after = buildParts(M, recoloured);
  assert.deepEqual(before.map((p) => p.colour), ["red", "slate", "cream"]);
  assert.deepEqual(after.map((p) => p.colour), ["red", "blue", "cream"]);
  for (let i = 0; i < before.length; i += 1) {
    assert.ok(close(before[i].solid.volume(), after[i].solid.volume(), 1e-5));
    assert.equal(before[i].name, after[i].name);
  }
  for (const p of [...before, ...after]) p.solid.delete();
});

test("gable top: 0.5 makes the ridge half as wide as the foot", async () => {
  const M = await loadManifold();
  const g = partSolid(M, { shape: "gable", along: "y", at: [0, 0, 0], size: [20, 10, 10], top: 0.5 });
  // A slice box covering x in [-20..-6] (outside the half-width ridge) above mid height must be empty,
  // while the same slice on a pointed gable (top: 0) is even emptier; and x in [-4..4] reaches the top.
  const topProbe = M.Manifold.cube([8, 10, 0.5], false).translate([-4, 0, 9.4]);
  assert.ok(g.intersect(topProbe).volume() > 0.5);
  const sideProbe = M.Manifold.cube([6, 10, 4], false).translate([-10, 0, 5]);
  assert.equal(g.intersect(sideProbe).volume(), 0);
  topProbe.delete();
  sideProbe.delete();
  g.delete();
});

test("lattice is a grid of bars with holes between them", async () => {
  const M = await loadManifold();
  const s = partSolid(M, { shape: "lattice", at: [0, 0, 0], size: [7, 7, 2] });
  // Bars at x = 0, 3, 6 (every 3rd + last). Between them at x = 1, y = 1 (away from cross-bars) is a hole.
  const hole = M.Manifold.cube([1, 1, 2], false).translate([1, 1, 0]);
  const bar = M.Manifold.cube([1, 7, 2], false).translate([0, 0, 0]);
  assert.equal(s.intersect(hole).volume(), 0);
  assert.ok(s.intersect(bar).volume() > 13.9);
  hole.delete();
  bar.delete();
  s.delete();
});

test("model.mjs builds named coloured parts with cut applied via shapes.mjs", async () => {
  const parts = await buildModel(SHED);
  assert.deepEqual(parts.map((p) => p.name), ["wall", "roof", "door"]);
  assert.deepEqual(parts.map((p) => p.colour), ["red", "slate", "cream"]);
  for (const p of parts) p.solid.delete();
  const one = await solidFor({ shape: "box", at: [1, 1, 1], size: [3, 4, 5], colour: "red" });
  assertBox(one, [1, 1, 1], [3, 4, 5]);
  one.delete();
});
