// 2D pixel art and direction sheets: the rules, what is drawn, the sheet's JSON and the tools.
//   node --test tests/pixel.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { findPixelProblems } from "../pixel/rules.mjs";
import { drawFrame } from "../pixel/draw.mjs";
import { makeSheet } from "../pixel/sheet.mjs";
import { FACINGS, makeTurnSheet } from "../site/turn-sheet.js";
import { runToolDirect } from "../mcp/tools.mjs";

const guide = fs.readFileSync(new URL("../pixel/GUIDE.md", import.meta.url), "utf8");
const knight = () => JSON.parse(/```json\n([\s\S]*?)```/.exec(guide)[1]);
const one = (part, extra = {}) => ({ kind: "pixel", name: "t", size: [8, 8], parts: [{ name: "a", colour: "#ff0000", ...part }], ...extra });
const picture = (recipe, options) => {
  const [w] = recipe.size;
  const cells = drawFrame(recipe, options).map((c) => (c ? "#" : "."));
  return Array.from({ length: recipe.size[1] }, (_, y) => cells.slice(y * w, (y + 1) * w).join(""));
};

test("the guide fits an AI and its knight walks without warnings", () => {
  assert.ok((guide.match(/\w+|[^\w\s]/g) ?? []).length <= 1200);
  const sheet = makeSheet(knight());
  assert.deepEqual([sheet.problems, sheet.warnings, sheet.width, sheet.height], [[], [], 72, 23]);
  assert.deepEqual(sheet.meta.rows, [{ view: null, clip: "walk", y: 0, frames: 4, fps: 8 }]);
  const frame = (f) => Buffer.from(Array.from({ length: 23 }, (_, y) => Array.from(sheet.rgba.slice((y * 72 + f * 18) * 4, (y * 72 + (f + 1) * 18) * 4))).flat());
  assert.ok(!frame(0).equals(frame(1)) && !frame(1).equals(frame(3)) && frame(0).equals(frame(2)));
});

test("shapes, copies, cuts, moves and tiles draw what they say", () => {
  assert.deepEqual(picture(one({ shape: "rect", at: [1, 1], size: [3, 2] })).slice(0, 4), ["........", ".###....", ".###....", "........"]);
  assert.equal(picture(one({ shape: "rect", at: [1, 1], size: [2, 1], mirror: "x" }))[1], ".##..##.");
  assert.equal(picture(one({ shape: "rect", at: [0, 0], size: [1, 1], repeat: { count: 3, step: [3, 0] } }))[0], "#..#..#.");
  assert.equal(picture(one({ shape: "line", points: [[0, 0], [7, 7]] }))[5], ".....#..");
  assert.equal(picture(one({ shape: "polygon", points: [[0, 0], [8, 0], [0, 8]] }))[4], "###.....");
  assert.equal(picture(one({ shape: "rect", at: [6, 0], size: [4, 1] }, { tile: true }))[0], "##....##");
  const holed = { ...one({ shape: "rect", at: [0, 0], size: [3, 1] }), parts: [{ name: "a", shape: "rect", at: [0, 0], size: [3, 1], colour: "#ff0000" }, { name: "b", shape: "rect", at: [1, 0], size: [1, 1], cut: true }] };
  assert.equal(picture(holed)[0], "#.#.....");
});

test("outline and shade, and a flipped view is the mirror picture", () => {
  const dot = drawFrame(one({ shape: "rect", at: [3, 3], size: [1, 1] }, { outline: "#000000" }));
  assert.equal(dot.filter(Boolean).length, 5);
  const block = drawFrame(one({ shape: "rect", at: [2, 2], size: [4, 4], colour: "#808080" }, { shade: true }));
  const [top, middle, under] = [2, 3, 5].map((y) => block[y * 8 + 3][0]);
  assert.ok(top > middle && under < middle, `lit from above: ${top} ${middle} ${under}`);
  const walker = { kind: "pixel", name: "w", size: [8, 4], views: ["down", "right"], flip: { left: "right" },
    parts: [{ name: "body", shape: "rect", at: [1, 1], size: [2, 2], colour: "#00ff00" }, { name: "nose", shape: "rect", at: [3, 1], size: [1, 1], colour: "#ff0000", in: ["right"] }] };
  const sheet = makeSheet(walker);
  assert.deepEqual(sheet.meta.rows.map((r) => [r.view, r.y]), [["down", 0], ["right", 4], ["left", 8]]);
  const red = (y) => Array.from({ length: 8 }, (_, x) => x).filter((x) => sheet.rgba[(y * 8 + x) * 4] === 255);
  assert.deepEqual([red(1), red(5), red(9)], [[], [3], [4]]);
});

