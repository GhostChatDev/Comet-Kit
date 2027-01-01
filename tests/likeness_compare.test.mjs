// The comparison of a figure with its picture, tested itself: the same scores 100, a worse one clearly less, and the worst part is named.
import test from "node:test";
import assert from "node:assert/strict";
import { ZONES, compare, goalOf } from "../likeness/compare.mjs";

/** A flat man of blocks; every part can be changed. */
function man({ coat = [160, 90, 50], wide = 60, hem = 0, clear = false } = {}) {
  const width = 240, height = 420, rgba = new Uint8ClampedArray(width * height * 4).fill(255), put = (x0, y0, x1, y1, c) => { for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) rgba.set([...c, 255], (y * width + x) * 4); };
  if (clear) for (let i = 3; i < rgba.length; i += 4) rgba[i] = 0;
  put(105, 10, 135, 60, [240, 190, 140]); put(120 - wide, 60, 120 + wide, 300 + hem, coat); put(85, 300 + hem, 110, 410, [80, 65, 60]); put(130, 300 + hem, 155, 410, [80, 65, 60]);
  return { width, height, rgba };
}
const parts = { head: [[0, 0.06, 0.02, 0.03]], coat: [[0, 0.4, 0.05, 0.1]], legs: [[-0.06, 0.9, 0.02, 0.04]] }, goal = goalOf(man(), { middle: 120, parts });

test("the goal against itself gives 100", () => {
  const got = compare(goal, man({ clear: true }));
  assert.ok(got.score > 99.5, `${got.score}`); assert.equal(got.parts.length, 3); assert.equal(got.zones.length, ZONES.length);
});
test("a wrong colour lowers the colour only, and that part is the worst", () => {
  const got = compare(goal, man({ clear: true, coat: [60, 90, 170] }));
  assert.ok(got.outline > 99 && got.colour < 75 && got.score < 92, JSON.stringify(got)); assert.equal(got.worst.part, "coat"); assert.equal(got.worst.what, "colour");
});
test("a wrong outline is found at its place, with how much too wide it is", () => {
  const got = compare(goal, man({ clear: true, wide: 84 }));
  assert.ok(got.outline < 85, `${got.outline}`); assert.equal(got.worst.what, "outline"); assert.ok(got.worst.wider > 150, `${got.worst.wider} mm`);
  assert.ok(compare(goal, man({ clear: true, wide: 66 })).score > got.score, "a smaller fault costs less");
});
test("flat paint where the picture has light and dark is seen", () => {
  const striped = (k) => { const p = man({ clear: true }); for (let y = 60; y < 300; y += 1) for (let x = 60; x < 180; x += 1) if (x % 8 < 4) for (let c = 0; c < 3; c += 1) p.rgba[(y * p.width + x) * 4 + c] -= k; return p; }, from = goalOf(striped(40), { middle: 120, parts, areas: { coat: [[0, 0.4, 0.14, 0.2]] } });
  assert.ok(compare(from, striped(40)).planes.coat > 0.95); assert.ok(compare(from, striped(10)).planes.coat < 0.4);
});
test("paper beside a part is never read as its light", () => {
  const spot = { coat: [[-0.15, 0.4, 0.05, 0.1]] }, got = goalOf(man(), { middle: 120, parts: spot });
  assert.deepEqual(got.colours.coat.rgb.light, [160, 90, 50]);
});
test("white paper and a clear ground read the same", () => assert.deepEqual(goalOf(man(), { middle: 120, parts }).rows, goalOf(man({ clear: true }), { middle: 120, parts }).rows));
