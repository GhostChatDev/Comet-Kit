// Thin things in Photo to 3D, such as a sword: at least two blocks thick and in one piece, or left out, and the page says which.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { cutViews, pieces } from "../site/photo3d-cut.js";
import { fill, surface } from "../site/photo3d-build.js";
import { buildModel } from "../site/photo3d-skin.js";
import { paper } from "./photo_views_things.mjs";
import { readPicture } from "../mcp/read_picture.mjs";

const GREEN = [30, 200, 80], STEEL = [170, 175, 185], SKIN = [205, 150, 120], COAT = [150, 70, 60], TALL = 1100; // ten dots of the picture are one block
/** A line with a width in dots. */
const line = (p, [x0, y0], [x1, y1], wide, c) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)), h = wide / 2; for (let i = 0; i <= n; i += 1) { const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n; p.box(Math.round(x - h), Math.round(y - h), Math.round(x - h) + Math.max(1, Math.round(wide)), Math.round(y - h) + Math.max(1, Math.round(wide)), c); } };
/** A figure with a sword in its left hand, as thick as asked; `gap` breaks it in the middle. */
function knight(wide, { slant = 60, gap = 0, three = false } = {}) {
  const W = three ? 2400 : 800, p = paper(W, 1200), body = (x, side) => { p.box(x - (side ? 60 : 100), 300, x + (side ? 60 : 100), 720, COAT); p.oval(x, 200, 75, 95, SKIN); p.box(x - 30, 280, x + 30, 310, SKIN); for (const s of side ? [0] : [-1, 1]) p.box(x + s * 55 - 40, 715, x + s * 55 + 40, 1150, [60, 80, 140]); };
  p.box(0, 0, W, 1200, GREEN);
  const arm = (x, s, sword) => { p.box(x + s * 90 - (s < 0 ? 130 : 0), 330, x + s * 90 + (s > 0 ? 130 : 0), 390, COAT); p.oval(x + s * 235, 360, 32, 32, SKIN); if (sword) { const at = (t) => [x + s * (235 + slant * t), 360 - 290 * t]; if (gap) { line(p, at(0), at(0.45), wide, STEEL); line(p, at(0.45 + gap), at(1), wide, STEEL); } else line(p, at(0), at(1), wide, STEEL); } };
  body(400, false); arm(400, 1, wide); arm(400, -1, 0);
  if (three) { body(1200, true); p.oval(1200, 360, 34, 34, SKIN); body(2000, false); arm(2000, -1, wide); arm(2000, 1, 0); }
  return cutViews({ width: W, height: 1200, data: p.rgba });
}
/** The blocks of the sword alone: beside the hand and over the arm. */
function sword({ W, H, D, solid }, high = [0.06, 0.2]) {
  const out = []; for (let y = 0; y < H; y += 1) { const down = 1 - (y + 0.5) / H; if (down < high[0] || down > high[1]) continue; const row = []; for (let z = 0; z < D; z += 1) for (let x = Math.round(W * 0.8); x < W; x += 1) if (solid[(y * D + z) * W + x]) row.push([x, z]); out.push(row); }
  return out;
}
const span = (row, k) => (row.length ? Math.max(...row.map((c) => c[k])) - Math.min(...row.map((c) => c[k])) + 1 : 0);

for (const three of [false, true]) for (const slant of [0, 60]) test(`${three ? "three views" : "one picture"}, a ${slant ? "slanting" : "straight"} sword of half a block: two blocks thick both ways, in one piece, and said`, () => {
  const made = fill(knight(5, { slant, three })), rows = sword(made);
  for (const [i, row] of rows.entries()) assert.ok(span(row, 0) >= 2 && span(row, 1) >= 2, `row ${i}: ${span(row, 0)} x ${span(row, 1)}`);
  const { sizes } = pieces(made.solid, made.W, made.D, made.H); assert.equal(sizes.slice(1).filter(Boolean).length, 1, "one piece");
  assert.deepEqual(made.thin, { thicker: 1, left: 0 });
});

test("the smooth surface keeps the thin sword up to its point", () => {
  const made = fill(knight(5)), { points } = surface(made), top = Math.max(...points.map((p) => p[1])) - 1.5; assert.ok(top > made.H - 2, `${top} of ${made.H}`);
  const right = points.filter((p) => p[1] - 1.5 > made.H * 0.85 && p[1] - 1.5 < made.H * 0.9 && p[0] - 1.5 > made.W * 0.8); assert.ok(right.length > 8, "there is sword half way up");
});

test("what is too thin to hold is left out, whole, and said", () => {
  for (const cut of [knight(1), knight(1, { three: true })]) { const made = fill(cut); assert.ok(sword(made).every((row) => !row.length), "nothing of it is left"); assert.equal(made.thin.left, 1); assert.equal(made.thin.thicker, 0); }
});

test("a sword in two parts: the loose part is left out and said, the figure stays", () => {
  const made = fill(knight(12, { gap: 0.15 })); assert.equal(made.thin.left, 1); assert.ok(sword(made, [0.03, 0.08]).every((row) => !row.length)); assert.ok(made.solid.reduce((s, v) => s + v, 0) > 5000);
});

test("a figure without thin things is as it was, and nothing is said", () => {
  const made = fill(knight(40)); assert.deepEqual(made.thin, { thicker: 0, left: 0 });
});

test("the rim of a shadow is no stick, and neither is anything on our test pictures", () => {
  for (const name of ["lamp", "tree", "mug", "bird", "wave", "figure_white", "figure_green_views"]) { const { width, height, rgba } = readPicture(fs.readFileSync(new URL(`photos/${name}.jpg`, import.meta.url))); assert.deepEqual(fill(cutViews({ width, height, data: rgba })).thin, { thicker: 0, left: 0 }, name); }
});

test("the model tells it on, in words for the page", () => {
  assert.match(buildModel(knight(5)).notes.join(" "), /thin.*thicker/i); assert.match(buildModel(knight(1)).notes.join(" "), /thin.*left out/i); assert.deepEqual(buildModel(knight(40)).notes, []);
});
