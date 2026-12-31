// Beads are only for the edges of armour now: a face has none (its lids are in smooth_lid, its
// drawn mouth in smooth_mouth, which also ask for even light round them).
import test from "node:test";
import assert from "node:assert/strict";
import { checkRecipe } from "../site/smooth/rules.js";
import { makeMeshes } from "../site/smooth/skin.js";
import { makeField } from "../site/smooth/field.js";
import { shapeOf } from "../site/smooth/shapes.js";
import { slab } from "../site/smooth/slab.js";
import { small, openEdges, volume, pieces } from "./smooth_helpers.mjs";

const points = (mesh) => Array.from({ length: mesh.positions.length / 3 }, (_, v) => [...mesh.positions.subarray(v * 3, v * 3 + 3)]);
const gap = (p, list) => Math.min(...list.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])));

const plate = (rim = { r: 0.012, colour: "light" }) => {
  const recipe = small();
  recipe.meshes = { armour: { over: "body", thick: 0.04, sink: 0.04, look: "metal" } };
  recipe.parts.push({ id: "plate", mesh: "armour", shape: "box", at: [0, 0.75, 0.3], size: [0.18, 0.15, 0.3], round: 0.08, colour: "skin", rim });
  return recipe;
};

test("a shell part's rim is one closed loop on its edge", () => {
  assert.deepEqual(checkRecipe(plate()), []);
  const made = makeMeshes(plate(), { triangles: 8000 });
  const rim = made.meshes.find((m) => m.name === "armour rim");
  assert.equal(openEdges(rim.indices), 0);
  assert.ok(volume(rim) > 0);
  assert.equal(pieces(rim.indices, rim.positions.length / 3).length, 1);
  const edge = shapeOf(plate().parts.at(-1)).distance, skin = makeField(plate()).mesh("armour").distance;
  for (const p of points(rim)) {
    assert.ok(Math.abs(edge(...p)) < 0.04, `off the plate's edge: ${edge(...p)}`);
    assert.ok(Math.abs(skin(...p)) < 0.03, `off the plate: ${skin(...p)}`);
  }
  assert.ok(Math.max(...points(rim).map((p) => p[0])) > 0.15 && Math.min(...points(rim).map((p) => p[0])) < -0.15);
});

test("faulty rims are refused, and a rim round a cut is one of them", () => {
  assert.match(checkRecipe(plate({ r: 9, colour: "light" })).join(), /rim/);
  assert.match(checkRecipe(plate({ r: 0.01, colour: "nothing" })).join(), /rim/);
  assert.match(checkRecipe(plate({ r: 0.01, colour: "light", run: 1 })).join(), /rim/);
  const limb = small();
  limb.parts[1].rim = { r: 0.01, colour: "light" };
  assert.match(checkRecipe(limb).join(), /rim/);
  const cut = small();
  cut.parts.push({ id: "mouth", mesh: "body", shape: "ball", at: [0, 0.7, 0.4], size: [0.1, 0.05, 0.1], cut: true, colour: "skin", rim: { r: 0.01, colour: "light" } });
  assert.match(checkRecipe(cut).join(), /rim/);
  for (const name of ["body rim", "body lids"]) {
    const taken = small();
    taken.parts[0].mesh = name;
    assert.match(checkRecipe(taken).join(), /rim/);
  }
});

test("a sheet marked through passes through its own points, however it bows", () => {
  const corners = [[0, 1, 0], [1, 1, -0.2], [1, 0, 0.1], [0, 0, -0.15]];
  const made = slab({ points: corners, thick: 0.03, bow: 0.1, through: true, hub: [0.5, 0.5, -0.05] });
  const all = Array.from({ length: made.positions.length / 3 }, (_, v) => made.positions.slice(v * 3, v * 3 + 3));
  for (const c of corners) assert.ok(gap(c, all) < 0.025, `${c}: ${gap(c, all)}`);
});

test("a sheet's skin sags between its ribs and stays on them", () => {
  const corners = [[0, 1, 0], [1, 1, 0], [1, 0, 0], [0, 0, 0]];
  const part = { points: corners, thick: 0.02, through: true, hub: [0.5, 0.5, 0], ribs: [[0, 2]] };
  const flat = slab(part), hung = slab({ ...part, sag: 0.08 });
  const all = Array.from({ length: hung.positions.length / 3 }, (_, v) => hung.positions.slice(v * 3, v * 3 + 3));
  const deep = Math.max(...all.map((p) => Math.abs(p[2])));
  assert.ok(deep > 0.06 && Math.max(...flat.positions.filter((_, i) => i % 3 === 2).map(Math.abs)) < 0.011, `${deep}`);
  // On the rib, from corner to corner, it does not hang.
  for (const p of all) if (Math.abs(p[0] + p[1] - 1) < 0.01) assert.ok(Math.abs(p[2]) < 0.015, `${p}`);
  const sheet = small();
  sheet.meshes = { wing: { swept: true } };
  sheet.parts.push({ id: "wing", mesh: "wing", shape: "sheet", colour: "skin", ...part, sag: 0.05 });
  assert.deepEqual(checkRecipe(sheet), []);
  sheet.parts.at(-1).ribs = [[0, 9]];
  assert.match(checkRecipe(sheet).join(), /ribs/);
});
