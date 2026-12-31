// The upper lid: a thin shell over the top of the eye that reads as one skin with the head. It
// takes the place of the bead that used to hide the cut seam (once in smooth_rim.test.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { makeMeshes } from "../site/smooth/skin.js";
import { makeField } from "../site/smooth/field.js";
import { expandFace } from "../site/smooth/eyes.js";
import { lidFrame } from "../site/smooth/lid.js";
import { painter, shadeMesh } from "../site/smooth/paint.js";
import { slope } from "../site/smooth/tidy.js";
import { openEdges, volume, pieces } from "./smooth_helpers.mjs";
import { withEyes } from "./smooth_eyes_recipe.mjs";

const recipe = withEyes();
const made = makeMeshes(recipe, { triangles: 8000 });
const lids = made.meshes.find((m) => m.name === "body lids");
const full = expandFace(recipe).recipe, field = makeField(full), host = field.mesh("body"), head = host.distance;
const at = (v) => [...lids.positions.subarray(v * 3, v * 3 + 3)];
const all = Array.from({ length: lids.positions.length / 3 }, (_, v) => at(v));
const sides = [1, -1].map((side) => ({ side, centre: [0.16 * side, 0.85, 0.295], frame: lidFrame(recipe.eyes[0], side) }));
const own = (p) => sides[p[0] > 0 ? 0 : 1];
const far = (p) => Math.hypot(...p.map((c, k) => c - own(p).centre[k]));

test("two closed thin shells, a little bigger than the ball and never inside it", () => {
  assert.equal(openEdges(lids.indices), 0);
  assert.ok(volume(lids) > 0);
  assert.equal(pieces(lids.indices, all.length).length, 2);
  for (const p of all) assert.ok(far(p) > 0.1 * 1.005 && far(p) < 0.1 * 1.15, `${far(p)}`);
});

test("it covers the top of the iris and leaves the middle of the eye open", () => {
  for (const { centre, frame } of sides) {
    assert.ok(frame.margin(centre[0], centre[1] + 0.09, centre[2] + 0.05) > 0, "above the edge");
    assert.ok(frame.margin(centre[0], centre[1], centre[2] + 0.1) < 0, "the middle is open");
    // The iris reaches about 45 degrees up; the lid comes down over it.
    assert.ok(frame.margin(centre[0], centre[1] + 0.1 * Math.sin(0.75), centre[2] + 0.1 * Math.cos(0.75)) > 0);
  }
});

test("mood: a lower edge covers more, and a tilt brings the inner corner down", () => {
  const eye = recipe.eyes[0], edgeAt = (more, x) => {
    const frame = lidFrame({ ...eye, ...more });
    let y = -0.09;
    while (frame.margin(x, 0.85 + y, 0.37) < 0 && y < 0.2) y += 0.001;
    return y;
  };
  assert.ok(edgeAt({ open: 10 }, 0.16) < edgeAt({ open: 40 }, 0.16) - 0.02);
  const inner = edgeAt({ tilt: 20 }, 0.11), outer = edgeAt({ tilt: 20 }, 0.21);
  assert.ok(inner < outer - 0.01, `${inner} ${outer}`);
});

test("it passes into the head all round: the back and the top are inside", () => {
  let behind = 0;
  for (const p of all) {
    const { centre } = own(p);
    if (p[2] - centre[2] > -0.03 && p[1] - centre[1] < 0.108) continue;
    assert.ok(head(...p) < 0.004, `a lid point stands free at ${p.map((c) => c.toFixed(3))}: ${head(...p)}`);
    behind += 1;
  }
  assert.ok(behind > 100, `${behind}`);
});

test("where it meets the head its normals are the head's own, so no line is seen", () => {
  let seen = 0;
  all.forEach((p, v) => {
    if (far(p) < 0.108 || Math.abs(head(...p)) > 0.003) return;
    const g = slope(head, ...p, 0.008), long = Math.hypot(...g);
    const same = g.reduce((s, c, k) => s + (c / long) * lids.normals[v * 3 + k], 0);
    assert.ok(same > 0.99, `the light breaks at ${p.map((c) => c.toFixed(3))}: ${same}`);
    seen += 1;
  });
  assert.ok(seen > 4, `${seen}`);
});

test("it has the head's colour and shade there, and a darker line along its edge", () => {
  const paint = painter(full, field, host);
  const shade = new Float32Array(lids.positions.length).fill(1);
  shadeMesh(field.scene, host, { positions: lids.positions, normals: lids.normals }, shade);
  const high = [], edge = [];
  all.forEach((p, v) => {
    if (far(p) < 0.108) return;
    const margin = own(p).frame.margin(...p), blue = lids.colours[v * 3 + 2];
    if (margin > 0.3 && head(...p) >= 0) assert.ok(Math.abs(blue - paint(...p).rgb[2] * shade[v * 3 + 2]) < 0.02);
    if (margin > 0.3) high.push(blue);
    if (margin < 0.02 && p[2] > 0.35) edge.push(blue);
  });
  const mean = (list) => list.reduce((s, c) => s + c, 0) / list.length;
  assert.ok(edge.length > 10 && high.length > 10);
  assert.ok(mean(edge) < mean(high) * 0.5, `${mean(edge)} against ${mean(high)}`);
});

test("lids move with the eye's bone and come out the same bytes each time", () => {
  const again = makeMeshes(withEyes(), { triangles: 8000 }).meshes.find((m) => m.name === "body lids");
  for (const key of ["positions", "normals", "colours", "indices", "joints", "weights"]) {
    assert.deepEqual(Buffer.from(again[key].buffer), Buffer.from(lids[key].buffer), key);
  }
  assert.ok(lids.weights.every((w, i) => w === (i % 4 ? 0 : 1)));
});
