// A sharp paint edge gets its own points, so it comes out clean; "dent" presses a groove in.
import test from "node:test";
import assert from "node:assert/strict";
import { makeMeshes } from "../site/smooth/skin.js";
import { makeField } from "../site/smooth/field.js";
import { small, openEdges } from "./smooth_helpers.mjs";

const line = { mesh: "body", colour: "light", shape: "curve", points: [[-0.15, 0.7, 0.4], [0, 0.66, 0.41], [0.15, 0.7, 0.4]], r: [0.02, 0.02, 0.02], soft: 0.004 };
const make = (paint) => makeMeshes({ ...small(), paint }, { triangles: 6000 }).meshes[0];

/** Share of points that are neither the skin colour nor the line colour. */
const between = (mesh) => {
  let mixed = 0, light = 0;
  for (let v = 0; v < mesh.positions.length; v += 3) {
    const red = mesh.colours[v];
    if (red > 0.6) light += 1;
    else if (red > 0.1) mixed += 1;
  }
  return { mixed, light };
};

test("a thin painted line has its full colour along its whole length and stays closed", () => {
  const mesh = make([line]);
  assert.equal(openEdges(mesh.indices), 0);
  assert.ok(between(mesh).light > 40, JSON.stringify(between(mesh)));
  const xs = [];
  for (let v = 0; v < mesh.positions.length; v += 3) if (mesh.colours[v] > 0.6) xs.push(mesh.positions[v]);
  xs.sort((a, b) => a - b);
  assert.ok(xs.slice(1).every((x, i) => x - xs[i] < 0.04), "no gap in the line");
});

test("dent presses the painted place in, and only there", () => {
  const mesh = make([{ ...line, dent: 0.012 }]);
  const { distance } = makeField(small()).mesh("body");
  assert.equal(openEdges(mesh.indices), 0);
  let deepest = 0;
  for (let v = 0; v < mesh.positions.length; v += 3) {
    const d = distance(...mesh.positions.subarray(v, v + 3));
    deepest = Math.min(deepest, d);
    if (mesh.positions[v + 2] < 0) assert.ok(Math.abs(d) < 3e-3);
  }
  assert.ok(deepest < -0.009 && deepest > -0.02, `${deepest}`);
});

test("it keeps to the triangle limit", () => {
  const made = makeMeshes({ ...small(), paint: [line] }, { triangles: 4000 });
  assert.ok(made.triangles <= 4000, `${made.triangles}`);
  assert.equal(made.triangles, made.meshes.reduce((s, m) => s + m.indices.length / 3, 0));
});
