// photo/: one picture becomes a 3D thing. The test pictures are our own (tools/make_test_photos.py), drawn by another
// renderer, and NAME_side.png is the true outline from the side, which photo/ never gets to see.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readPicture } from "../photo/read.mjs";
import { makeFromPicture } from "../photo/make.mjs";
import { matchOf } from "../photo/match.mjs";
import { LINEAR } from "../photo/find.mjs";
import { cushion } from "../photo/solid.mjs";
import { draw } from "../photo/curve.mjs";
import { turnedInside } from "../photo/shape.mjs";
import { bake, glbOf, stlOf } from "../photo/bake.mjs";
import { fill } from "../photo/look.mjs";
import { findPhotoProblems } from "../photo/check.mjs";
import { runPhotoTool } from "../mcp/tools_photo.mjs";
import { encodePng } from "../mcp/png.mjs";
import { readStl } from "../cad/stl.mjs";

const PHOTOS = path.join(path.dirname(fileURLToPath(import.meta.url)), "photos");
const photo = (name) => readPicture(fs.readFileSync(path.join(PHOTOS, name)));
const made = new Map();
const make = (file) => { if (!made.has(file)) made.set(file, makeFromPicture(photo(file))); return made.get(file); };

/** How much of the true side outline ours covers, both brought to one height: 0..1. */
function sideOverlap(name, nets) {
  const truth = photo(`${name}_side.png`), n = truth.width, on = (i) => truth.rgba[i * 4] > 127;
  let top = n, low = 0;
  for (let i = 0; i < n * n; i += 1) if (on(i)) { top = Math.min(top, Math.floor(i / n)); low = Math.max(low, Math.floor(i / n) + 1); }
  let y0 = Infinity, y1 = -Infinity;
  for (const net of nets) for (let i = 1; i < net.pos.length; i += 3) { y0 = Math.min(y0, net.pos[i]); y1 = Math.max(y1, net.pos[i]); }
  const s = (low - top) / (y1 - y0), ours = fill(nets, n, n, (net, i) => [n / 2 + net.pos[i * 3 + 2] * s, low - (net.pos[i * 3 + 1] - y0) * s, net.pos[i * 3]]);
  let both = 0, any = 0;
  for (let i = 0; i < n * n; i += 1) { const a = on(i), b = ours.net[i] >= 0; both += a && b; any += a || b; }
  return both / any;
}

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

// name: file, the least match, the least overlap with the true side, what must be found
const WANT = {
  mug: ["mug.jpg", 82, 0.93, (r) => { assert.equal(r.parts[0].form, "turn"); assert.ok(r.parts[0].open, "open at the top"); assert.equal(r.parts.length, 2, "a body and a handle"); }],
  lamp: ["lamp.jpg", 76, 0.83, (r) => { assert.equal(r.parts[0].form, "turn"); assert.equal(r.marks.filter((m) => m.band).length, 2, "stem and foot have their own paint"); }],
  tree: ["tree.jpg", 76, 0.8, (r) => { assert.equal(r.parts[0].form, "puff"); assert.ok(r.marks.some((m) => m.back), "the trunk is brown at the back too"); }],
  wave: ["wave.jpg", 85, 0.4, (r) => assert.ok(r.marks.length >= 1, "white foam")],
  creature: ["creature.png", 79, 0.75, (r) => { assert.equal(r.parts[0].form, "puff"); assert.equal(r.marks.filter((m) => !m.back).length, 4, "belly, two eyes, nose"); }],
};

