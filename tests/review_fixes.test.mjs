// Regression tests for detailed 3D and farm review fixes.
// Run: node --test tests/review_fixes.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { buildEllipsoid } from "../detailed3d/mesh.mjs";
import { nearestFreeSpot, makeThing } from "../site/myfarm-store.js";

test("ellipsoid UVs produce the correct negative tangent handedness", () => {
  const sphere = buildEllipsoid(0, 0, 0, 1, 1, 1, 8, 6);
  assert.ok(sphere.tan.some((v, i) => i % 4 === 3 && v === -1), "the handedness component is negative for mirrored UVs");
  assert.ok(sphere.tan.every((v, i) => i % 4 !== 3 || v === 1 || v === -1), "every tangent has a valid handedness");
});

test("nearest free farm spot checks every integer point in distance order", () => {
  const first = nearestFreeSpot([makeThing("barn", 0, 0)]);
  assert.equal(Math.hypot(...first), 28);
  assert.deepEqual(nearestFreeSpot([makeThing("barn", 0, 0), makeThing("well", 0, -28), makeThing("well", -28, 0), makeThing("well", 28, 0)]), [0, 28]);
});

test("viewer disposes textures and uses a request serial; idle resize leaves state dirty alone", () => {
  const source = fs.readFileSync(new URL("../site/detailed-3d.js", import.meta.url), "utf8");
  assert.match(source, /state\.loaded\.textures\?\.forEach/);
  assert.match(source, /const serial = \+\+loadSerial/);
  assert.match(source, /if \(serial !== loadSerial\)/);
  assert.match(source, /if \(!changed\) return/);
  assert.match(source, /byId\("dl-glb"\)\.disabled = true/);
});
