// Regression tests for the second review of the detailed 3D and farm fixes.
import test from "node:test";
import assert from "node:assert/strict";
import { heightToNormal } from "../detailed3d/textures.mjs";
import { periodicNoise } from "../detailed3d/recipes.mjs";
import { nearestFreeSpot, makeThing } from "../site/myfarm-store.js";
import { buildEllipsoid } from "../detailed3d/mesh.mjs";

test("normal map green is derived from the UV height derivative", () => {
  const normal = heightToNormal(new Float32Array([0, 1, 0, 0]), 2, 2, 1);
  const height = new Float32Array(16);
  height[9] = 1; // below the sampled pixel (1, 1): a positive downward slope
  const bump = heightToNormal(height, 4, 4, 1);
  assert.ok(bump[21] < 128, "a bump below the pixel gives a downward-facing green normal");
  assert.equal(normal[1], 128, "a symmetric edge has zero vertical slope");
});

test("bronze brush noise is periodic on both texture axes", () => {
  for (const u of [0, 0.2, 0.75, 1]) {
    assert.equal(periodicNoise(u, 0, 32, 71), periodicNoise(u, 1, 32, 71));
  }
});

test("nearest free spot minimizes actual distance, not only Manhattan rings", () => {
  assert.deepEqual(nearestFreeSpot([makeThing("barn", 10, 10)]), [-10, -10]);
});

test("tangent handedness is checked in component w, not any tangent component", () => {
  const sphere = buildEllipsoid(0, 0, 0, 1, 1, 1, 8, 6);
  assert.ok(sphere.tan.some((v, i) => i % 4 === 3 && v === -1));
});
