import test from "node:test";
import assert from "node:assert/strict";
import { makeField } from "../site/smooth/field.js";
import { small } from "./smooth_helpers.mjs";

const one = (parts, meshes) => makeField({ smooth: 1, colours: { c: "#ffffff" }, meshes, parts: parts.map((p, i) => ({ id: `p${i}`, mesh: "m", colour: "c", ...p })) });
const ball = { shape: "ball", at: [0, 1, 0], size: [0.5, 0.5, 0.5] };

test("a ball: under 0 inside, 0 on the skin, over 0 outside", () => {
  const d = one([ball]).mesh("m").distance;
  assert.ok(Math.abs(d(0, 1.5, 0)) < 1e-9);
  assert.ok(d(0, 1, 0) < -0.4);
  assert.ok(Math.abs(d(1, 1, 0) - 0.5) < 1e-9);
});

test("cut takes away, mirror makes the other side, turn turns", () => {
  const cut = one([ball, { ...ball, at: [0, 1.5, 0], size: [0.2, 0.2, 0.2], cut: true }]).mesh("m").distance;
  assert.ok(cut(0, 1.45, 0) > 0);
  const two = one([{ ...ball, at: [1, 1, 0], mirror: true }]).mesh("m").distance;
  assert.ok(two(-1, 1, 0) < 0 && two(1, 1, 0) < 0 && two(0, 1, 0) > 0);
  const turned = one([{ shape: "box", at: [0, 0, 0], size: [1, 0.1, 0.1], turn: [0, 0, 90] }]).mesh("m").distance;
  assert.ok(turned(0, 0.9, 0) < 0 && turned(0.9, 0, 0) > 0);
});

test("every shape has an inside, and far parts may be skipped without changing the answer", () => {
  const parts = [
    { shape: "limb", from: [0, 0, 0], to: [1, 0, 0], r: [0.2, 0.1] },
    { shape: "curve", points: [[0, 1, 0], [0.4, 1.3, 0], [0.8, 1, 0]], r: [0.1, 0.08, 0.02], blend: 0.1 },
    { shape: "box", at: [0, 2, 0], size: [0.2, 0.1, 0.1], round: 0.03, blend: 0.1 },
    { shape: "cone", from: [1, 1, 0], to: [1, 1.5, 0], r: 0.15 },
    { shape: "ring", at: [-1, 1, 0], r: [0.3, 0.05] },
    { shape: "sheet", points: [[0, 0, -1], [1, 0, -1], [1, 1, -1], [0, 1, -1]], thick: 0.06, dents: 0.2 },
  ];
  const insides = [[0.5, 0, 0], [0.4, 1.3, 0], [0, 2, 0], [1, 1.15, 0], [-0.7, 1, 0], [0.5, 0.5, -1]];
  const field = one(parts).mesh("m");
  insides.forEach((p, i) => assert.ok(field.distance(...p) < 0, parts[i].shape));
  for (let i = 0; i < 400; i += 1) {
    const p = [Math.sin(i * 1.7) * 1.6, 1 + Math.sin(i * 2.3) * 1.4, Math.sin(i * 3.1) * 1.3];
    assert.ok(Math.abs(field.distance(...p) - field.slow(...p)) < 1e-9, p.join(" "));
  }
});

test("a mesh over another one is a shell with its own thickness", () => {
  const f = makeField({ smooth: 1, colours: { c: "#ffffff" }, meshes: { shirt: { over: "m", thick: 0.05, sink: 0.02 } }, parts: [
    { id: "body", mesh: "m", colour: "c", ...ball },
    { id: "cloth", mesh: "shirt", colour: "c", shape: "box", at: [0, 0.8, 0], size: [1, 0.3, 1] },
  ] });
  const d = f.mesh("shirt").distance;
  assert.ok(d(0.52, 1, 0) < 0, "just above the skin");
  assert.ok(d(0.57, 1, 0) > 0, "no thicker than thick");
  assert.ok(d(0, 0.9, 0) > 0, "hollow inside");
  assert.ok(d(0, 1.52, 0) > 0, "outside the box there is no cloth");
  assert.equal(f.names.length, 2);
});

test("mirrored parts carry the bone of their side", () => {
  const names = makeField(small()).mesh("body").bits.map((b) => b.bone);
  assert.deepEqual(names, ["hips", "arm_l", "arm_r"]);
});
