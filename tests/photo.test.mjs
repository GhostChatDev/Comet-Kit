// photo/: one picture becomes a 3D thing. The test pictures are our own (tools/make_test_photos.py), drawn by another
// renderer, and NAME_side.png is the true outline from the side, which photo/ never gets to see.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readPicture, smaller } from "../photo/read.mjs";
import { makeFromPicture } from "../photo/make.mjs";
import { studyPicture } from "../photo/study.mjs";
import { matchOf } from "../photo/match.mjs";
import { LINEAR } from "../photo/find.mjs";
import { cushion } from "../photo/solid.mjs";
import { draw } from "../photo/curve.mjs";
import { axisOf, turnedInside } from "../photo/shape.mjs";
import { buildMarks, buildParts } from "../photo/forms.mjs";
import { runPhotoTool } from "../mcp/tools_photo.mjs";
import { encodePng } from "../mcp/png.mjs";

const PHOTOS = path.join(path.dirname(fileURLToPath(import.meta.url)), "photos");
const photo = (name) => readPicture(fs.readFileSync(path.join(PHOTOS, name)));
const made = new Map();
const make = (file) => { if (!made.has(file)) made.set(file, makeFromPicture(photo(file))); return made.get(file); };

test("pictures are read: every PNG kind we write, JPEG values as another reader has them, and broken files in one sentence", () => {
  const rgba = Uint8Array.from({ length: 5 * 3 * 4 }, (_, i) => (i * 37) % 256), back = readPicture(encodePng(5, 3, rgba));
  assert.deepEqual([back.width, back.height, [...back.rgba]], [5, 3, [...rgba]]);
  const mug = photo("mug.jpg"), at = (x, y) => [...mug.rgba.subarray((y * 400 + x) * 4, (y * 400 + x) * 4 + 3)];
  assert.deepEqual([mug.width, mug.height], [400, 400]);
  for (const [x, y, want] of JSON.parse(fs.readFileSync(path.join(PHOTOS, "mug_dots.json"), "utf8"))) at(x, y).forEach((v, k) => assert.ok(Math.abs(v - want[k]) <= 8, `${x},${y}: ${at(x, y)} and ${want}`));
  assert.throws(() => readPicture(Uint8Array.of(1, 2, 3, 4)), /PNG or a JPEG/);
  assert.throws(() => readPicture(encodePng(5, 3, rgba).subarray(0, 60)), /cut short|damaged/);
});

test("the formulas are exact: a round outline gives a ball, and the widest turned body is the true one", () => {
  const round = draw(Array.from({ length: 12 }, (_, i) => [30 * Math.cos((i * Math.PI) / 6), 50 + 30 * Math.sin((i * Math.PI) / 6)]), true, 1);
  const net = cushion([round], { deep: 1 / 0.85 });
  assert.ok(Math.abs(Math.max(...net.h) - 30) < 0.15);
  // A cylinder of radius 40, 100 high, seen 20 degrees from above: its outline is worked out, then the body is found again.
  const s = Math.sin(Math.PI / 9), c = Math.cos(Math.PI / 9), n = Math.round(100 * c + 80 * s);
  const half = Array.from({ length: n }, (_, k) => { const v = n - k - 0.5, off = Math.max(0, 40 * s - v, v - (n - 40 * s)); return 40 * Math.sqrt(Math.max(0, 1 - (off / (40 * s)) ** 2)); });
  const got = turnedInside(half, 20), rs = got.body.map((p) => p[0]);
  assert.ok(Math.abs(rs[rs.length >> 1] - 40) < 0.2, `${rs[rs.length >> 1]}`);
  assert.ok(Math.abs(got.body.at(-1)[1] - 100) < 8, `height ${got.body.at(-1)[1]}`);
  assert.ok(got.lost < 0.01);
});

test("the match is honest: the picture itself gets 100, a blurred one less, another thing far less", () => {
  const { study } = make("creature.png"), { picture, thing } = study, { width: w, height: h } = picture;
  const as = (at) => ({ mask: Uint8Array.from(thing.mask, (_, i) => (at(i) >= 0 ? thing.mask[at(i)] : 0)), rgb: Float32Array.from({ length: w * h * 3 }, (_, i) => { const j = at(Math.floor(i / 3)); return j < 0 ? 0 : LINEAR[picture.rgba[j * 4 + (i % 3)]]; }) });
  const self = matchOf(picture, thing, as((i) => i)).total;
  assert.equal(self, 100);
  const same = as((i) => i), soft = Float32Array.from(same.rgb, (_, i) => { let s = 0; for (let d = -6; d <= 6; d += 1) s += same.rgb[i + d * 3] || 0; return s / 13; });
  const blurred = matchOf(picture, thing, { mask: same.mask, rgb: soft }).total, upside = matchOf(picture, thing, as((i) => (h - 1 - Math.floor(i / w)) * w + (i % w))).total;
  assert.ok(blurred < 95 && blurred > 60, `blurred ${blurred}`);
  assert.ok(upside < 60, `upside down ${upside}`);
});

