// What a stranger may send: never a throw from the check, never a half made or empty model.
import test from "node:test";
import assert from "node:assert/strict";
import { checkRecipe } from "../site/smooth/rules.js";
import { makeMeshes } from "../site/smooth/skin.js";
import { small, openEdges } from "./smooth_helpers.mjs";

const faults = (change) => { const r = small(); change(r); return checkRecipe(r).join("\n"); };
const sheet = (points, more = {}) => ({ smooth: 1, parts: [{ id: "s", mesh: "b", shape: "sheet", points, thick: 0.05, colour: "#112233", ...more }] });

test("words that turn an object into text are refused, never thrown on", () => {
  const odd = JSON.parse('{"toString":1,"valueOf":1}');
  for (const change of [(r) => { r.parts[0].shape = odd; }, (r) => { r.parts[0].bone = odd; }, (r) => { r.bones[1].parent = odd; },
    (r) => { r.paint = [{ mesh: odd }]; }, (r) => { r.parts[0].mesh = odd; }, (r) => { r.meshes = { body: { over: odd } }; }, (r) => { r.name = odd; }]) {
    assert.ok(faults(change).length > 0);
  }
});

test("a huge, deep, looping or lying value is refused, never thrown on", () => {
  assert.ok(faults((r) => { for (let i = 0; i < 200000; i += 1) r.parts[0][`k${i}`] = 1; }).length > 0);
  assert.ok(faults((r) => { let a = []; for (let i = 0; i < 100000; i += 1) a = [a]; r.parts[0].at = a; }).length > 0);
  assert.ok(faults((r) => { r.parts[0].rim = r; }).length > 0);
  assert.ok(faults((r) => { r.parts[0].size = [1n, 1, 1]; }).length > 0);
  assert.ok(faults((r) => { Object.defineProperty(r, "parts", { enumerable: true, get() { throw new Error("no"); } }); }).length > 0);
  const { proxy, revoke } = Proxy.revocable({}, {});
  revoke();
  assert.ok(checkRecipe(proxy).length > 0);
  assert.ok(checkRecipe(Symbol("x")).length > 0);
});

test("height and thickness that are not numbers are faults", () => {
  assert.match(faults((r) => { r.height = NaN; }), /height/);
  assert.match(faults((r) => { r.meshes = { body: { thick: NaN } }; }), /thick/);
});

test("a mirrored bone given at negative x still has its left at +x", () => {
  const r = small();
  r.bones[1].at = [-0.3, 0.9, 0];
  Object.assign(r.parts[1], { from: [-0.3, 0.9, 0], to: [-0.75, 0.6, 0] });
  const made = makeMeshes(r, { triangles: 4000 }), body = made.meshes[0];
  assert.deepEqual(made.bones.map((b) => [b.name, b.at[0]]), [["hips", 0], ["arm_l", 0.3], ["arm_r", -0.3]]);
  for (let v = 0; v < body.positions.length / 3; v += 1) {
    const x = body.positions[v * 3];
    if (Math.abs(x) > 0.6) assert.equal(made.bones[body.joints[v * 4]].name, x > 0 ? "arm_l" : "arm_r");
  }
});

test("two bones with one final name are a fault", () => {
  assert.match(faults((r) => { r.bones.push({ name: "arm_l", parent: "hips", at: [0, 0, 0] }); }), /'arm_l' is there twice/);
});

test("a mirrored part on the middle line is built once", () => {
  const middle = [
    { shape: "ball", at: [0, 0.7, 0], size: [0.3, 0.3, 0.3], blend: 0.4 },
    { shape: "curve", points: [[-0.3, 1, 0], [0, 1.2, 0], [0.3, 1, 0]], r: [0.04, 0.05, 0.04] },
  ];
  for (const part of middle) {
    const one = (mirror) => makeMeshes({ smooth: 1, parts: [{ id: "p", mesh: "b", colour: "#112233", mirror, ...part }] }, { triangles: 2000 }).meshes[0];
    assert.deepEqual(one(true).positions, one(false).positions);
  }
  const rod = (mirror) => makeMeshes({ smooth: 1, meshes: { b: { swept: true } }, parts: [{ id: "p", mesh: "b", shape: "limb", from: [0, 1, 0], to: [0, 1.5, 0], r: [0.1, 0.05], colour: "#112233", mirror }] }).meshes[0];
  assert.equal(rod(true).indices.length, rod(false).indices.length);
});

test("cuts that leave nothing say so", () => {
  const r = small();
  r.parts.push({ id: "all", mesh: "body", shape: "ball", at: [0, 0.7, 0], size: [3, 3, 3], cut: true });
  assert.throws(() => makeMeshes(r), /mesh 'body' comes out empty.*cut/);
});

test("a sheet with no width, a line with no length: refused", () => {
  assert.match(checkRecipe(sheet([[0, 0, 0], [1, 0, 0], [2, 0, 0]])).join(), /one line/);
  assert.match(faults((r) => { r.parts[1].to = [...r.parts[1].from]; }), /from and to/);
});

test("eyes and mouths need a melted mesh", () => {
  const r = small();
  r.meshes = { body: { swept: true } };
  r.parts = [{ id: "c", mesh: "body", shape: "limb", from: [0, 0, 0], to: [0, 1, 0], r: [0.2, 0.2], colour: "skin" }];
  r.eyes = [{ id: "e", mesh: "body", at: [0, 0.5, 0.2], r: 0.05, iris: "skin" }];
  r.mouths = [{ mesh: "body", at: [0, 0.4, 0.2], w: 0.05 }];
  assert.match(checkRecipe(r).join("\n"), /eye 1: .*melted[\s\S]*mouth 1: .*melted/);
});

test("a notched swept sheet is mended, a crossed one refused", () => {
  const notched = sheet([[0, 0, 0], [1, 0, 0], [1, 0.2, 0], [0.2, 0.2, 0], [0.2, 1, 0], [0, 1, 0]]);
  notched.meshes = { b: { swept: true } };
  const mesh = makeMeshes(notched).meshes[0];
  assert.equal(openEdges(mesh.indices), 0);
  const crossed = sheet([[0, 0, 0], [1, 1, 0], [1, 0, 0], [0, 1.4, 0]]);
  crossed.meshes = { b: { swept: true } };
  assert.throws(() => makeMeshes(crossed), /outline crosses itself/);
});