for (const [name, [file, match, side, found]] of Object.entries(WANT)) {
  test(`${name}: found, matched, right from the side, closed, and a GLB with pictures`, async () => {
    const { recipe, score, rounds } = make(file);
    assert.deepEqual(findPhotoProblems(recipe), []);
    found(recipe);
    assert.ok(score.total >= match, `match ${score.total}`);
    assert.ok(rounds.filter((r) => r.kept).every((r, i, all) => !i || r.match > all[i - 1].match), "every kept round is better");
    const baked = bake(recipe, { size: 256 }), overlap = sideOverlap(name, baked);
    if (process.env.SAY) console.log(`SAY ${name} side ${overlap.toFixed(3)} match ${JSON.stringify(score)}`);
    assert.ok(overlap >= side, `side ${overlap}`);
    const stl = await stlOf(baked, 10), edges = new Map();
    assert.equal(stl.pieces, 1);
    for (const tri of readStl(stl.bytes)) tri.forEach((p, k) => { const key = [p, tri[(k + 1) % 3]].map((q) => q.map((v) => v.toFixed(4)).join()); edges.set(key.join("|"), (edges.get(key.join("|")) || 0) + 1); });
    const open = [...edges].filter(([key, n]) => { const [a, b] = key.split("|"); return a !== b && edges.get(`${b}|${a}`) !== n; });
    assert.equal(open.length, 0, "no open edge");
    assert.ok(baked.reduce((s, n) => s + n.idx.length / 3, 0) < 24000, "a light model");
    const glb = glbOf(recipe, baked, 10), json = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + new DataView(glb.buffer, glb.byteOffset).getUint32(12, true))));
    assert.ok(json.materials.every((m) => m.name && m.pbrMetallicRoughness.baseColorTexture && m.normalTexture), "named materials with pictures");
    assert.ok(json.meshes.every((m) => m.primitives[0].attributes.COLOR_0 === undefined), "no colours in the points");
    const high = json.accessors.filter((a) => a.type === "VEC3" && a.min).map((a) => [a.min[1], a.max[1]]);
    assert.ok(Math.abs(Math.max(...high.map((v) => v[1])) - Math.min(...high.map((v) => v[0])) - 0.1) < 1e-4, "10 cm high");
  });
}

test("a cut-out PNG works, a rough thing gets grain, and pictures without a clear thing are refused in one sentence", () => {
  const w = 160, paint = (at) => { const out = new Uint8Array(w * w * 4); for (let i = 0; i < w * w; i += 1) out.set(at(i % w, Math.floor(i / w)), i * 4); return { width: w, height: w, rgba: out }; };
  const noise = (x, y) => { const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return v - Math.floor(v); };
  const ball = (rough) => (x, y) => { const r = Math.hypot(x - 80, y - 80) / 60; if (r > 1) return [0, 0, 0, 0]; const l = 110 + 90 * Math.sqrt(1 - r * r) + rough * (noise(x >> 1, y >> 1) - 0.5); return [l, l * 0.7, l * 0.5, 255]; };
  const smooth = makeFromPicture(paint(ball(0))), rough = makeFromPicture(paint(ball(70)));
  assert.equal(smooth.recipe.grain, undefined);
  assert.ok(rough.recipe.grain.depth > 0.2);
  assert.throws(() => makeFromPicture(paint((x, y) => [noise(x, y) * 255, noise(y, x) * 255, noise(x + 9, y) * 255, 255])), /background is too busy/);
  assert.throws(() => makeFromPicture(paint(() => [200, 200, 200, 255])), /no clear thing/);
});

test("the tool: files are written, a mended recipe is measured again, and no name leads out of the folder", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "comet-photo-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.copyFileSync(path.join(PHOTOS, "creature.png"), path.join(dir, "fox.png"));
  fs.symlinkSync(path.join(PHOTOS, "creature.png"), path.join(dir, "link.png"));
  const write = (name, bytes) => { fs.writeFileSync(path.join(dir, name), bytes); return { path: path.join(dir, name) }; };
  const { recipe } = make("creature.png"), run = (args) => runPhotoTool(args, dir, "fox", write);
  const got = JSON.parse((await run({ picture: "fox.png", recipe })).text);
  assert.ok(got.match > 79);
  for (const key of ["glbPath", "stlPath", "recipePath", "previewPngPath"]) assert.ok(fs.statSync(got[key]).size > 500, key);
  const bare = JSON.parse((await run({ picture: "fox.png", recipe: { ...recipe, marks: [] } })).text);
  assert.ok(bare.match < got.match, "without its face it matches less");
  for (const picture of ["../fox.png", "/etc/passwd", "a/fox.png", "link.png", "gone.png", 7]) assert.match((await run({ picture })).problem, /\.$/, `${picture}`);
  const wrong = { ...recipe, parts: [{ ...recipe.parts[0], lines: [[[0, 0], [1, 1]]] }] };
  assert.match((await run({ recipe: wrong })).problem, /needs 3 to 200 points/);
});
