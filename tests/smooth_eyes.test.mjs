// Eyes are drawn: a round ball of its own with a picture made by formula, that passes through
// the skin of a head with no hole in it. The lids are in smooth_lid.test.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { checkRecipe } from "../site/smooth/rules.js";
import { makeMeshes } from "../site/smooth/skin.js";
import { makeField } from "../site/smooth/field.js";
import { expandFace } from "../site/smooth/eyes.js";
import { eyePicture } from "../site/smooth/eye.js";
import { addPictures } from "../site/smooth/dress.js";
import { small, openEdges, volume, pieces } from "./smooth_helpers.mjs";
import { withEyes } from "./smooth_eyes_recipe.mjs";

test("the two eyes are round balls of about 400 triangles that look at one point", () => {
  assert.deepEqual(checkRecipe(withEyes()), []);
  const eyes = makeMeshes(withEyes(), { triangles: 6000 }).meshes.find((m) => m.name === "eyes");
  const count = eyes.indices.length / 3;
  assert.ok(count >= 700 && count <= 900, `${count}`);
  assert.equal(openEdges(eyes.indices), 0);
  assert.ok(volume(eyes) > 0);
  assert.equal(eyes.uv.length / 2, eyes.positions.length / 3);
  // Each ball has its own cell of the picture, and the middle of its cell sits where the ball
  // faces the point both look at.
  let seen = 0;
  for (let v = 0; v < eyes.uv.length / 2; v += 1) {
    const x = eyes.positions[v * 3];
    if (Math.hypot(eyes.uv[v * 2] - (x > 0 ? 0.25 : 0.75), eyes.uv[v * 2 + 1] - 0.25) > 1e-6) continue;
    const p = eyes.positions.subarray(v * 3, v * 3 + 3), centre = [p[0] > 0 ? 0.16 : -0.16, 0.85, 0.295];
    const out = [0, 1, 2].map((k) => p[k] - centre[k]), to = [0, 1, 2].map((k) => [0, 0.85, 3][k] - centre[k]);
    const cos = out.reduce((s, c, k) => s + c * to[k], 0) / Math.hypot(...out) / Math.hypot(...to);
    assert.ok(cos > 0.9999, `${cos}`);
    seen += 1;
  }
  assert.equal(seen, 2);
});

test("the picture: white, a darker rim round the iris, a lighter lower half, a pupil and two lights", () => {
  const colours = { iris: [0.1, 0.35, 0.05], pupil: "round" };
  const rgb = eyePicture(colours, 256);
  const at = (x, y) => [...rgb.subarray((y * 256 + x) * 3, (y * 256 + x) * 3 + 3)];
  const sum = (c) => c[0] + c[1] + c[2];
  assert.ok(sum(at(20, 128)) > 600, "white");
  assert.ok(sum(at(128, 40)) < sum(at(128, 216)) - 30, "a shadow under the lid");
  assert.ok(sum(at(128, 128)) < 80, "pupil");
  assert.ok(sum(at(128, 162)) > sum(at(128, 94)) + 40, "lighter below");
  assert.ok(sum(at(174, 128)) < sum(at(166, 128)) - 30, "darker rim");
  let lights = 0;
  for (let y = 60; y < 200; y += 1) for (let x = 60; x < 200; x += 1) if (sum(at(x, y)) > 720) lights += 1;
  assert.ok(lights > 150 && lights < 2000, `${lights}`);
  const slit = eyePicture({ ...colours, pupil: "slit" }, 256);
  assert.ok(slit[(128 * 256 + 140) * 3 + 1] > rgb[(128 * 256 + 140) * 3 + 1] + 20, "a slit is narrow");
  assert.deepEqual(eyePicture(colours, 256), rgb);
});

test("a third to a half of the ball shows, through skin that has a soft dent and no hole", () => {
  const made = makeMeshes(withEyes(), { triangles: 6000 });
  const full = expandFace(withEyes()).recipe, head = makeField(full).mesh("body").distance;
  // Count over the ball itself, by area, not over its vertices (they crowd at the front).
  let hidden = 0;
  for (let i = 0; i < 2000; i += 1) {
    const y = 1 - (2 * (i + 0.5)) / 2000, a = i * 2.399963, r = Math.sqrt(1 - y * y);
    if (head(0.16 + 0.1 * r * Math.cos(a), 0.85 + 0.1 * y, 0.295 + 0.1 * r * Math.sin(a)) < 0) hidden += 1;
  }
  assert.ok(1 - hidden / 2000 > 0.33 && 1 - hidden / 2000 < 0.5, `${1 - hidden / 2000} shows`);
  // Whatever the face takes away, it takes softly: no cut with an edge, so no hole.
  for (const part of full.parts.filter((p) => p.cut)) assert.ok(part.blend >= 0.1 * 0.6, `${part.id}: ${part.blend}`);
  const body = made.meshes.find((m) => m.name === "body");
  assert.equal(openEdges(body.indices), 0);
  assert.equal(pieces(body.indices, body.positions.length / 3).length, 1);
  // And no ring of beads round an eye, ever.
  assert.deepEqual(made.meshes.map((m) => m.name), ["body", "body lids", "eyes"]);
});

test("the lid throws its shade on the ball: the white and the iris are darker under it", () => {
  const dress = addPictures(withEyes(), makeMeshes(withEyes(), { triangles: 6000 }), { size: 512 });
  const { rgb, size } = dress.meshes.find((m) => m.name === "eyes").picture;
  assert.equal(size, 512);
  const sum = (x, y) => rgb[(y * size + x) * 3] + rgb[(y * size + x) * 3 + 1] + rgb[(y * size + x) * 3 + 2];
  // In the left ball's cell: toward the top is darker than the same way toward the bottom.
  assert.ok(sum(40, 40) < sum(40, 216) - 40, `${sum(40, 40)} ${sum(40, 216)}`);
});

test("faulty eyes are refused in plain sentences", () => {
  const faults = (change) => { const r = withEyes(); change(r); return checkRecipe(r).join("\n"); };
  assert.match(faults((r) => { r.eyes[0].r = NaN; }), /eye 1: r/);
  assert.match(faults((r) => { r.eyes[0].r = 0; }), /eye 1: r/);
  assert.match(faults((r) => { r.eyes[0].iris = "gold"; }), /eye 1: iris/);
  assert.match(faults((r) => { r.eyes[0].pupil = "star"; }), /eye 1: pupil/);
  assert.match(faults((r) => { r.eyes[0].mesh = "none"; }), /eye 1/);
  assert.match(faults((r) => { r.eyes[0].run = 1; }), /unknown key 'run'/);
  assert.match(faults((r) => { r.gaze = [0, NaN, 1]; }), /gaze/);
  assert.match(faults((r) => { r.eyes = 4; }), /eyes/);
  assert.match(faults((r) => { r.parts.push({ id: "e", mesh: "eyes", shape: "ball", at: [0, 0, 0], size: [1, 1, 1], colour: "skin" }); }), /eyes/);
});
