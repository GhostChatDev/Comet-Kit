// The optional depth picture (photo/depth.mjs): a hint a person may bring. NAME_depth.png are the true depths of our own test things.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";
import { readPicture } from "../photo/read.mjs";
import { studyPicture } from "../photo/study.mjs";
import { depthOn, fitDepth } from "../photo/depth.mjs";
import { makeFromPicture } from "../photo/make.mjs";
import { runPhotoTool } from "../mcp/tools_photo.mjs";
import { encodePng } from "../mcp/png.mjs";

const PHOTOS = path.join(path.dirname(fileURLToPath(import.meta.url)), "photos");
const photo = (name) => readPicture(fs.readFileSync(path.join(PHOTOS, name)));
const grey = (w, h, at) => { const rgba = new Uint8Array(w * h * 4); for (let i = 0; i < w * h; i += 1) { const v = at(i % w, Math.floor(i / w)); rgba.set([v, v, v, 255], i * 4); } return { width: w, height: h, rgba }; };

test("a 16 bit grey PNG keeps all its steps, and an odd size of the same shape lies in the right place", () => {
  // Two dots, written by hand: 0x0102 and 0xffff.
  const part = (type, data) => { const body = Buffer.concat([Buffer.from(type), Buffer.from(data)]), out = Buffer.alloc(body.length + 8); out.writeUInt32BE(data.length, 0); body.copy(out, 4); return out; };
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part("IHDR", [0, 0, 0, 2, 0, 0, 0, 1, 16, 0, 0, 0, 0]), part("IDAT", deflateSync(Buffer.from([0, 1, 2, 255, 255]))), part("IEND", [])]);
  const { fine } = readPicture(png);
  assert.deepEqual([...fine].map((v) => Math.round(v * 65535)), [0x0102, 0xffff]);
  const study = studyPicture(photo("creature.png")), { width: w } = study.picture;
  // Brightness that rises evenly to the right in the whole picture has to do so on our dots too.
  const { near, sure } = depthOn(grey(123, 121, (x) => x * 2), study), k = (study.cut[2] - study.cut[0]) / w;
  for (let i = 0; i < near.length; i += 97) if (sure[i]) assert.ok(Math.abs(near[i] * 255 - (((study.cut[0] + ((i % w) + 0.5) * k) / 400) * 123 - 0.5) * 2) < 1.2);
});

test("a depth picture of another shape, without depth or the wrong way round is refused in one sentence", () => {
  const picture = photo("creature.png"), depth = photo("creature_depth.png"), study = studyPicture(picture);
  assert.throws(() => depthOn(grey(400, 200, (x) => x % 256), study), /another shape/);
  assert.throws(() => depthOn(grey(400, 400, () => 90), study), /shows no depth/);
  const turned = { ...depth, rgba: depth.rgba.map((v, i) => (i % 4 === 3 ? 255 : 255 - v)) };
  assert.throws(() => makeFromPicture(picture, { depth: turned }), /wrong way round/);
});

test("with a depth picture the tree is truer than without, and still matches its picture", () => {
  const depth = photo("tree_depth.png"), { score, study, seen, recipe, rounds } = makeFromPicture(photo("tree.jpg"), { depth });
  assert.ok(score.total >= 89.5, `match ${score.total}`);
  assert.ok(rounds.length > 10 && recipe.parts[0].bumps.length > 50);
  const { like } = fitDepth(depthOn(depth, study), seen);
  if (process.env.SAY) console.log(`SAY like the true depth ${like.toFixed(3)} match ${score.total}`);
  assert.ok(like > 0.96, `like the true depth: ${like}, 0.928 without the hint`);
});

test("the tool: a depth picture is off unless named, goes with a picture, and lies in the same folder", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "comet-depth-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.copyFileSync(path.join(PHOTOS, "wave.jpg"), path.join(dir, "wave.jpg"));
  const small = grey(40, 40, (x) => x * 6);
  fs.writeFileSync(path.join(dir, "wide.png"), encodePng(40, 20, small.rgba.subarray(0, 40 * 20 * 4)));
  const write = (name) => ({ path: path.join(dir, name) }), run = async (args) => (await runPhotoTool(args, dir, "wave", write)).problem;
  assert.match(await run({ picture: "wave.jpg", depth: "../x.png" }), /plain name/);
  assert.match(await run({ picture: "wave.jpg", depth: "gone.png" }), /no picture gone\.png/);
  assert.match(await run({ picture: "wave.jpg", depth: "wide.png" }), /another shape/);
  assert.match(await run({ depth: "wide.png", recipe: { kind: "photo", parts: [{ name: "a", form: "turn", line: [[9, 0], [9, 9]], colour: "#ffffff" }] } }), /goes with a picture/);
});
