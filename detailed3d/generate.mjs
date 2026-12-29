// CLI generator: builds all 3 lantern-keeper bust silhouettes as self-contained PBR GLBs
// plus a manifest JSON used by site/detailed-3d.html.
// Run: node detailed3d/generate.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { RECIPE_VERSION, SILHOUETTES } from "./recipes.mjs";
import { buildBust } from "./bust.mjs";
import { makeMaterialMaps } from "./textures.mjs";
import { exportPbrGlb, inspectGlb } from "./glb.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(HERE, "..", "site", "assets", "detailed3d");
const MAT_KINDS = ["skin", "hair", "eye", "cloth", "leather", "bronze", "lantern"];

export async function generateAll({ outDir = OUT_DIR, texSize = 256 } = {}) {
  fs.mkdirSync(outDir, { recursive: true });
  const manifest = { version: RECIPE_VERSION, items: [] };

  for (const [id, spec] of Object.entries(SILHOUETTES)) {
    const bust = buildBust(id, { detail: "low" });
    const textures = {};
    for (const kind of MAT_KINDS) {
      textures[kind] = await makeMaterialMaps(kind, spec.palette, { size: texSize, seed: spec.seed });
    }
    const glb = exportPbrGlb({ name: `lantern_keeper_${id}`, parts: bust.parts, textures });
    const info = inspectGlb(glb);
    const filename = `keeper_${id}.glb`;
    fs.writeFileSync(path.join(outDir, filename), glb);
    manifest.items.push({
      id,
      name: spec.name,
      summary: spec.summary,
      file: filename,
      heightCm: Math.round(bust.heightM * 100),
      triangles: info.tris,
      vertices: info.verts,
      bytes: info.bytes,
      images: info.imageCount,
      materials: info.materials.length,
      nodes: info.nodes,
    });
    console.log(`wrote ${filename}: ${info.tris} tris, ${info.verts} verts, ${Math.round(info.bytes / 1024)} KB, ${info.imageCount} maps`);
  }

  fs.writeFileSync(path.join(outDir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  generateAll().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
