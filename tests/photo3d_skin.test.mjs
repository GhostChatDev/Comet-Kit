// The skin of a Photo to 3D model: the picture itself as a texture, sharp in front, calm at the sides, no face behind.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { cutViews } from "../site/photo3d-cut.js";
import { buildModel } from "../site/photo3d-skin.js";
import { toGlb } from "../site/photo3d-build.js";
import { look, makeFromViews } from "../photo/views.mjs";
import { readPicture } from "../photo/read.mjs";
import { encodePng } from "../mcp/png.mjs";
import { frogViews, paper } from "./photo_views_things.mjs";

const build = (p) => buildModel(cutViews({ width: p.width, height: p.height, data: p.rgba }));
const photo = (name) => build(readPicture(fs.readFileSync(new URL(`./photos/${name}.jpg`, import.meta.url))));
const GROUND = [34, 40, 44], SKIN = [205, 150, 120];
/** The model without light, as rows of colours; null is beside it. */
function seen(model, yaw, size = 420) {
  const { rgba } = look(model, yaw, size, { light: false });
  return (x, y) => { const c = [...rgba.subarray((y * size + x) * 4, (y * size + x) * 4 + 3)]; return c.every((v, k) => v === GROUND[k]) ? null : c; };
}
const all = (at, size = 420) => Array.from({ length: size * size }, (_, i) => at(i % size, (i / size) | 0)).filter(Boolean);
const off = (a, b) => Math.max(...a.map((v, k) => Math.abs(v - b[k])));

/** A plain figure: striped shirt (3 dots a stripe), a face with dark eyes and a red mouth, hair round it. */
function figure() {
  const p = paper(300, 500), HAIR = [90, 50, 30];
  for (const s of [-1, 1]) p.box(150 + s * 30 - 18, 300, 150 + s * 30 + 18, 480, [60, 80, 140]);
  p.box(100, 130, 200, 310, [200, 60, 60]);
  for (let x = 103; x < 200; x += 6) p.box(x, 130, x + 3, 310, [240, 200, 60]);
  p.box(138, 110, 162, 134, SKIN); p.oval(150, 75, 42, 50, HAIR); p.oval(150, 82, 28, 34, SKIN);
  for (const s of [-1, 1]) p.oval(150 + s * 11, 78, 5, 5, [10, 10, 10]);
  p.box(140, 98, 160, 103, [220, 20, 40]);
  return p;
}
/** Where a model has no picture to go by, neighbours are nearly alike: the mean step from dot to dot. */
function unrest(at, size = 420) {
  let sum = 0, n = 0;
  for (let y = 1; y < size; y += 1) for (let x = 1; x < size; x += 1) { const c = at(x, y), l = at(x - 1, y), u = at(x, y - 1); if (c && l && u) { sum += off(c, l) + off(c, u); n += 2; } }
  return sum / n;
}

test("the GLB carries the picture as a texture and no colours on the points", () => {
  const model = build(figure()), { texture: t } = model, glb = toGlb(model, encodePng(t.width, t.height, t.data));
  const view = new DataView(glb.buffer), long = view.getUint32(12, true), doc = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + long))), [part] = doc.meshes[0].primitives;
  assert.deepEqual(Object.keys(part.attributes).sort(), ["NORMAL", "POSITION", "TEXCOORD_0"]);
  assert.equal(doc.textures[doc.materials[0].pbrMetallicRoughness.baseColorTexture.index].source, 0);
  const at = doc.bufferViews[doc.images[0].bufferView], got = readPicture(glb.slice(28 + long + at.byteOffset, 28 + long + at.byteOffset + at.byteLength));
  assert.deepEqual([got.width, got.height], [t.width, t.height]);
  assert.equal(view.getUint32(8, true), glb.length);
  assert.equal(doc.bufferViews.every((v) => v.byteOffset % 4 === 0), true);
  assert.ok(model.uvs.every((v) => v >= 0 && v <= 1));
});

test("stripes three dots wide come through at full sharpness", () => {
  const p = figure(), { texture: t } = build(p), rows = [];
  // Somewhere on the texture the shirt lies as it was drawn, dot for dot.
  for (let y = 0; y < t.height; y += 1) { let same = 0; for (let x = 1; x < t.width; x += 1) { const a = (y * t.width + x) * 4, red = t.data[a + 1] < 75 && t.data[a] > 185, gold = t.data[a + 1] > 185 && t.data[a + 2] < 75; if (red || gold) same += 1; } rows.push(same); }
  assert.ok(rows.filter((n) => n >= 70).length > 140, `${rows.filter((n) => n >= 70).length} sharp rows`);
});

