// The soft shade baked into the picture: full where a triangle lies open, darker where it does not, nothing beside it.
import test from "node:test";
import assert from "node:assert/strict";
import { bake } from "../likeness/bake.mjs";

test("a shaded triangle darkens its own place, one in the open stays as it was", () => {
  const size = 32, rgb = new Uint8Array(size * size * 3).fill(200), at = (x, y) => rgb[(y * size + x) * 3], tri = (x, y) => ({ uv: [[x, y], [x + 8, y], [x, y + 8]].map(([a, b]) => [a / size, b / size]), plain: null });
  bake({ triangles: [tri(2, 2), tri(18, 18)], size }, rgb, [0.5, 0.5, 0.5, 1, 1, 1]);
  assert.ok(Math.abs(at(4, 4) - 200 * 0.5 ** (1 / 2.2)) < 2, `${at(4, 4)}`); assert.equal(at(20, 20), 200); assert.equal(at(30, 4), 200);
});

test("triangles of one plain colour share a small chart, and still get their own strength of shade", () => {
  const size = 32, rgb = new Uint8Array(size * size * 3).fill(200), plain = { x: 1, y: 1, W: 24, H: 24 }, one = { uv: [[2, 2], [10, 2], [6, 10]].map(([a, b]) => [a / size, b / size]), plain };
  const made = bake({ triangles: [one, one, one], size }, rgb, [0.5, 0.5, 0.5, 0.75, 0.75, 0.75, 1, 1, 1]), seen = made.map((t) => rgb[(Math.floor(t.uv[0][1] * size) * size + Math.floor(t.uv[0][0] * size)) * 3]);
  assert.ok(seen[0] < seen[1] && seen[1] < seen[2] && seen[2] === 200, `${seen}`); assert.ok(Math.abs(seen[0] - 146) < 3);
});
