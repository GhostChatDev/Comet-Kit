// A crisp paint edge gets texels of its own, so that it does not show saw teeth.
import test from "node:test";
import assert from "node:assert/strict";
import { makeMeshes } from "../site/smooth/skin.js";
import { addPictures } from "../site/smooth/dress.js";
import { small } from "./smooth_helpers.mjs";

const patch = (soft) => ({ mesh: "body", colour: "light", shape: "ball", at: [0, 0.7, 0.4], size: [0.18, 0.3, 0.2], soft });

/** Texels for each unit of length on the front of the body, round the edge of the patch. */
function density(soft) {
  const recipe = { ...small(), paint: [patch(soft)] };
  recipe.bones = [...recipe.bones, { name: "head", parent: "hips", at: [0, 1.4, 0] }];
  const made = makeMeshes(recipe, { triangles: 6000 }), shown = addPictures(recipe, made, { size: 512 });
  const m = shown.meshes[0];
  let uv = 0, world = 0;
  for (let f = 0; f < m.indices.length; f += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => m.indices[f + k]);
    const p = m.positions.subarray(a * 3, a * 3 + 3);
    if (p[2] < 0.25 || Math.abs(Math.abs(p[0]) - 0.17) > 0.03 || Math.abs(p[1] - 0.7) > 0.1) continue;
    const u = [0, 1, 2].map((k) => m.positions[b * 3 + k] - p[k]), v = [0, 1, 2].map((k) => m.positions[c * 3 + k] - p[k]);
    world += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
    uv += Math.abs((m.uv[b * 2] - m.uv[a * 2]) * (m.uv[c * 2 + 1] - m.uv[a * 2 + 1]) - (m.uv[c * 2] - m.uv[a * 2]) * (m.uv[b * 2 + 1] - m.uv[a * 2 + 1])) / 2;
  }
  return Math.sqrt(uv / world) * shown.size;
}

test("a sharp edge on the front gets more texels than a soft one", () => {
  const crisp = density(0.006), soft = density(0.1);
  assert.ok(crisp > soft * 1.25, `${crisp} against ${soft}`);
});
