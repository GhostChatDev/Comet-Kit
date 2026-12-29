// Checks for the separate Detailed 3D Bust maker & exported PBR GLBs.
// Run: node --test tests/detailed3d.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SILHOUETTES, foldHeight } from "../detailed3d/recipes.mjs";
import { buildBust } from "../detailed3d/bust.mjs";
import { inspectGlb } from "../detailed3d/glb.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ASSET_DIR = path.join(ROOT, "site", "assets", "detailed3d");

test("fold height formula peaks at distance 0 and fades to 0 far away", () => {
  assert.equal(foldHeight(0, 0.4, 0.08, 1), 0.08);
  assert.ok(foldHeight(2, 0.4, 0.08, 1) < 1e-6);
  assert.equal(foldHeight(0, 0.4, 0.08, 0), 0);
});

test("deterministic bust build: same preset produces identical geometry", () => {
  const a = buildBust("beacon", { detail: "low" });
  const b = buildBust("beacon", { detail: "low" });
  assert.equal(a.triCount, b.triCount);
  assert.deepEqual(a.parts[0].mesh.pos, b.parts[0].mesh.pos);
});

test("all three silhouette GLBs exist, stay within budget, and carry UVs, normals, tangents and textures", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ASSET_DIR, "manifest.json"), "utf8"));
  assert.equal(manifest.items.length, Object.keys(SILHOUETTES).length);

  for (const item of manifest.items) {
    const file = path.join(ASSET_DIR, item.file);
    assert.ok(fs.existsSync(file), `missing ${item.file}`);
    const bytes = fs.readFileSync(file);
    const info = inspectGlb(bytes);
    assert.equal(info.bytes, item.bytes, `${item.id}: byte size matches manifest`);
    assert.equal(info.tris, item.triangles, `${item.id}: triangle count matches manifest`);
    assert.ok(info.tris > 4000 && info.tris <= 20000, `${item.id}: tris ${info.tris} within budget`);
    assert.ok(info.bytes <= 3 * 1024 * 1024, `${item.id}: size ${info.bytes} under 3 MB`);
    assert.equal(info.hasUv, true, `${item.id}: has UVs`);
    assert.equal(info.hasNormal, true, `${item.id}: has normals`);
    assert.equal(info.hasTangent, true, `${item.id}: has tangents`);
    assert.ok(info.imageCount >= 18, `${item.id}: has embedded PBR PNG maps (${info.imageCount})`);
    assert.ok(info.nodes.includes("head") && info.nodes.includes("collar") && info.nodes.includes("bronze_clasp"));
  }
});

test("existing site/index.html links remain intact (separate build)", () => {
  const html = fs.readFileSync(path.join(ROOT, "site", "index.html"), "utf8");
  for (const href of ["./make.html", "./character.html", "./studio.html", "./3d.html", "./parts.html"]) {
    assert.ok(html.includes(`href="${href}"`), `missing existing link ${href}`);
  }
});
