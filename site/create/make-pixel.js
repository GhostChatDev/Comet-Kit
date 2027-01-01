// The door to the pixel art (pixel/): the sheet, and what can be counted in it.
import { pngBytes } from "../png.js";
import { kit } from "./kit.js";

export async function make(recipe) {
  const sheet = (await kit("pixel/sheet.mjs")).makeSheet(recipe);
  if (sheet.problems?.length) return { problem: sheet.problems[0] };
  const { rgba, width, height, meta } = sheet, [w, h] = meta.cell, colours = new Set(), name = recipe.name || "pixel";
  let empty = 0, frames = 0, clear = true;
  meta.rows.forEach((row, y) => {
    for (let f = 0; f < row.frames; f += 1, frames += 1) {
      let drawn = 0;
      for (let i = 0; i < w * h; i += 1) { const at = ((y * h + Math.floor(i / w)) * width + f * w + (i % w)) * 4; if (rgba[at + 3]) { drawn += 1; colours.add((rgba[at] << 16) | (rgba[at + 1] << 8) | rgba[at + 2]); } }
      if (!drawn) empty += 1;
      const corner = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]].filter(([x, k]) => rgba[((y * h + k) * width + f * w + x) * 4 + 3]).length;
      if (corner > 1 || drawn === w * h) clear = false;
    }
  });
  const facts = { width: w, height: h, colours: colours.size, frames: Math.max(...meta.rows.map((r) => r.frames)), rows: meta.rows.length, clips: [...new Set(meta.rows.map((r) => r.clip).filter(Boolean))], "empty frames": empty, "empty background": clear, tile: meta.tile, "background is right": meta.tile || clear };
  return { facts, size: `${w} x ${h} pixels, ${colours.size} colours, ${frames} ${frames === 1 ? "frame" : "frames"}`, show: { kind: "pixel", rgba, width, height, meta }, find: (fact) => (Object.hasOwn(facts, fact) ? facts[fact] : undefined),
    files: { PNG: [`${name}.png`, await pngBytes({ rgba, width, height })], JSON: [`${name}.json`, `${JSON.stringify(meta, null, 1)}\n`] } };
}
export const factWords = "width, height (pixels of one picture), colours (how many are seen, with those that shade and outline add), frames, rows, clips (a name in it), empty background (true or false), tile (true or false)";
