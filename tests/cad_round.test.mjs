import test from "node:test";
import assert from "node:assert/strict";
import { loadManifold, partSolid } from "../cad/shapes.mjs";
import { buildParts } from "../cad/build.mjs";

test("a box with round: 1 keeps its exact size and has smaller volume with rounded corners", async () => {
  const M = await loadManifold();
  const sharp = partSolid(M, { name: "b", shape: "box", at: [2, 3, 4], size: [18, 14, 10] });
  const soft = partSolid(M, { name: "b", shape: "box", at: [2, 3, 4], size: [18, 14, 10], round: 1 });
  for (const s of [sharp, soft]) {
    const bb = s.boundingBox();
    assert.deepEqual(bb.min.map(Math.round), [2, 3, 4]);
    assert.deepEqual(bb.max.map(Math.round), [20, 17, 14]);
    for (let i = 0; i < 3; i += 1) assert.ok(Math.abs((bb.max[i] - bb.min[i]) - [18, 14, 10][i]) < 1e-4);
  }
  assert.ok(soft.volume() < sharp.volume(), "rounded box must cut off corners");
  assert.ok(soft.volume() > sharp.volume() * 0.9, "round: 1 only removes corners, not the body");
  assert.equal(soft.status(), "NoError");
  sharp.delete();
  soft.delete();
});

test("round works inside buildParts with later parts cutting the rounded solid", async () => {
  const M = await loadManifold();
  const parts = buildParts(M, {
    name: "t", size: [20, 20, 12],
    parts: [
      { name: "body", shape: "box", at: [2, 2, 0], size: [16, 16, 10], colour: "#b5402f", round: 1 },
      { name: "notch", shape: "box", at: [8, 14, 0], size: [4, 4, 5], cut: true },
    ],
  });
  assert.equal(parts.length, 1);
  assert.equal(parts[0].name, "body");
  assert.equal(parts[0].solid.status(), "NoError");
  parts[0].solid.delete();
});
