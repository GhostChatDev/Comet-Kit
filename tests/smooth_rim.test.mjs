// Clean edge loops: a smooth bead over the seam where lids meet the eye ball, round a mouth and
// round a shell of armour, and sheets that pass through the points they were given.
import test from "node:test";
import assert from "node:assert/strict";
import { checkRecipe } from "../site/smooth/rules.js";
import { makeMeshes } from "../site/smooth/skin.js";
import { makeField } from "../site/smooth/field.js";
import { expandEyes } from "../site/smooth/eyes.js";
import { shapeOf } from "../site/smooth/shapes.js";
import { slab } from "../site/smooth/slab.js";
import { slope } from "../site/smooth/tidy.js";
import { shadeMesh } from "../site/smooth/paint.js";
import { small, openEdges, volume, pieces } from "./smooth_helpers.mjs";
import { withEyes } from "./smooth_eyes_recipe.mjs";

const points = (mesh) => Array.from({ length: mesh.positions.length / 3 }, (_, v) => [...mesh.positions.subarray(v * 3, v * 3 + 3)]);
const gap = (p, list) => Math.min(...list.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])));

test("a bead covers the whole seam between each lid and its ball", () => {
  const made = makeMeshes(withEyes(), { triangles: 8000 });
  const rim = made.meshes.find((m) => m.name === "body rim");
  assert.equal(openEdges(rim.indices), 0);
  assert.ok(volume(rim) > 0);
  assert.equal(pieces(rim.indices, rim.positions.length / 3).length, 2);
  const head = makeField(expandEyes(withEyes()).recipe).mesh("body").distance;
  const all = points(rim), yaw = 0;
  let seen = 0;
  for (const side of [1, -1]) {
    for (let k = 0; k < 60; k += 1) {
      const phi = (k / 60) * 2 * Math.PI;
      for (let th = 0; th < 1.7; th += 0.005) {
        const p = [side * (0.16 + 0.1 * Math.sin(th) * Math.cos(phi + yaw)), 0.85 + 0.1 * Math.sin(th) * Math.sin(phi), 0.35 + 0.1 * Math.cos(th)];
        if (head(...p) >= 0) continue;
        assert.ok(gap(p, all) < 0.1 * 0.2, `seam point ${p.map((v) => v.toFixed(3))} is ${gap(p, all).toFixed(3)} from the bead`);
        seen += 1;
        break;
      }
    }
  }
  assert.ok(seen > 100, `${seen}`);
});

test("lash: the bead is that colour above the eye and the lid's own below", () => {
  const rim = makeMeshes(withEyes(), { triangles: 8000 }).meshes.find((m) => m.name === "body rim");
  const light = (keep) => {
    const list = points(rim).flatMap((p, v) => (keep(p[1]) ? [rim.colours[v * 3 + 2]] : []));
    return list.reduce((s, c) => s + c, 0) / list.length;
  };
  assert.ok(light((y) => y > 0.89) < light((y) => y < 0.81) * 0.5);
});

const mouth = (rim = { r: 0.012, colour: "light" }) => {
  const recipe = small();
  recipe.parts.push({ id: "mouth", mesh: "body", shape: "curve", points: [[-0.12, 0.72, 0.4], [0, 0.68, 0.42], [0.12, 0.72, 0.4]], r: [0.01, 0.04, 0.01], cut: true, blend: 0.02, colour: "skin", rim });
  return recipe;
};

test("a part's rim is one closed loop on its edge", () => {
  assert.deepEqual(checkRecipe(mouth()), []);
  const made = makeMeshes(mouth(), { triangles: 8000 });
  const rim = made.meshes.find((m) => m.name === "body rim");
  assert.equal(openEdges(rim.indices), 0);
  assert.ok(volume(rim) > 0);
  assert.equal(pieces(rim.indices, rim.positions.length / 3).length, 1);
  const cut = shapeOf(mouth().parts.at(-1)).distance, skin = makeField(mouth()).mesh("body").distance;
  for (const p of points(rim)) {
    assert.ok(Math.abs(cut(...p)) < 0.04, `off the mouth's edge: ${cut(...p)}`);
    assert.ok(Math.abs(skin(...p)) < 0.03, `off the skin: ${skin(...p)}`);
  }
  assert.ok(Math.max(...points(rim).map((p) => p[0])) > 0.1 && Math.min(...points(rim).map((p) => p[0])) < -0.1);
});

test("faulty rims are refused", () => {
  assert.match(checkRecipe(mouth({ r: 9, colour: "light" })).join(), /rim/);
  assert.match(checkRecipe(mouth({ r: 0.01, colour: "nothing" })).join(), /rim/);
  assert.match(checkRecipe(mouth({ r: 0.01, colour: "light", run: 1 })).join(), /rim/);
  const limb = small();
  limb.parts[1].rim = { r: 0.01, colour: "light" };
  assert.match(checkRecipe(limb).join(), /rim/);
  const taken = small();
  taken.parts[0].mesh = "body rim";
  assert.match(checkRecipe(taken).join(), /rim/);
});

test("a sheet marked through passes through its own points, however it bows", () => {
  const corners = [[0, 1, 0], [1, 1, -0.2], [1, 0, 0.1], [0, 0, -0.15]];
  const made = slab({ points: corners, thick: 0.03, bow: 0.1, through: true, hub: [0.5, 0.5, -0.05] });
  const all = Array.from({ length: made.positions.length / 3 }, (_, v) => made.positions.slice(v * 3, v * 3 + 3));
  for (const c of corners) assert.ok(gap(c, all) < 0.025, `${c}: ${gap(c, all)}`);
});

test("the skin round a rimmed cut takes its light from the skin without the cut", () => {
  const body = makeMeshes(mouth(), { triangles: 8000 }).meshes.find((m) => m.name === "body");
  const whole = makeField(small()).mesh("body").distance, cut = shapeOf(mouth().parts.at(-1)).distance;
  let seen = 0;
  points(body).forEach((p, v) => {
    if (cut(...p) > 0.06 || Math.abs(whole(...p)) > 0.003) return;
    const g = slope(whole, ...p, 0.008), long = Math.hypot(...g);
    const same = g.reduce((s, c, k) => s + (c / long) * body.normals[v * 3 + k], 0);
    assert.ok(same > 0.999, `normal tips into the mouth at ${p.map((c) => c.toFixed(3))}: ${same}`);
    seen += 1;
  });
  assert.ok(seen > 10, `${seen}`);
});

test("the shade round a rimmed hollow is even, not blotched", () => {
  const made = makeMeshes(mouth(), { triangles: 8000 }).meshes.find((m) => m.name === "body");
  const field = makeField(mouth()), host = field.mesh("body"), cut = shapeOf(mouth().parts.at(-1)).distance;
  const all = points(made);
  const jumps = (rim) => {
    const colours = new Float32Array(made.positions.length).fill(1);
    shadeMesh(field.scene, { ...host, shade: 0.9, bits: host.bits.map((b) => ({ ...b, rim: b.cut && rim })) }, made, colours);
    let sum = 0;
    for (let f = 0; f < made.indices.length; f += 1) {
      const a = made.indices[f], b = made.indices[f - (f % 3) + ((f + 1) % 3)];
      if (cut(...all[a]) < 0.03 && cut(...all[b]) < 0.03) sum += Math.abs(colours[a * 3] - colours[b * 3]);
    }
    return sum;
  };
  assert.ok(jumps(false) > 0);
  assert.ok(jumps(true) < jumps(false) * 0.6, `${jumps(true)} against ${jumps(false)}`);
});
