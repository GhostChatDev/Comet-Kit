// Parts that keep their full shape, and exports that keep their real size.
// node --test tests/whole_parts.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import { loadManifold, partSolid } from "../cad/shapes.mjs";
import { buildParts } from "../cad/build.mjs";
import { toGlb, readGlb } from "../cad/glb.mjs";
import { toStl, readStl } from "../cad/stl.mjs";
import { heroFromWords } from "../site/character-words.js";

const M = await loadManifold();
const free = (parts) => parts.forEach((p) => p.solid.delete());
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex").slice(0, 16);

test("without the new settings the bytes are the same as before", () => {
  const shed = JSON.parse(fs.readFileSync(new URL("../templates/shed/recipe.json", import.meta.url)));
  for (const [recipe, glb, stl] of [[shed, "52262e6960f42a92", "09b3aa6c95b54606"], [heroFromWords("knight"), "7ede0abc9dcc02d3", "b39508e58f2e8586"]]) {
    const parts = buildParts(M, recipe);
    assert.equal(sha(toGlb(parts, { palette: recipe.palette })), glb, recipe.name);
    assert.equal(sha(toStl(M, parts).bytes), stl, recipe.name);
    free(parts);
  }
});

test("a whole part keeps its full shape, closed and not empty; cut parts still cut", () => {
  for (const words of ["knight", "wizard", "robot", "small hero", ""]) {
    const recipe = heroFromWords(words);
    const parts = buildParts(M, recipe, { whole: true });
    assert.equal(parts.length, recipe.parts.length);
    parts.forEach((p, i) => {
      const alone = partSolid(M, recipe.parts[i]);
      assert.ok(Math.abs(p.solid.volume() - alone.volume()) < 1e-6, `${words} ${p.name}`);
      assert.equal(p.solid.status(), "NoError");
      assert.ok(p.solid.volume() > 0);
      alone.delete();
    });
    free(parts);
  }
  const block = { name: "a", size: [8, 8, 8], palette: {}, parts: [
    { name: "block", shape: "box", at: [0, 0, 0], size: [8, 8, 8], colour: "red" },
    { name: "hole", shape: "box", at: [0, 0, 0], size: [4, 8, 8], cut: true },
  ] };
  const [only, ...rest] = buildParts(M, block, { whole: true });
  assert.equal(rest.length, 0);
  assert.ok(Math.abs(only.solid.volume() - 256) < 1e-6);
  only.solid.delete();
});

test("with a reference height one part keeps its real size and place", () => {
  const recipe = heroFromWords("knight");
  const parts = buildParts(M, recipe, { whole: true });
  const boot = parts.filter((p) => p.name === "boot_l"); // 3 x 6 x 3 voxels at [12, 14, 0]
  const tall = 35; // the knight reaches z = 35 (crest)
  const unit = 80 / tall; // mm per voxel at 8 cm
  const stl = toStl(M, boot, { heightCm: 8, reference: tall });
  const pts = readStl(stl.bytes).flat();
  const range = (i) => [Math.min(...pts.map((p) => p[i])), Math.max(...pts.map((p) => p[i]))];
  [[12, 15], [-20, -14], [0, 3]].forEach(([lo, hi], i) => {
    assert.ok(Math.abs(range(i)[0] - lo * unit) < 0.01 && Math.abs(range(i)[1] - hi * unit) < 0.01, `axis ${i}: ${range(i)}`);
  });
  const node = readGlb(toGlb(boot, { palette: recipe.palette, heightCm: 8, reference: tall })).nodes[0];
  assert.ok(Math.abs((node.bounds.max[1] - node.bounds.min[1]) * 1000 - 3 * unit) < 0.01);
  assert.ok(Math.abs(node.bounds.min[0] * 1000 - 12 * unit) < 0.01);
  free(parts);
});