test("a picture bigger than the one it was cut from gives its own dots", () => {
  const p = figure(), big = { width: 600, height: 1000, data: new Uint8Array(600 * 1000 * 4) };
  for (let i = 0; i < 600 * 1000; i += 1) big.data.set(p.rgba.subarray((((i / 600) >> 1) * 300 + ((i % 600) >> 1)) * 4).subarray(0, 4), i * 4);
  const cut = cutViews({ width: 300, height: 500, data: p.rgba });
  /** Dots of the texture for a metre of the front. */
  const fine = ({ positions: P, normals: N, uvs: UV, texture: T, index }) => {
    let dots = 0, metres = 0;
    for (let t = 0; t < index.length; t += 3) for (let e = 0; e < 3; e += 1) { const a = index[t + e], b = index[t + ((e + 1) % 3)]; if (N[a * 3 + 2] > 0.95 && N[b * 3 + 2] > 0.95) { dots += Math.abs(UV[a * 2 + 1] - UV[b * 2 + 1]) * T.height; metres += Math.abs(P[a * 3 + 1] - P[b * 3 + 1]); } }
    return dots / metres;
  };
  const plain = fine(buildModel(cut)), better = fine(buildModel({ ...cut, full: big }));
  assert.ok(Math.abs(better / plain - 2) < 0.05, `${better} against ${plain}`);
});

/** The side view without the quarter next to the front: what faces sideways. */
const sideways = (model) => { const at = seen(model, 90); return (x, y) => (x < 224 ? at(x, y) : null); };

test("the sides are calm: no stripes of the front drawn along them", () => {
  const model = build(figure()), front = unrest(seen(model, 0)), side = unrest(sideways(model)), back = unrest(seen(model, 180));
  assert.ok(front > 12, `front ${front}`);
  assert.ok(side < 3 && back < 3, `side ${side}, back ${back}`);
});

test("with one picture the back of the head has no face", () => {
  const model = build(figure()), face = (at) => all(at).filter((c) => off(c, [10, 10, 10]) < 25 || off(c, [220, 20, 40]) < 25).length;
  assert.ok(face(seen(model, 0)) > 60, "eyes and mouth in front");
  assert.equal(face(seen(model, 180)), 0);
  assert.equal(face(sideways(model)), 0);
});

test("nothing of the background is on the model, from any side", () => {
  for (const name of ["figure_green", "figure_green_views"]) {
    const model = photo(name);
    for (const yaw of [0, 40, 90, 180, 270]) { const dots = all(seen(model, yaw)), green = dots.filter(([r, g, b]) => g > r + 14 && g > b + 14).length; assert.ok(green <= dots.length * 0.0005, `${name} at ${yaw}: ${green} of ${dots.length} green`); }
  }
  // White round blue trousers and brown hair would show as pale dots: the lowest third has none.
  for (const name of ["figure_white", "figure_white_views"]) {
    const model = photo(name);
    for (const yaw of [0, 40, 90, 180, 270]) { const at = seen(model, yaw); let pale = 0, n = 0; for (let y = 280; y < 400; y += 1) for (let x = 0; x < 420; x += 1) { const c = at(x, y); if (c) { n += 1; pale += Math.min(...c) > 200; } } assert.ok(pale <= n * 0.002, `${name} at ${yaw}: ${pale} of ${n} pale`); }
  }
});

test("with three views each side shows its own picture", () => {
  const { model } = makeFromViews({ wide: frogViews() }), count = (yaw, colour) => all(seen(model, yaw)).filter((c) => off(c, colour) < 20).length;
  assert.ok(count(180, [180, 60, 40]) > 1500, "the pack from behind");
  assert.ok(count(0, [180, 60, 40]) < 40, "and not from the front");
  for (const yaw of [0, 90, 270]) assert.ok(count(yaw, [245, 245, 220]) > 60, `an eye at ${yaw}`);
  assert.equal(count(180, [245, 245, 220]), 0);
});

