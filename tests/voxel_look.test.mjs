// The voxel look: real cubes. node --test tests/voxel_look.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { heroFromWords } from "../site/character-words.js";
import { LOOKS, dress, withSword } from "../site/looks.js";
import { buildLook } from "../site/look-build.js";
import { cellsOf, facesOf, boxesOf, shadeAt } from "../site/voxels.js";
import { partNames } from "../site/part-groups.js";
import { loadManifold } from "../cad/shapes.mjs";
import { toGlb, readGlb } from "../cad/glb.mjs";

const M = await loadManifold();
const knight = dress(withSword(heroFromWords("knight")), "voxels");
const cube = (name, at, size, colour = "#ff0000", extra = {}) => ({ name, shape: "box", at, size, colour, ...extra });

test("voxels is the second look, and keeps every part", () => {
  assert.deepEqual(LOOKS.map((l) => l.id), ["blocks", "voxels", "classic"]);
  assert.deepEqual(partNames(knight).sort(), partNames(dress(withSword(heroFromWords("knight")), "blocks")).sort());
  assert.ok(partNames(knight).every((name) => cellsOf(knight).some((c) => c.name === name)), "no part is painted over completely");
});

test("whole cells only, one for each place, and a later box wins it", () => {
  const cells = cellsOf({ parts: [cube("a", [0, 0, 0], [3, 3, 3]), cube("b", [1, 1, 1], [1, 1, 1], "#00ff00")] });
  assert.equal(cells.length, 27);
  assert.equal(new Set(cells.map((c) => `${c.x},${c.y},${c.z}`)).size, 27);
  assert.ok(cells.every((c) => [c.x, c.y, c.z].every(Number.isInteger)));
  assert.equal(cells.find((c) => c.x === 1 && c.y === 1 && c.z === 1).name, "b");
});

test("rounding takes whole cubes off the corners, except on a flat side", () => {
  const count = (extra) => cellsOf({ parts: [cube("a", [0, 0, 0], [6, 6, 6], "#ff0000", extra)] }).length;
  assert.equal(count({}), 216);
  assert.ok(count({ round: 3 }) < 216);
  assert.ok(count({ round: 3, flat: ["-z"] }) > count({ round: 3 }));
});

test("only faces that can be seen are drawn", () => {
  const cells = cellsOf({ parts: [cube("a", [0, 0, 0], [4, 4, 4])] });
  const faces = facesOf(cells);
  assert.equal(faces.position.length, 96 * 18, "6 sides of 16 squares, 2 triangles each, nothing inside");
  assert.equal(faces.normal.length, faces.position.length);
  assert.equal(faces.color.length, faces.position.length);
});

test("each cube has its own small shade, the same every time", () => {
  const shades = new Set();
  for (let x = 0; x < 20; x += 1) shades.add(shadeAt(x, 3, 7));
  assert.ok(shades.size > 1 && [...shades].every((s) => s >= 0.9 && s <= 1.1));
  assert.deepEqual(facesOf(cellsOf(knight)), facesOf(cellsOf(knight)));
});

test("merged boxes cover exactly the cells, with far fewer boxes", () => {
  const cells = cellsOf(knight), boxes = boxesOf(cells);
  assert.equal(boxes.reduce((n, b) => n + b.size[0] * b.size[1] * b.size[2], 0), cells.length);
  assert.ok(boxes.length < cells.length / 10, `${boxes.length} boxes for ${cells.length} cubes`);
});

test("a saved voxel hero has closed parts and no faces hidden inside", () => {
  const parts = buildLook(M, knight, () => { throw new Error("not a plain recipe"); });
  for (const p of parts) assert.ok(!p.solid.isEmpty() && p.solid.status() === "NoError", p.name);
  const glb = readGlb(toGlb(parts, { heightCm: 8 }));
  const triangles = glb.nodes.reduce((n, node) => n + node.indices.length / 3, 0);
  assert.ok(triangles < cellsOf(knight).length, `${triangles} triangles`);
  assert.deepEqual([...new Set(glb.nodes.map((n) => n.name))].sort(), partNames(knight).sort());
  parts.forEach((p) => p.solid.delete());
});
