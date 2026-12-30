import test from "node:test";
import assert from "node:assert/strict";
import { makeMeshes } from "../site/smooth/skin.js";
import { makeField } from "../site/smooth/field.js";
import { small, openEdges, pieces, volume } from "./smooth_helpers.mjs";

const made = makeMeshes(small(), { triangles: 4000 });
const body = made.meshes[0];

test("the mesh is closed, faces outward, has no crumb and no NaN", () => {
  assert.equal(openEdges(body.indices), 0);
  assert.ok(volume(body) > 0.2);
  const total = body.indices.length / 3;
  for (const n of pieces(body.indices, body.positions.length / 3)) assert.ok(n >= total * 0.01);
  for (const list of [body.positions, body.normals, body.colours, body.weights]) assert.ok(list.every(Number.isFinite));
});

test("it keeps under the triangle limit and uses most of it", () => {
  assert.ok(made.triangles <= 4000, String(made.triangles));
  assert.ok(made.triangles > 3000, String(made.triangles));
});

test("points lie on the surface and normals point out of it", () => {
  for (let v = 0; v < body.positions.length / 3; v += 17) {
    const p = body.positions.subarray(v * 3, v * 3 + 3), n = body.normals.subarray(v * 3, v * 3 + 3);
    assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-4);
    if (Math.abs(p[0]) < 0.15) assert.ok(n[0] * p[0] + n[1] * (p[1] - 0.7) + n[2] * p[2] > 0);
  }
});

test("four bone weights that add up to 1, and each side has its own bone", () => {
  const names = made.bones.map((b) => b.name);
  assert.deepEqual(names, ["hips", "arm_l", "arm_r"]);
  assert.equal(made.bones[1].parent, "hips");
  assert.deepEqual(made.bones[2].at, [-0.3, 0.9, 0]);
  for (let v = 0; v < body.positions.length / 3; v += 1) {
    const w = body.weights.subarray(v * 4, v * 4 + 4);
    assert.ok(Math.abs(w[0] + w[1] + w[2] + w[3] - 1) < 1e-5);
    const x = body.positions[v * 3], lead = names[body.joints[v * 4]];
    if (Math.abs(x) > 0.6) assert.equal(lead, x > 0 ? "arm_l" : "arm_r");
  }
});

test("paint changes the colour and never the form", () => {
  const painted = small();
  painted.paint = [{ mesh: "body", colour: "light", shape: "ball", at: [0, 0.7, 0.4], size: [0.3, 0.4, 0.3], soft: 0.05 }];
  const other = makeMeshes(painted, { triangles: 4000 }).meshes[0];
  // Colour edges keep more points, so the triangles may differ: the surface may not.
  const { distance } = makeField(small()).mesh("body");
  for (let v = 0; v < other.positions.length; v += 3) assert.ok(Math.abs(distance(...other.positions.subarray(v, v + 3))) < 2e-3);
  assert.notDeepEqual(other.colours, body.colours);
});

test("the same recipe gives the same bytes", () => {
  const again = makeMeshes(small(), { triangles: 4000 }).meshes[0];
  for (const key of ["positions", "normals", "colours", "indices", "joints", "weights"]) {
    assert.deepEqual(Buffer.from(again[key].buffer), Buffer.from(body[key].buffer), key);
  }
});

test("a thin shell and a thin sheet come out closed", () => {
  const r = small();
  r.meshes = { shirt: { over: "body", thick: 0.04, sink: 0.04 } };
  r.parts.push({ id: "shirt", mesh: "shirt", shape: "box", at: [0, 0.6, 0], size: [0.6, 0.25, 0.6], colour: "light", bone: "hips" });
  r.parts.push({ id: "wing", mesh: "wing", shape: "sheet", points: [[0, 1, -0.5], [0.9, 1.6, -0.6], [0.8, 0.7, -0.6], [0.3, 0.6, -0.55]], thick: 0.03, dents: 0.2, colour: "light" });
  for (const mesh of makeMeshes(r, { triangles: 20000 }).meshes) assert.equal(openEdges(mesh.indices), 0, mesh.name);
});

test("a faulty recipe is refused with the sentences", () => {
  assert.throws(() => makeMeshes({ smooth: 1, parts: [] }), /parts/);
});

test("the smallest glint in an eye is still round, not a few flat corners", () => {
  const r = small();
  r.meshes = { lights: { look: "glow", fine: 6 } };
  r.parts.push({ id: "light", mesh: "lights", shape: "ball", at: [0.1, 0.8, 0.44], size: [0.021, 0.023, 0.013], colour: "light", bone: "hips" });
  r.parts.push({ id: "dot", mesh: "lights", shape: "ball", at: [0.18, 0.74, 0.43], size: [0.009, 0.01, 0.009], colour: "light", bone: "hips" });
  const lights = makeMeshes(r, { triangles: 800 }).meshes.find((m) => m.name === "lights");
  const each = pieces(lights.indices, lights.positions.length / 3);
  assert.equal(each.length, 2);
  assert.ok(each.every((n) => n >= 70), `${each} triangles`);
});
