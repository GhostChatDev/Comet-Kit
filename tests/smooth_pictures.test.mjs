// Paint is drawn into a picture texel by texel, never cut into the triangles. This replaces
// smooth_crease.test.mjs: the same questions, asked of the picture.
import test from "node:test";
import assert from "node:assert/strict";
import { makeMeshes } from "../site/smooth/skin.js";
import { addPictures } from "../site/smooth/dress.js";
import { makeField } from "../site/smooth/field.js";
import { checkRecipe } from "../site/smooth/rules.js";
import { toGlb } from "../site/smooth/file.js";
import { small, openEdges } from "./smooth_helpers.mjs";
import { seams } from "./smooth_seams.mjs";

const line = { mesh: "body", colour: "light", shape: "curve", points: [[-0.15, 0.7, 0.371], [0, 0.66, 0.399], [0.15, 0.7, 0.371]], r: [0.02, 0.02, 0.02], soft: 0.004 };
const patch = { mesh: "body", colour: "light", shape: "ball", at: [0, 0.7, 0.4], size: [0.22, 0.3, 0.2], soft: 0.004 };
const make = (paint, more = {}, triangles = 6000) => {
  const recipe = { ...small(), paint, ...more };
  const made = makeMeshes(recipe, { triangles });
  return { recipe, made, shown: addPictures(recipe, made, { size: 512 }) };
};

/** Every texel of the body with the point of the surface it colours. */
function texels({ shown }, each) {
  const m = shown.meshes[0], size = shown.size;
  for (let f = 0; f < m.indices.length; f += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => m.indices[f + k]);
    const u = [a, b, c].map((v) => m.uv[v * 2] * size - 0.5), w = [a, b, c].map((v) => m.uv[v * 2 + 1] * size - 0.5);
    const det = (u[1] - u[0]) * (w[2] - w[0]) - (u[2] - u[0]) * (w[1] - w[0]);
    for (let y = Math.ceil(Math.min(...w)); y <= Math.max(...w); y += 1) {
      for (let x = Math.ceil(Math.min(...u)); x <= Math.max(...u); x += 1) {
        const s = ((x - u[0]) * (w[2] - w[0]) - (u[2] - u[0]) * (y - w[0])) / det, t = ((u[1] - u[0]) * (y - w[0]) - (x - u[0]) * (w[1] - w[0])) / det;
        if (s < 0 || t < 0 || s + t > 1) continue;
        const p = [0, 1, 2].map((k) => m.positions[a * 3 + k] * (1 - s - t) + m.positions[b * 3 + k] * s + m.positions[c * 3 + k] * t);
        const i = (y * size + x) * 3, area = Math.abs(det) ;
        each(p, shown.colour.subarray(i, i + 3), shown.normal.subarray(i, i + 3), area);
      }
    }
  }
}
const on = (paint) => makeField({ ...small(), parts: [{ id: "p", mesh: "m", colour: "#ffffff", ...paint, soft: undefined }] }).mesh("m").distance;

test("paint never cuts the triangles: the same triangles with and without it", () => {
  const bare = make([]).made.meshes[0], painted = make([patch]).made.meshes[0];
  assert.deepEqual(painted.indices, bare.indices);
  assert.deepEqual(painted.positions, bare.positions);
});

test("a thin painted line has its full colour along its whole length and stays closed", () => {
  const all = make([line]), xs = [];
  assert.equal(openEdges(all.made.meshes[0].indices), 0);
  texels(all, (p, rgb) => { if (rgb[0] > 200) xs.push(p[0]); });
  assert.ok(xs.length > 40, `${xs.length}`);
  xs.sort((a, b) => a - b);
  assert.ok(xs[0] < -0.14 && xs.at(-1) > 0.14 && xs.slice(1).every((x, i) => x - xs[i] < 0.02), "no gap in the line");
});

test("a sharp paint edge is a clean narrow line, not saw teeth", () => {
  const all = make([patch]), away = on({ shape: "ball", at: patch.at, size: patch.size });
  let wrong = 0, mixed = 0, seen = 0;
  texels(all, (p, rgb) => {
    const d = away(...p), light = rgb[0] > 200, skin = rgb[0] < 60;
    seen += 1;
    if (!light && !skin) mixed += 1;
    if ((d < -0.012 && !light) || (d > 0.012 && !skin)) wrong += 1;
  });
  assert.equal(wrong, 0, "every texel a hair off the edge has its own colour");
  assert.ok(mixed < seen * 0.01, `${mixed} of ${seen}`);
});

test("dent draws a groove into the normal picture there, and only there; the form stays", () => {
  const all = make([{ ...line, dent: 0.012 }]), { distance } = makeField(small()).mesh("body");
  for (let v = 0; v < all.made.meshes[0].positions.length; v += 3) assert.ok(Math.abs(distance(...all.made.meshes[0].positions.subarray(v, v + 3))) < 4e-3);
  const away = on({ shape: "curve", points: line.points, r: line.r });
  let tilted = 0;
  texels(all, (p, rgb, n) => {
    const tilt = Math.hypot(n[0] - 128, n[1] - 128);
    if (tilt > 20) tilted += 1;
    if (away(...p) > 0.05) assert.ok(tilt <= 4, `${p} ${tilt}`);
  });
  assert.ok(tilted > 30, `${tilted}`);
});

test("it keeps to the triangle limit", () => {
  const { made } = make([line], {}, 4000);
  assert.ok(made.triangles <= 4000, `${made.triangles}`);
  assert.equal(made.triangles, made.meshes.reduce((s, m) => s + m.indices.length / 3, 0));
});

test("both sides of a chart seam give the same light and the same colour", () => {
  const { shown } = make([patch], { meshes: { body: { pattern: { name: "scales", size: 0.12 } } } });
  const angles = seams(shown.meshes[0], shown.normal, shown.size, "normal");
  const colours = seams(shown.meshes[0], shown.colour, shown.size, "colour");
  assert.ok(angles.length > 100);
  assert.ok(angles[Math.floor(angles.length * 0.99)] < 3, `${angles[Math.floor(angles.length * 0.99)]} degrees`);
  assert.ok(colours[Math.floor(colours.length * 0.99)] < 12, `${colours[Math.floor(colours.length * 0.99)]} of 255`);
});

test("patterns: a size of 0 is refused, and so is NaN", () => {
  const faults = (pattern) => checkRecipe({ ...small(), meshes: { body: { pattern } } }).join("\n");
  assert.equal(faults({ name: "leather", size: 0.04 }), "");
  assert.match(faults({ name: "scales", size: 0 }), /size/);
  assert.match(faults({ name: "scales", size: NaN }), /size/);
  assert.match(faults({ name: "fur" }), /pattern/);
  assert.match(faults({ name: "scales", clear: [{ at: [0, NaN, 0], r: 1 }] }), /clear/);
  assert.match(faults({ name: "folds", pins: [[0, NaN, 0]] }), /pins/);
});

test("the file holds the skin, both pictures, stays small and is the same each time", async () => {
  const { shown, made, recipe } = make([patch]);
  const glb = await toGlb(shown, made.bones);
  assert.ok(glb.length < 1.5e6, `${glb.length}`);
  assert.deepEqual(await toGlb(addPictures(recipe, made, { size: 512 }), made.bones), glb);
});