test("wrong pixel recipes get a sentence", () => {
  const bad = [null, { kind: "part" }, one({ shape: "star" }), one({ shape: "rect", at: [0, 0] }), one({ shape: "rect", at: [0, 0], size: [0, 1] }),
    one({ shape: "rect", at: [0, 0], size: [1, 1], colour: "reddish" }), one({ shape: "pixels", at: [0, 0], rows: ["q"], key: {} }),
    one({ shape: "rect", at: [0, 0], size: [1, 1] }, { size: [500, 1] }), one({ shape: "rect", at: [0, 0], size: [1, 1] }, { tile: true, outline: "dark" }),
    one({ shape: "rect", at: [0, 0], size: [1, 1] }, { clips: { walk: { frames: 2, move: { a: [[0, 0]] } } } }),
    one({ shape: "rect", at: [0, 0], size: [1, 1] }, { clips: { walk: { frames: 2, move: { ghost: [[0, 0], [0, 0]] } } } }),
    one({ shape: "rect", at: [0, 0], size: [1, 1] }, { flip: { left: "right" } })];
  for (const recipe of bad) assert.ok(findPixelProblems(recipe)[0]?.length > 10, JSON.stringify(recipe));
  assert.match(makeSheet(one({ shape: "rect", at: [20, 0], size: [1, 1] })).problems[0], /nothing is drawn/);
});

test("a 3D thing becomes a sheet seen from 4 or 8 ways, each facing the way its row says", () => {
  // A grey block with a red nose at the front.
  const thing = { name: "t", size: [12, 12, 6], parts: [{ name: "body", shape: "box", at: [3, 3, 0], size: [6, 6, 4], colour: "grey" },
    { name: "nose", shape: "box", at: [5, 9, 0], size: [2, 3, 4], colour: "#ff0000" }] };
  const sheet = makeTurnSheet(thing, { directions: 4 });
  const [w, h] = sheet.meta.cell;
  assert.deepEqual(sheet.meta.rows.map((r) => r.view), FACINGS[4]);
  const middleOfRed = (row) => {
    let sx = 0, sy = 0, n = 0;
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const i = ((row * h + y) * sheet.width + x) * 4;
        if (sheet.rgba[i + 3] && sheet.rgba[i] > 90 && sheet.rgba[i + 1] < 40) { sx += x - sheet.meta.pivot[0]; sy += y - sheet.meta.pivot[1]; n += 1; }
      }
    }
    return n ? [sx / n, sy / n] : null;
  };
  const [down, left, up, right] = [0, 1, 2, 3].map(middleOfRed);
  assert.ok(left[0] < -2 && right[0] > 2, "the nose points left in the left row and right in the right row");
  assert.ok(down && (!up || up[1] < down[1]), "it is in front when facing down, behind when facing up");
  assert.equal(makeTurnSheet(thing, { directions: 8 }).meta.rows.length, 8);
  assert.match(makeTurnSheet(thing, { directions: 5 }).problems[0], /4 or 8/);
  const mill = makeTurnSheet(JSON.parse(fs.readFileSync(new URL("../templates/windmill/recipe.json", import.meta.url))));
  assert.equal(mill.meta.rows.length, 4, "one animation for the sails, four ways");
});

test("the AI tools draw pixel art and sheets", async (t) => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "pixel-"));
  t.after(() => fs.rmSync(out, { recursive: true, force: true }));
  const call = (name, args) => runToolDirect(name, args, { outDir: out });
  assert.match((await call("get_guide", { kind: "pixel" })).content[0].text, /Pixel art/);
  assert.equal((await call("check_recipe", { recipe: knight() })).isError, undefined);
  assert.equal((await call("look", { recipe: knight() })).content[1].mimeType, "image/png");
  const made = JSON.parse((await call("make_pixel", { recipe: knight() })).content[0].text);
  assert.ok(made.pngPath.startsWith(out) && fs.existsSync(made.jsonPath));
  const barn = JSON.parse(fs.readFileSync(new URL("../templates/barn/recipe.json", import.meta.url)));
  assert.equal(JSON.parse((await call("make_sheet", { recipe: barn, directions: 8 })).content[0].text).rows.length, 8);
  assert.equal((await call("make_pixel", { recipe: { kind: "pixel" } })).isError, true);
});
