// A GIF of one thing, made here with no libraries:
//   node tools/make_gif.mjs <recipe.json> <out.gif> [--scale 6] [--turn 24] [--background #86ab5c]
// A pixel recipe plays its first animation; a 3D recipe turns all the way round.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gifBytes } from "../site/gif.js";
import { makeSheet } from "../pixel/sheet.mjs";
import { exportRecipe } from "../site/recipe-export.js";
import { directionSheet } from "../site/lit-still.js";

const GRASS = [134, 171, 92];

/** The same picture, each pixel a square of `scale` pixels. */
export function enlarge({ rgba, width, height }, scale) {
  const wide = width * scale, tall = height * scale;
  const out = new Uint8Array(wide * tall * 4);
  for (let y = 0; y < tall; y += 1) {
    for (let x = 0; x < wide; x += 1) {
      const from = (Math.floor(y / scale) * width + Math.floor(x / scale)) * 4;
      out.set(rgba.subarray(from, from + 4), (y * wide + x) * 4);
    }
  }
  return { rgba: out, width: wide, height: tall };
}

/** The frames of a picture from a sheet: row `row` of the sheet, one frame per column. */
function framesOfRow(sheet, row, count) {
  const [w, h] = sheet.meta.cell;
  const frames = [];
  for (let f = 0; f < count; f += 1) {
    const rgba = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y += 1) {
      const from = ((row + y) * sheet.width + f * w) * 4;
      rgba.set(sheet.rgba.subarray(from, from + w * 4), y * w * 4);
    }
    frames.push({ rgba, width: w, height: h });
  }
  return frames;
}

/** { frames, delayMs, background } for a pixel recipe or a 3D recipe. */
export function gifFrames(recipe, { scale = 1, turn = 24, background = null } = {}) {
  if (recipe.kind === "pixel") {
    const sheet = makeSheet(recipe);
    if (sheet.problems.length) throw new Error(sheet.problems[0]);
    const row = sheet.meta.rows.find((r) => r.frames > 1) ?? sheet.meta.rows[0];
    const frames = framesOfRow(sheet, row.y, row.frames).map((f) => enlarge(f, scale));
    return { frames, delayMs: 1000 / row.fps };
  }
  const made = exportRecipe(recipe);
  const sheet = directionSheet(made, { directions: turn, scale, background });
  const cell = sheet.cell;
  const frames = [];
  for (let i = 0; i < turn; i += 1) {
    const rgba = new Uint8Array(cell.width * cell.height * 4);
    for (let y = 0; y < cell.height; y += 1) {
      const from = (y * sheet.width + i * cell.width) * 4;
      rgba.set(sheet.data.subarray(from, from + cell.width * 4), y * cell.width * 4);
    }
    frames.push({ rgba, width: cell.width, height: cell.height });
  }
  return { frames, delayMs: 110, background };
}

const hex = (text) => (text ? [1, 3, 5].map((i) => parseInt(text.slice(i, i + 2), 16)) : null);

function main(argv) {
  const [input, output, ...rest] = argv;
  if (!input || !output) {
    console.error("Use: node tools/make_gif.mjs <recipe.json> <out.gif> [--scale 6] [--turn 24] [--background #86ab5c]");
    return 2;
  }
  const option = (name, fallback) => {
    const at = rest.indexOf(`--${name}`);
    return at >= 0 && rest[at + 1] ? rest[at + 1] : fallback;
  };
  const recipe = JSON.parse(fs.readFileSync(input, "utf8"));
  const { frames, delayMs, background } = gifFrames(recipe, {
    scale: Number(option("scale", recipe.kind === "pixel" ? 6 : 2)),
    turn: Number(option("turn", 24)),
    background: hex(option("background", recipe.kind === "pixel" ? null : "#86ab5c")),
  });
  const gif = gifBytes(frames, { delayMs, background });
  fs.mkdirSync(path.dirname(path.resolve(output)), { recursive: true });
  fs.writeFileSync(output, gif);
  console.log(`${output}: ${frames.length} frame(s) of ${frames[0].width} x ${frames[0].height}, ${gif.length} bytes`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
