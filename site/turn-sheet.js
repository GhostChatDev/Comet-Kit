// A 3D recipe -> a classic sprite sheet: the thing seen facing 4 or 8 ways, drawn and lit as
// the viewer draws it. Same JSON as a pixel sheet (pixel/sheet.mjs), so one loader reads both.
import { findProblems } from "./recipe-rules.js";
import { exportRecipe } from "./recipe-export.js";
import { blankPicture, cellSize, dayTint, drawStill, stillSource } from "./lit-still.js";

export const FACINGS = {
  4: ["down", "left", "up", "right"],
  8: ["down", "down_left", "left", "up_left", "up", "up_right", "right", "down_right"],
};
export const MAX_SHEET = 4096; // px: some phones hold no larger picture

/** What moves or changes: each turning part's clip, else each state, else one still picture. */
function animations(meta) {
  if (meta.clips) { // parts that turn together share their frames: one animation, named by the first
    const seen = new Map();
    for (const [clip, frames] of Object.entries(meta.clips)) if (!seen.has(frames.join())) seen.set(frames.join(), { clip, frames });
    return [...seen.values()];
  }
  if (meta.states) return Object.entries(meta.states).map(([clip, frame]) => ({ clip, frames: [frame] }));
  return [{ clip: null, frames: [0] }];
}

/** { problems } or { rgba, width, height, meta, warnings: [] }. */
export function makeTurnSheet(recipe, { directions = 4, scale = 1, hour = 12, shadow = false, outline = true } = {}) {
  const problems = findProblems(recipe);
  if (problems.length) return { problems };
  if (!FACINGS[directions]) return { problems: ['"directions" is 4 or 8'] };
  if (!Number.isInteger(scale) || scale < 1 || scale > 8) return { problems: ['"scale" is a whole number from 1 to 8'] };
  if (!(typeof hour === "number" && hour >= 0 && hour <= 24)) return { problems: ['"hour" is a number from 0 to 24'] };
  const made = exportRecipe(recipe);
  const moving = animations(made.meta);
  const cell = cellSize(made.meta, scale);
  const width = cell.width * Math.max(...moving.map((m) => m.frames.length));
  const height = cell.height * directions * moving.length;
  if (width > MAX_SHEET || height > MAX_SHEET) {
    return { problems: [`the sheet would be ${width} x ${height} px, over ${MAX_SHEET}: use a smaller "scale" or fewer directions`] };
  }
  const out = blankPicture(width, height);
  const thing = stillSource(made);
  const tint = dayTint(hour);
  const meta = { kind: "pixel", name: recipe.name, cell: [cell.width, cell.height], pivot: [cell.footX, cell.footY], tile: false, rows: [] };
  let row = 0;
  for (const { clip, frames } of moving) {
    FACINGS[directions].forEach((view, d) => {
      frames.forEach((frame, column) => {
        drawStill(out, thing, (d * 2 * Math.PI) / directions, scale,
          column * cell.width + cell.footX, row * cell.height + cell.footY, { frame, tint, shadow, outline });
      });
      meta.rows.push({ view, clip, y: row * cell.height, frames: frames.length, fps: frames.length > 1 ? made.meta.fps : 1 });
      row += 1;
    });
  }
  return { problems: [], rgba: new Uint8Array(out.data.buffer), width, height, meta, warnings: [] };
}
