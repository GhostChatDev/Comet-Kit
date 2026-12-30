// The 2D side of the tools: check, look at and write pixel pictures and direction sheets.
import { makeSheet } from "../pixel/sheet.mjs";
import { makeTurnSheet } from "../site/turn-sheet.js";
import { encodePng } from "./png.mjs";
import { writeFrames } from "./godot_frames.mjs";
import { findPixelProblems } from "../pixel/rules.mjs";
import { findPart } from "../site/recipe-change.js";

export const isPixel = (recipe) => Boolean(recipe) && typeof recipe === "object" && recipe.kind === "pixel";

export const pixelSpecs = (recipeProp) => [
  { name: "make_pixel", description: "Draw 2D pixel art (item, icon, ground tile or character with walk frames) and save the sheet PNG and its JSON. Read get_guide with kind pixel first. Example: {\"recipe\":{\"kind\":\"pixel\",\"name\":\"gem\",\"size\":[8,8],\"parts\":[{\"name\":\"a\",\"shape\":\"ellipse\",\"at\":[1,1],\"size\":[6,6],\"colour\":\"#3f6fa8\"}]}}", inputSchema: { type: "object", properties: { recipe: recipeProp("Pixel recipe with kind pixel") }, required: ["recipe"], additionalProperties: false } },
  { name: "make_sheet", description: "Turn a 3D recipe into a classic 2D sprite sheet seen from 4 or 8 directions, PNG and JSON. Example: {\"recipe\":{\"name\":\"gem\",\"size\":[8,8,8],\"palette\":{\"blue\":\"#3f6fa8\"},\"parts\":[{\"name\":\"gem\",\"shape\":\"sphere\",\"at\":[1,1,1],\"size\":[6,6,6],\"colour\":\"blue\"}]},\"directions\":8,\"scale\":2}", inputSchema: { type: "object", properties: { recipe: recipeProp("3D recipe (the same as for make_sprite)"), directions: { type: "integer", enum: [4, 8] }, scale: { type: "integer", minimum: 1, maximum: 8 }, hour: { type: "number", minimum: 0, maximum: 24 }, shadow: { type: "boolean" } }, required: ["recipe"], additionalProperties: false } },
];

/** The sheet enlarged on a plain ground (a tile three times each way), for looking at. */
export function enlarged(sheet, tile = false) {
  const n = tile ? 3 : 1;
  const k = Math.max(1, Math.min(12, Math.floor(640 / (Math.max(sheet.width, sheet.height) * n))));
  const width = sheet.width * n * k, height = sheet.height * n * k;
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const from = ((Math.floor(y / k) % sheet.height) * sheet.width + (Math.floor(x / k) % sheet.width)) * 4;
      data.set(sheet.rgba[from + 3] ? sheet.rgba.subarray(from, from + 4) : [200, 205, 195, 255], (y * width + x) * 4);
    }
  }
  return encodePng(width, height, data);
}

const about = (sheet) => ({ cell: sheet.meta.cell, rows: sheet.meta.rows.map((r) => [r.view, r.clip].filter(Boolean).join(" ") || "picture"), warnings: sheet.warnings });

/** check_recipe and look for a pixel recipe: { text, image? } or { problem }. */
export function lookAtPixel(recipe, withImage) {
  const sheet = makeSheet(recipe);
  if (sheet.problems.length) return { problem: sheet.problems[0] };
  if (!withImage) return { text: JSON.stringify({ ok: true, ...about(sheet) }) };
  return {
    image: enlarged(sheet, sheet.meta.tile),
    text: `${JSON.stringify(about(sheet))} One row per view and clip, one column per frame${sheet.meta.tile ? "; the tile is shown 3 x 3, look for seams" : ""}.`,
  };
}

/** make_pixel and make_sheet. `write(fileName, bytes)` saves; `resOf` is given when it saves into the game. */
export function runMakeSheet(name, args, base, write, resOf) {
  const sheet = name === "make_pixel" ? makeSheet(args.recipe)
    : makeTurnSheet(args.recipe, { directions: args.directions, scale: args.scale, hour: args.hour, shadow: args.shadow });
  if (sheet.problems.length) return { problem: sheet.problems[0] };
  const pngPath = write(`${base}.png`, encodePng(sheet.width, sheet.height, sheet.rgba)).path;
  const jsonPath = write(`${base}.json`, new TextEncoder().encode(`${JSON.stringify(sheet.meta, null, 1)}\n`)).path;
  const frames = resOf ? writeFrames(sheet.meta, base, resOf(`${base}.png`), write) : {};
  return { text: JSON.stringify({ pngPath, jsonPath, ...frames, ...about(sheet) }), image: enlarged(sheet, sheet.meta.tile) };
}

/** change_part for a pixel recipe: the words of one named part, held to the pixel rules. */
export function changePixelPart(recipe, part, changes) {
  const before = findPixelProblems(recipe);
  if (before.length) return { problem: before[0] };
  if (!changes || typeof changes !== "object" || Array.isArray(changes) || !Object.keys(changes).length || "name" in changes) {
    return { problem: 'say what to change, like {"colour": "blue"}; the name of a part stays' };
  }
  const pieces = findPart(recipe, String(part));
  if (!pieces.length) return { problem: `there is no part "${part}": the parts are ${[...new Set(recipe.parts.map((p) => p.name))].join(", ")}` };
  if (pieces.length > 1 && !Object.keys(changes).every((k) => ["colour", "noise", "seed", "in"].includes(k))) {
    return { problem: `"${part}" has ${pieces.length} pieces: change the size or place of one, like "${part}#1"` };
  }
  const changed = structuredClone(recipe);
  for (const i of pieces) {
    const piece = changed.parts[i];
    const { at, size } = piece;
    for (const [key, value] of Object.entries(structuredClone(changes))) {
      if (value === null) delete piece[key];
      else piece[key] = value;
    }
    // A new size alone keeps the part centred on its foot (y goes down, so the foot is at the bottom).
    if ("size" in changes && !("at" in changes) && at && size && Array.isArray(piece.size)) {
      piece.at = [at[0] + Math.floor((size[0] - piece.size[0]) / 2), at[1] + size[1] - piece.size[1]];
    }
  }
  const problems = findPixelProblems(changed);
  return problems.length ? { problem: problems[0] } : { text: JSON.stringify(changed) };
}
