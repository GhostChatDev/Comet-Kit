import test from "node:test";
import assert from "node:assert/strict";
import { robot, palette } from "../site/facet/robot.js";
import { build, fileOf, bonesOf } from "../site/facet/hero.js";

test("the robot holds together", async () => {
  const machine = robot(), made = build(machine), { meshes, bones, moves } = made, names = new Set(bonesOf(machine.frame).map((b) => b.name));
  let low = Infinity, high = -Infinity, planes = 0;
  for (const mesh of meshes) {
    assert.ok(mesh.positions.every(Number.isFinite) && mesh.normals.every(Number.isFinite), "no broken numbers");
    assert.equal(mesh.uv, undefined, "plain colours, no picture");
    planes += mesh.positions.length / 9;
    for (const own of mesh.weights) { assert.ok(Math.abs(own.reduce((s, [, v]) => s + v, 0) - 1) < 1e-6); assert.ok(own.length <= 4); for (const [bone] of own) assert.ok(names.has(bone), bone); }
    for (let i = 1; i < mesh.positions.length; i += 3) { low = Math.min(low, mesh.positions[i]); high = Math.max(high, mesh.positions[i]); }
  }
  assert.equal(planes, made.report.triangles);
  assert.ok(planes >= 2000 && planes <= 5000, `${planes} triangles`);
  assert.ok(Math.abs(low) < 0.005, `lowest point ${low}`);
  assert.ok(high > 1.8 && high < 2, `top at ${high}`);
  assert.deepEqual(moves.map((m) => m.name), ["idle", "walk", "strike", "guard", "jab", "cross", "kick", "block", "hit"]); assert.equal(bones.length, 37);
  assert.ok((await fileOf(made, "robot")).length < 1e6, "under 1 MB");
});

test("he has 8 to 12 colours and every plane names one of them", () => {
  const count = new Set(Object.values(palette).map(String)).size, used = new Set();
  assert.ok(count >= 8 && count <= 12, `${count} colours`);
  assert.equal(build(robot()).report.colours, count);
  for (const piece of robot().pieces) for (const f of piece.faces) { assert.ok(palette[f.c], f.c); used.add(f.c); }
  assert.equal(used.size, Object.keys(palette).length, "no colour is left over");
});

test("a plate follows one bone; only the waist rings blend, each as a whole", () => {
  for (const piece of robot().pieces) {
    const kinds = new Set(piece.bones.map((own) => JSON.stringify(own)));
    if (piece.bones.some((own) => own.length > 1)) assert.ok(piece.bones.every((own) => own.every(([bone]) => ["hips", "spine", "chest"].includes(bone))), "a blend outside the waist");
    else assert.equal(kinds.size, 1, "a rigid piece on two bones");
  }
});

test("every piece is closed: each edge is shared by two faces", () => {
  for (const piece of robot().pieces) {
    const edges = new Map();
    for (const f of piece.faces) f.v.forEach((a, i) => { const b = f.v[(i + 1) % f.v.length], key = a < b ? `${a},${b}` : `${b},${a}`; edges.set(key, (edges.get(key) || 0) + 1); });
    for (const [key, n] of edges) assert.equal(n, 2, `edge ${key}`);
  }
});
