import test from "node:test";
import assert from "node:assert/strict";
import { CAST } from "../site/facet/cast-modern.js";
import { build, fileOf, bonesOf } from "../site/facet/hero.js";

test("at least ten people of today, each with its own short id and name", () => {
  assert.ok(CAST.length >= 10);
  assert.equal(new Set(CAST.map((c) => c.id)).size, CAST.length);
  assert.equal(new Set(CAST.map((c) => c.name)).size, CAST.length);
  for (const { id, name } of CAST) { assert.match(id, /^[a-z]+$/); assert.ok(name.length > 2); }
});

for (const { id, make } of CAST) test(`the ${id} holds together`, async () => {
  const person = make(), made = build(person), { mesh, bones, moves } = made, names = new Set(bonesOf(person.frame).map((b) => b.name));
  assert.ok(mesh.positions.every(Number.isFinite) && mesh.normals.every(Number.isFinite), "no broken numbers");
  assert.ok(made.report.triangles >= 2000 && made.report.triangles <= 5000, `${made.report.triangles} triangles`);
  assert.ok(made.report.colours <= 12 && Object.keys(person.palette).length <= 12, `${made.report.colours} colours`);
  for (const piece of person.pieces) { assert.equal(piece.bones.length, piece.points.length, "a bone for every point"); for (const f of piece.faces) assert.ok(person.palette[f.c], `${f.c} is not in the palette`); }
  for (const own of mesh.weights) { assert.ok(Math.abs(own.reduce((s, [, v]) => s + v, 0) - 1) < 1e-6); assert.ok(own.length <= 4); for (const [bone, share] of own) { assert.ok(names.has(bone), bone); assert.ok(share >= -1e-9); } }
  let low = Infinity; for (let i = 1; i < mesh.positions.length; i += 3) low = Math.min(low, mesh.positions[i]);
  assert.ok(Math.abs(low) < 0.005, `lowest point ${low}`);
  assert.deepEqual(moves.map((m) => m.name), ["idle", "walk", "strike", "guard", "jab", "cross", "kick", "block", "hit"]); assert.equal(bones.length, 37);
  for (const move of moves) for (const track of move.tracks) assert.ok(track.values.every(Number.isFinite), `${move.name} ${track.bone}`);
  assert.ok((await fileOf(made, id)).length < 1e6, "under 1 MB");
});
