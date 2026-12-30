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

// A sharp edge is cut along its own line: the strip where one colour runs into the other stays
// as narrow as the paint says, with no saw teeth a triangle wide.
const blend = (mesh) => {
  let area = 0;
  const p = mesh.positions;
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => mesh.indices[t + k]);
    const red = [a, b, c].map((v) => mesh.colours[v * 3]);
    if (Math.max(...red) - Math.min(...red) < 0.3) continue;
    const u = [0, 1, 2].map((i) => p[b * 3 + i] - p[a * 3 + i]), v = [0, 1, 2].map((i) => p[c * 3 + i] - p[a * 3 + i]);
    area += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
  }
  return area;
};

test("a sharp paint edge is a clean narrow line, not saw teeth", () => {
  const patch = { mesh: "body", colour: "light", shape: "ball", at: [0, 0.7, 0.4], size: [0.22, 0.3, 0.2], soft: 0.004 };
  const mesh = make([patch]);
  assert.equal(openEdges(mesh.indices), 0);
  // The patch's edge is about 1.5 long and the two colours meet over 0.008.
  assert.ok(blend(mesh) < 0.016, `${blend(mesh)}`);
});
