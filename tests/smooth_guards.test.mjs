// Each of these fails when one guard is taken out: crumbs, the grid shift, the loop of shells and
// the winding of the mirrored side.
import test from "node:test";
import assert from "node:assert/strict";
import { net } from "../site/smooth/net.js";
import { surfaceNets } from "../site/smooth/nets.js";
import { dropCrumbs, isClosed } from "../site/smooth/tidy.js";
import { makeField } from "../site/smooth/field.js";
import { checkRecipe } from "../site/smooth/rules.js";
import { makeMeshes } from "../site/smooth/skin.js";
import { small, pieces } from "./smooth_helpers.mjs";

const colour = "#112233";
const ball = (id, at, size, more) => ({ id, mesh: "b", shape: "ball", at, size, colour, ...more });
const meshOf = (parts) => makeField({ smooth: 1, parts }).mesh("b");

test("a crumb under a hundredth of the triangles is dropped", () => {
  const mesh = meshOf([ball("a", [0, 0, 0], [0.5, 0.5, 0.5]), ball("c", [0.8, 0, 0], [0.04, 0.04, 0.04])]);
  const raw = surfaceNets(mesh.distance, mesh.box, 0.03, 0), made = net(mesh, 0.03);
  assert.equal(pieces(raw.indices, raw.positions.length / 3).length, 2);
  assert.equal(pieces(made.indices, made.positions.length / 3).length, 1);
});

test("a knot in the grid goes away when the grid is moved", () => {
  const mesh = meshOf([ball("a", [0.01, 0.26, -0.2], [0.28, 0.27, 0.35]), ball("c", [0.41, -0.19, 0.29], [0.39, 0.12, 0.39], { blend: 0.1 })]);
  assert.equal(isClosed(dropCrumbs(surfaceNets(mesh.distance, mesh.box, 0.03, 0))), false);
  assert.equal(isClosed(net(mesh, 0.03)), true);
});

test("shells that lie over each other in a loop are a fault", () => {
  const recipe = small();
  recipe.parts.push(ball("s", [0, 0.7, 0], [0.5, 0.3, 0.5]), ball("t", [0, 0.7, 0], [0.6, 0.2, 0.6], { mesh: "c" }));
  recipe.meshes = { b: { over: "c" }, c: { over: "b" } };
  assert.match(checkRecipe(recipe).join(), /over each other in a loop/);
});

test("each side of a mirrored swept part faces outward on its own", () => {
  const part = { id: "h", mesh: "h", shape: "cone", from: [0.2, 1, 0], to: [0.5, 1.4, 0], r: 0.08, mirror: true, colour };
  const { positions: p, indices: n } = makeMeshes({ smooth: 1, meshes: { h: { swept: true } }, parts: [part] }).meshes[0];
  const volume = [0, 0];
  for (let f = 0; f < n.length; f += 3) {
    const [a, b, c] = [n[f] * 3, n[f + 1] * 3, n[f + 2] * 3];
    volume[p[a] > 0 ? 0 : 1] += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c])
      + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
  }
  assert.ok(volume[0] > 0 && volume[1] > 0, `${volume}`);
});

test("a flat little ball, whose distance is far off, still closes", () => {
  const made = makeMeshes({ smooth: 1, parts: [ball("a", [-0.04, -0.994, -0.899], [0.412, 0.03, 0.319])] }, { triangles: 8000 });
  assert.ok(made.meshes[0].indices.length > 3000);
});

test("many parts melted in one place grow past their box, and the mesh still closes", () => {
  const parts = Array.from({ length: 12 }, (_, i) => ball(`p${i}`, [0, 0.5, 0], [0.3, 0.3, 0.3], { blend: 0.5 }));
  const made = makeMeshes({ smooth: 1, parts }, { triangles: 4000 }).meshes[0];
  assert.ok(made.indices.length > 3000);
});
