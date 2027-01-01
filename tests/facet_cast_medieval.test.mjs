import test from "node:test";
import assert from "node:assert/strict";
import { CAST } from "../site/facet/cast-medieval.js";
import { build, fileOf, bonesOf } from "../site/facet/hero.js";

test("at least ten people, each with its own id and a plain name", () => {
  assert.ok(CAST.length >= 10, `${CAST.length} people`);
  assert.equal(new Set(CAST.map((c) => c.id)).size, CAST.length, "ids are unique");
  for (const { id, name } of CAST) { assert.match(id, /^[a-z]+$/); assert.ok(name.length > 2); assert.ok(!["viking", "elf"].includes(id), "the library adds those itself"); }
});

for (const { id, make } of CAST) test(`${id} holds together`, async () => {
  const person = make(), made = build(person), { mesh, bones, moves } = made, names = new Set(bonesOf(person.frame).map((b) => b.name));
  assert.ok(mesh.positions.every(Number.isFinite) && mesh.normals.every(Number.isFinite), "no broken numbers");
  assert.ok(made.report.triangles >= 2000 && made.report.triangles <= 5000, `${made.report.triangles} triangles`);
  assert.ok(made.report.colours <= 12, `${made.report.colours} colours`);
  for (const piece of person.pieces) for (const f of piece.faces) assert.ok(person.palette[f.c], `no colour called ${f.c}`);
  for (const own of mesh.weights) { assert.ok(Math.abs(own.reduce((s, [, v]) => s + v, 0) - 1) < 1e-6, "weights add up to one"); assert.ok(own.length <= 4, "at most four bones"); for (const [bone, v] of own) assert.ok(names.has(bone) && v >= 0, bone); }
  let low = Infinity; for (let i = 1; i < mesh.positions.length; i += 3) low = Math.min(low, mesh.positions[i]);
  assert.ok(Math.abs(low) < 0.005, `lowest point ${low}`);
  assert.equal(bones.length, 37); assert.deepEqual(moves.map((m) => m.name), ["idle", "walk", "strike", "guard", "jab", "cross", "kick", "block", "hit"]);
  for (const move of moves) for (const track of move.tracks) assert.ok(track.values.every(Number.isFinite), `${move.name} ${track.bone}`);
  assert.ok((await fileOf(made, id)).length < 1e6, "under 1 MB");
});