test("a cut-out PNG works, a rough thing gets grain, and pictures without a clear thing are refused in one sentence", () => {
  const w = 160, paint = (at) => { const out = new Uint8Array(w * w * 4); for (let i = 0; i < w * w; i += 1) out.set(at(i % w, Math.floor(i / w)), i * 4); return { width: w, height: w, rgba: out }; };
  const noise = (x, y) => { const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return v - Math.floor(v); };
  const ball = (rough) => (x, y) => { const r = Math.hypot(x - 80, y - 80) / 60; if (r > 1) return [0, 0, 0, 0]; const l = 110 + 90 * Math.sqrt(1 - r * r) + rough * (noise(x >> 1, y >> 1) - 0.5); return [l, l * 0.7, l * 0.5, 255]; };
  const smooth = makeFromPicture(paint(ball(0))), rough = makeFromPicture(paint(ball(70)));
  assert.equal(smooth.recipe.grain, undefined);
  assert.ok(rough.recipe.grain.depth > 0.2);
  // In half the size it has to be the mean of the light, not of the screen colours, or dark things come out too wide.
  assert.equal(smaller({ width: 2, height: 2, rgba: Uint8Array.of(0, 0, 0, 255, 255, 255, 255, 255, 0, 0, 0, 255, 255, 255, 255, 255) }, 1).rgba[0], 188);
  assert.throws(() => makeFromPicture(paint((x, y) => [noise(x, y) * 255, noise(y, x) * 255, noise(x + 9, y) * 255, 255])), /background is too busy/);
  assert.throws(() => makeFromPicture(paint(() => [200, 200, 200, 255])), /no clear thing/);
});

test("both small eyes of the bird are black, though one is half glint and edge", () => {
  const study = studyPicture(photo("bird.jpg"));
  study.axis = axisOf(study.soft, study.frame);
  const eyes = buildMarks(study, buildParts(study, { form: "puff", off: 0.45 }), 0.45).filter((m) => m.colour === "black" && !m.back);
  const [a, b] = eyes.map((m) => m.lines[0].reduce((s, [x, v]) => [s[0] + x / m.lines[0].length, s[1] + v / m.lines[0].length], [0, 0]));
  assert.equal(eyes.length, 2);
  assert.ok(Math.abs(a[0] + b[0]) < 3 && Math.abs(a[1] - b[1]) < 3 && a[1] > 75, `across from each other: ${a} and ${b}`);
});

test("the tool: files are written, a mended recipe is measured again, and no name leads out of the folder", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "comet-photo-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.copyFileSync(path.join(PHOTOS, "creature.png"), path.join(dir, "fox.png"));
  fs.symlinkSync(path.join(PHOTOS, "creature.png"), path.join(dir, "link.png"));
  const write = (name, bytes) => { fs.writeFileSync(path.join(dir, name), bytes); return { path: path.join(dir, name) }; };
  const { recipe } = make("creature.png"), run = (args) => runPhotoTool(args, dir, "fox", write);
  const got = JSON.parse((await run({ picture: "fox.png", recipe })).text);
  assert.ok(got.match > 90);
  for (const key of ["glbPath", "stlPath", "recipePath", "previewPngPath"]) assert.ok(fs.statSync(got[key]).size > 500, key);
  const bare = JSON.parse((await run({ picture: "fox.png", recipe: { ...recipe, marks: [] } })).text);
  assert.ok(bare.match < got.match, "without its face it matches less");
  for (const picture of ["../fox.png", "/etc/passwd", "a/fox.png", "link.png", "gone.png", 7]) assert.match((await run({ picture })).problem, /\.$/, `${picture}`);
  const wrong = { ...recipe, parts: [{ ...recipe.parts[0], lines: [[[0, 0], [1, 1]]] }] };
  assert.match((await run({ recipe: wrong })).problem, /needs 3 to 200 points/);
});
