// The sculpt and texture bake of the lizard guard: run with node --test.
import test from "node:test";
import assert from "node:assert/strict";
import { bakeGuard } from "../site/smooth/sculpt/bake.js";
import { bases } from "../site/smooth/sculpt/bake-base.js";
import { cached } from "../site/smooth/sculpt/bake-cache.js";
import { smooth } from "../site/smooth/sculpt/bake-noise.js";
import { BLOCK } from "../site/smooth/sculpt/bake-guard.js";
import { checkRecipe } from "../site/smooth/rules.js";

test("a soft step works with its edges either way round", () => {
  assert.equal(smooth(0, 1, -1), 0);
  assert.equal(smooth(0, 1, 2), 1);
  assert.equal(smooth(1, 0, 2), 0);
  assert.equal(smooth(1, 0, -1), 1);
});

test("the block-out's parts are named once each", () => {
  const ids = BLOCK.parts.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(!checkRecipe(BLOCK).some((f) => /there twice|unknown/.test(f)));
});

test("the quick fields agree with the true ones near the surface", () => {
  const skin = bases().get("skin"), grid = cached(skin.fast);
  let near = 0, worst = 0, worstGrid = 0;
  for (let i = 0; i < 60000 && near < 400; i++) {
    const x = ((i * 0.618034) % 1) - 0.5, y = (i * 0.754877) % 1.8, z = ((i * 0.569841) % 1) * 0.8 - 0.4;
    const d = skin.slow(x, y, z);
    if (Math.abs(d) > 0.02) continue;
    near++;
    worst = Math.max(worst, Math.abs(skin.fast(x, y, z) - d));
    worstGrid = Math.max(worstGrid, Math.abs(grid(x, y, z) - d));
  }
  assert.ok(near > 100, `${near} places`);
  assert.ok(worst < 0.002, `parts left out: ${worst}`);
  assert.ok(worstGrid < 0.004, `grid: ${worstGrid}`);
});

test("a bake gives a light model and three full pictures", () => {
  const m = bakeGuard({ size: 512, coarse: 1.7, triangles: 16000 });
  assert.ok(m.triangles > 10000 && m.triangles < 20000, `${m.triangles} triangles`);
  for (const v of m.mesh.uv) assert.ok(v >= 0 && v <= 1);
  for (const v of m.mesh.positions) assert.ok(Number.isFinite(v));
  for (const name of ["colour", "normal", "orm"]) assert.equal(m[name].length, 512 * 512 * 3);
  assert.ok(m.missed < m.texels * 0.02, `${m.missed} of ${m.texels} texels missed the surface`);
  // Metal and not metal, rough and glossy, and a normal picture that is not flat.
  let metal = 0, cloth = 0, glossy = 0, rough = 0, bent = 0;
  for (let i = 0; i < 512 * 512; i++) {
    if (m.orm[i * 3 + 2] > 200) metal++;
    if (m.orm[i * 3 + 2] < 20) cloth++;
    if (m.orm[i * 3 + 1] < 100) glossy++;
    if (m.orm[i * 3 + 1] > 180) rough++;
    if (Math.abs(m.normal[i * 3] - 128) > 20 || Math.abs(m.normal[i * 3 + 1] - 128) > 20) bent++;
  }
  for (const [name, n] of Object.entries({ metal, cloth, glossy, rough, bent })) assert.ok(n > 500, `${name}: ${n}`);
});
