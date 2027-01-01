import test from "node:test";
import assert from "node:assert/strict";
import { viking, palette } from "../site/facet/viking.js";
import { build, fileOf, bonesOf } from "../site/facet/hero.js";

for (const hands of ["sword and shield", "axe", "empty"]) test(`the viking holds together: ${hands}`, async () => {
  const person = viking({ hands }), made = build(person), { mesh, bones, moves } = made, names = new Set(bonesOf(person.frame).map((b) => b.name));
  assert.ok(mesh.positions.every(Number.isFinite) && mesh.normals.every(Number.isFinite), "no broken numbers");
  assert.ok(made.report.triangles >= 2000 && made.report.triangles <= 5000, `${made.report.triangles} triangles`);
  for (const own of mesh.weights) { assert.ok(Math.abs(own.reduce((s, [, v]) => s + v, 0) - 1) < 1e-6); assert.ok(own.length <= 4); for (const [bone] of own) assert.ok(names.has(bone), bone); }
  let low = Infinity; for (let i = 1; i < mesh.positions.length; i += 3) low = Math.min(low, mesh.positions[i]);
  assert.ok(Math.abs(low) < 0.005, `lowest point ${low}`);
  assert.deepEqual(moves.map((m) => m.name), ["idle", "walk", "strike", "guard", "jab", "cross", "kick", "block", "hit"]); assert.equal(bones.length, 37);
  assert.ok((await fileOf(made, "viking")).length < 1e6, "under 1 MB");
});

test("he has 8 to 12 colours and every plane names one of them", () => {
  assert.ok(Object.keys(palette).length >= 8 && Object.keys(palette).length <= 12);
  for (const hands of ["sword and shield", "axe"]) for (const piece of viking({ hands }).pieces) for (const f of piece.faces) assert.ok(palette[f.c], f.c);
});
