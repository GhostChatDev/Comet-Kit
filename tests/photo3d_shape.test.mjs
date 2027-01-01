// The shape of Photo to 3D: no hard steps with one picture, and with three views arms that are round, not as deep as the body.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { cutViews } from "../site/photo3d-cut.js";
import { fill } from "../site/photo3d-build.js";
import { readPicture } from "../mcp/read_picture.mjs";

const read = (name) => { const { width, height, rgba } = readPicture(fs.readFileSync(new URL(`photos/${name}`, import.meta.url))); return cutViews({ width, height, data: rgba }); };
/** A drawn figure on green: blocks as [x0, y0, x1, y1]. */
function drawn(width, height, blocks) {
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i += 1) data.set([30, 200, 80, 255], i * 4);
  for (const [x0, y0, x1, y1] of blocks) for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) data.set([150, 70, 60, 255], (y * width + x) * 4);
  return cutViews({ width, height, data });
}
// Head, shoulders, body, two arms that leave the body under the shoulder, two legs.
const PERSON = (x) => [[x + 45, 20, x + 75, 52], [x + 52, 50, x + 68, 62], [x + 10, 60, x + 110, 85], [x + 35, 85, x + 85, 150], [x + 10, 85, x + 24, 150], [x + 96, 85, x + 110, 150], [x + 37, 150, x + 57, 230], [x + 63, 150, x + 83, 230]];
const FROM_SIDE = (x) => [[x + 4, 20, x + 40, 52], [x + 12, 50, x + 32, 62], [x, 60, x + 46, 150], [x + 8, 150, x + 36, 230]];

/** How deep the model is at each place of the front: [W x H], rows from the top. */
function depths({ W, H, D, solid }) { const out = new Float32Array(W * H); for (let y = 0; y < H; y += 1) for (let z = 0; z < D; z += 1) for (let x = 0; x < W; x += 1) out[(H - 1 - y) * W + x] += solid[(y * D + z) * W + x]; return out; }
/** The largest step between two neighbours well inside the figure, as a share of its greatest depth. */
function step(made) {
  const { W, H } = made, d = depths(made), most = Math.max(...d); let worst = 0;
  const inside = (i) => { const x = i % W, y = (i / W) | 0; for (let v = -3; v <= 3; v += 1) for (let u = -3; u <= 3; u += 1) if (x + u < 0 || x + u >= W || y + v < 0 || y + v >= H || !d[(y + v) * W + x + u]) return false; return true; };
  for (let i = 0; i < W * H; i += 1) if (inside(i)) worst = Math.max(worst, Math.abs(d[i] - d[i + 1]), Math.abs(d[i] - d[i + W]));
  return worst / most;
}

test("one picture: no hard step where an arm leaves the body or the legs begin", () => {
  for (const [name, cut] of [["drawn", drawn(120, 250, PERSON(0))], ["white top", read("figure_white.jpg")], ["on green", read("figure_green.jpg")]]) { const got = step(fill(cut)); assert.ok(got < 0.2, `${name}: a step of ${(got * 100).toFixed(0)}% of the depth`); }
});

test("three views: an arm is about as deep as it is wide, the body as deep as in the side view", () => {
  const made = fill(drawn(330, 250, [...PERSON(0), ...FROM_SIDE(150), ...PERSON(205)])), d = depths(made), { W, H, D } = made, at = (y) => Math.round(((y - 20) / 210) * H), row = (y) => Array.from(d.slice(at(y) * W, (at(y) + 1) * W));
  for (const y of [105, 120, 135]) { const r = row(y), arm = Math.max(...r.slice(0, Math.round(W * 0.14))), wide = W * 0.14, body = Math.max(...r.slice(Math.round(W * 0.3), Math.round(W * 0.7))); assert.ok(arm < wide * 1.5 && arm > wide * 0.5, `arm ${arm} deep, ${wide.toFixed(0)} wide`); assert.ok(body > D * 0.93, `body ${body} of ${D}`); }
  const leg = row(190); assert.ok(Math.max(...leg) > D * (28 / 46) * 0.9, "both legs as deep as in the side view");
});

test("three views: seen from each side the model still has the outline of its picture", () => {
  for (const name of ["figure_white_views.jpg", "figure_green_views.jpg"]) {
    const cut = read(name), { W, H, D, solid } = fill(cut), miss = (box, N, flip, see) => { let wrong = 0, all = 0; for (let r = 0; r < H; r += 1) for (let c = 0; c < N; c += 1) { const u = flip ? N - 1 - c : c, x = box.x0 + Math.floor(((u + 0.5) * (box.x1 - box.x0)) / N), y = box.y0 + Math.floor(((r + 0.5) * (box.y1 - box.y0)) / H), want = !cut.back_mask[y * cut.width + x]; all += want; wrong += want !== see(H - 1 - r, c); } return wrong / all; };
    const front = miss(cut.front, W, false, (y, x) => { for (let z = 0; z < D; z += 1) if (solid[(y * D + z) * W + x]) return true; return false; }), side = miss(cut.side, D, true, (y, z) => { for (let x = 0; x < W; x += 1) if (solid[(y * D + z) * W + x]) return true; return false; });
    assert.ok(front < 0.08, `${name}: front ${front}`); assert.ok(side < 0.05, `${name}: side ${side}`);
  }
});
