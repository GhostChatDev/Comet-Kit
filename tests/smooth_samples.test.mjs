import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { checkRecipe } from "../site/smooth/rules.js";
import { makeMeshes } from "../site/smooth/skin.js";
import { addPictures } from "../site/smooth/dress.js";
import { toGlb } from "../site/smooth/file.js";
import { makeField } from "../site/smooth/field.js";
import { expandFace } from "../site/smooth/eyes.js";
import { openEdges, pieces } from "./smooth_helpers.mjs";

for (const name of ["dragon", "cat", "knight"]) {
  test(`${name}: sound meshes at the game size, standing on the ground`, () => {
    const recipe = JSON.parse(fs.readFileSync(new URL(`../site/smooth/samples/${name}.json`, import.meta.url), "utf8"));
    assert.deepEqual(checkRecipe(recipe), []);
    const made = makeMeshes(recipe, { triangles: 20000 });
    assert.ok(made.triangles <= 20000, `${made.triangles} triangles`);
    assert.ok(made.triangles > 15000, `${made.triangles} triangles`);
    let low = Infinity;
    for (const mesh of made.meshes) {
      assert.equal(openEdges(mesh.indices), 0, mesh.name);
      const total = mesh.indices.length / 3;
      assert.ok(total > 0, mesh.name);
      for (const n of pieces(mesh.indices, mesh.positions.length / 3)) assert.ok(n >= total * 0.01, mesh.name);
      assert.ok(mesh.positions.every(Number.isFinite) && mesh.normals.every(Number.isFinite), mesh.name);
      for (let v = 1; v < mesh.positions.length; v += 3) low = Math.min(low, mesh.positions[v]);
    }
    assert.ok(Math.abs(low) <= 0.01, `lowest point ${low}`);
  });
}

for (const name of ["dragon", "cat", "knight"]) {
  const recipe = JSON.parse(fs.readFileSync(new URL(`../site/smooth/samples/${name}.json`, import.meta.url), "utf8"));
  test(`${name}: no cut in the face and no ring; each eye shows a third to a half and keeps inside the profile`, () => {
    const made = makeMeshes(recipe, { triangles: 20000 }), full = expandFace(recipe).recipe;
    assert.ok(made.meshes.every((m) => m.name !== "body rim"));
    for (const part of full.parts.filter((p) => p.cut && p.mesh === "body" && p.bone === "head")) assert.ok(part.blend >= 0.02, part.id);
    const head = makeField(full).mesh("body").distance;
    const front = (low, high, wide) => {
      let best = -9;
      for (let y = low; y <= high; y += 0.02) {
        for (let x = 0; x <= wide; x += 0.04) {
          let z = 2;
          while (z > -1 && head(x, y, z) > 0.002) z -= Math.max(head(x, y, z) * 0.7, 0.002);
          best = Math.max(best, z);
        }
      }
      return best;
    };
    for (const eye of recipe.eyes) {
      let out = 0;
      for (let i = 0; i < 2000; i += 1) {
        const y = 1 - (2 * (i + 0.5)) / 2000, a = i * 2.399963, r = Math.sqrt(1 - y * y);
        if (head(eye.at[0] + eye.r * r * Math.cos(a), eye.at[1] + eye.r * y, eye.at[2] + eye.r * r * Math.sin(a)) >= 0) out += 1;
      }
      assert.ok(out / 2000 > 0.33 && out / 2000 < 0.5, `${out / 2000} shows`);
      // The line from the brow to the cheek or muzzle, at the height of the eye.
      const brow = front(eye.at[1] + eye.r * 0.4, eye.at[1] + eye.r * 2, eye.at[0] + eye.r);
      const cheek = front(eye.at[1] - eye.r * 2, eye.at[1] - eye.r * 0.4, eye.at[0] + eye.r);
      assert.ok(eye.at[2] + eye.r <= (brow + cheek) / 2 + 0.005, `${eye.at[2] + eye.r} past ${brow} and ${cheek}`);
    }
  });
  test(`${name}: 90 texels across the mouth, and a file under 1.5 MB`, async () => {
    const made = makeMeshes(recipe, { triangles: 20000 }), shown = addPictures(recipe, made);
    const m = shown.meshes.find((x) => x.name === "body"), { at, w } = recipe.mouths[0];
    let uv = 0, world = 0;
    for (let f = 0; f < m.indices.length; f += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => m.indices[f + k]);
      const p = m.positions.subarray(a * 3, a * 3 + 3);
      if (Math.abs(p[0] - at[0]) > w || Math.abs(p[1] - at[1]) > w * 0.6 || p[2] < at[2] - w) continue;
      const u = [0, 1, 2].map((k) => m.positions[b * 3 + k] - p[k]), v = [0, 1, 2].map((k) => m.positions[c * 3 + k] - p[k]);
      world += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
      uv += Math.abs((m.uv[b * 2] - m.uv[a * 2]) * (m.uv[c * 2 + 1] - m.uv[a * 2 + 1]) - (m.uv[c * 2] - m.uv[a * 2]) * (m.uv[b * 2 + 1] - m.uv[a * 2 + 1])) / 2;
    }
    const texels = Math.sqrt(uv / world) * shown.size * 2 * w;
    assert.ok(texels >= 90, `${texels} texels`);
    const glb = await toGlb(shown, made.bones);
    assert.ok(glb.length < 1.5e6, `${glb.length} bytes`);
  });
}
