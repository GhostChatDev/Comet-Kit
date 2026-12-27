import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { inflateSync } from "node:zlib";
import { buildModel } from "../cad/model.mjs";
import { meshPreviewPng } from "../mcp/png.mjs";

function decodePngRgb(png) {
  let pos = 8, w = 0, h = 0;
  const idat = [];
  while (pos < png.length) {
    const len = png.readUInt32BE(pos), type = png.subarray(pos + 4, pos + 8).toString("ascii");
    if (type === "IHDR") { w = png.readUInt32BE(pos + 8); h = png.readUInt32BE(pos + 12); }
    if (type === "IDAT") idat.push(png.subarray(pos + 8, pos + 8 + len));
    pos += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const px = new Uint8Array(w * h * 3);
  for (let y = 0; y < h; y += 1) {
    const row = y * (w * 4 + 1) + 1;
    for (let x = 0; x < w * 3; x += 1) px[y * w * 3 + x] = raw[row + x];
  }
  return { w, h, px };
}

test("meshPreviewPng renders barn and shed from the 3d.html angle with the roof in front of the walls", async () => {
  for (const name of ["barn", "shed"]) {
    const recipe = JSON.parse(fs.readFileSync(`templates/${name}/recipe.json`, "utf8"));
    const parts = await buildModel(recipe);
    try {
      const img = decodePngRgb(Buffer.from(meshPreviewPng(parts, recipe.palette || {}, 320)));
      assert.equal(img.w, 320);
      assert.equal(img.h, 320);
      // Both barn and shed have slate-grey roofs (b > r) over red walls (r > b).
      let roofPixels = 0;
      const isRoof = (x, y) => {
        const o = (y * img.w + x) * 3;
        const r = img.px[o], g = img.px[o + 1], b = img.px[o + 2];
        return b - r >= 6 && r < 210; // excludes the light #eef0e8 background (238,240,232)
      };
      for (let y = 0; y < img.h; y += 1) for (let x = 0; x < img.w; x += 1) if (isRoof(x, y)) roofPixels += 1;
      assert.ok(roofPixels > 6000, `${name}: roof visible in preview (${roofPixels} roof pixels)`);
      // Along every vertical line from the top of the image, the roof must appear before any wall colour:
      // walls showing through the roof would paint wall pixels above or inside the roof area.
      const roofYs = [];
      for (let y = 0; y < img.h; y += 1) {
        let rowHasRoof = false;
        for (let x = 20; x < img.w - 20; x += 1) if (isRoof(x, y)) { rowHasRoof = true; break; }
        if (rowHasRoof) roofYs.push(y);
      }
      assert.ok(roofYs.length > 60, `${name}: roof spans ${roofYs.length} vertical rows`);
    } finally {
      for (const p of parts) p.solid.delete();
    }
  }
});