test("with three views the face of the side picture does not show on the front", () => {
  // The same head three times; only the side picture has a yellow face.
  const p = paper(700, 300), HAIR = [90, 50, 30], head = (x, face) => { p.box(x - 14, 150, x + 14, 190, SKIN); p.box(x - 50, 180, x + 50, 290, [60, 80, 140]); p.oval(x, 95, 55, 65, HAIR); if (face) p.oval(...face); };
  head(120, [120, 105, 30, 40, SKIN]); head(350, [315, 105, 20, 45, [240, 220, 40]]); head(580);
  const model = build(p), yellow = all(seen(model, 90)).filter(([r, g, b]) => r > 190 && g > 170 && b < 90).length, at = seen(model, 0);
  assert.ok(yellow > 150, `it is on the side: ${yellow}`);
  // The rim of the head is its side; the middle is hair and skin and no mixture with yellow.
  let odd = 0;
  for (let y = 50; y < 180; y += 1) for (let x = 160; x < 260; x += 1) { const c = at(x, y); if (c && off(c, HAIR) > 14 && off(c, SKIN) > 14) odd += 1; }
  assert.ok(odd < 40, `${odd} dots in front are tinted`);
});

test("an arm wider in the side picture than from the front leaves no second arm on the body", () => {
  const p = paper(900, 400), COAT = [150, 80, 50], SLEEVE = [40, 160, 190], body = (x, half) => { p.oval(x, 50, 24, 30, SKIN); p.box(x - 12, 70, x + 12, 95, SKIN); p.box(x - half, 90, x + half, 360, COAT); };
  for (const x of [150, 750]) { body(x, 45); for (const s of [-1, 1]) { p.box(x + s * 62 - 9, 96, x + s * 62 + 9, 220, SLEEVE); p.box(x + s * 50 - 8, 92, x + s * 50 + 8, 108, SLEEVE); } }
  body(450, 42); p.box(428, 96, 472, 220, SLEEVE);
  const { positions: P, uvs: UV, texture: T, index } = build(p); let second = 0, n = 0;
  for (let t = 0; t < index.length; t += 3) {
    const v = [index[t], index[t + 1], index[t + 2]], mid = (list, w, k) => v.reduce((s, i) => s + list[i * w + k], 0) / 3, x = Math.abs(mid(P, 3, 0)), y = mid(P, 3, 1);
    if (x < 0.1 || x > 0.235 || y < 0.85 || y > 1.15) continue; // the side of the coat, behind the arm
    const at = (Math.floor(mid(UV, 2, 1) * T.height) * T.width + Math.floor(mid(UV, 2, 0) * T.width)) * 4; n += 1; second += T.data[at + 2] > T.data[at] ? 1 : 0;
  }
  assert.ok(n > 100, `${n} triangles`); assert.ok(second < n * 0.02, `${second} of ${n} triangles of the coat show the sleeve`);
});

test("a leg never borrows colour from the leg in front of it", () => {
  const p = paper(900, 400), RED = [200, 50, 50], BLUE = [50, 70, 190], body = (x, legs) => { p.box(x - 60, 40, x + 60, 200, [120, 120, 60]); for (const [a, b, c] of legs) p.oval(x + (a + b) / 2, 270, (b - a) / 2, 110, c); };
  // Left leg blue, right leg red (as the person has them); the left side picture sees the blue one.
  body(150, [[-58, -12, RED], [12, 58, BLUE]]); body(450, [[-30, 30, BLUE]]); body(750, [[-58, -12, BLUE], [12, 58, RED]]);
  const model = build(p), { positions: P, uvs: UV, texture: T, index } = model;
  let wrong = 0, n = 0;
  for (let t = 0; t < index.length; t += 3) {
    const v = [index[t], index[t + 1], index[t + 2]], mid = (list, w, k) => v.reduce((s, i) => s + list[i * w + k], 0) / 3, x = mid(P, 3, 0), y = mid(P, 3, 1);
    // The inner face of the blue leg, which the red leg hides from the other side.
    if (x < 0.05 || x > 0.14 || y > 0.8 || y < 0.3) continue;
    const at = (Math.floor(mid(UV, 2, 1) * T.height) * T.width + Math.floor(mid(UV, 2, 0) * T.width)) * 4;
    n += 1; wrong += T.data[at] > T.data[at + 2] ? 1 : 0;
  }
  assert.ok(n > 100, `${n} triangles`);
  assert.equal(wrong, 0);
});
