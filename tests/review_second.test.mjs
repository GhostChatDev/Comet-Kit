// Regression tests for the second review of the detailed 3D and farm fixes.
import test from "node:test";
import assert from "node:assert/strict";
import { nearestFreeSpot, makeThing } from "../site/myfarm-store.js";

test("nearest free spot minimizes actual distance, not only Manhattan rings", () => {
  assert.deepEqual(nearestFreeSpot([makeThing("barn", 10, 10)]), [-10, -10]);
});
