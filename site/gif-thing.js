// One turning 3D thing as a GIF, on the person's own device: 480 x 480, one full turn,
// small enough to share. No canvas and no network: the same still drawing the pages use.
import { exportRecipe } from "./recipe-export.js";
import { blankPicture, cellSize, dayTint, drawStill, stillSource } from "./lit-still.js";
import { gifBytes } from "./gif.js";

export const GIF_SIZE = 480;
export const GIF_FRAMES = 24;
export const GIF_LIMIT = 3e6; // bytes
export const GRASS = [134, 171, 92];

/** The largest whole scale at which the whole turning thing fits inside `size`. */
export function fitScale(meta, size) {
  let scale = 1;
  for (let s = 1; s <= 8; s += 1) {
    const cell = cellSize(meta, s);
    if (cell.width <= size && cell.height <= size) scale = s;
  }
  return scale;
}

/** { bytes, frames, width, height } or throws a sentence a person can act on. */
export function turnGif(recipe, { size = GIF_SIZE, frames = GIF_FRAMES, hour = 12 } = {}) {
  const made = exportRecipe(recipe);
  const thing = stillSource(made);
  const scale = fitScale(made.meta, size);
  const cell = cellSize(made.meta, scale);
  const tint = dayTint(hour);
  const x = Math.round((size - cell.width) / 2) + cell.footX;
  const y = Math.round((size - cell.height) / 2) + cell.footY;
  const pictures = [];
  for (let i = 0; i < frames; i += 1) {
    const picture = blankPicture(size, size, GRASS.map((v, c) => Math.round(v * tint[c])));
    drawStill(picture, thing, (i * 2 * Math.PI) / frames, scale, x, y, { tint, shadow: true });
    pictures.push({ rgba: new Uint8Array(picture.data.buffer), width: size, height: size });
  }
  const bytes = gifBytes(pictures, { delayMs: 1000 / 12, background: GRASS.map((v, c) => Math.round(v * tint[c])) });
  if (bytes.length > GIF_LIMIT) throw new Error(`the GIF is ${(bytes.length / 1e6).toFixed(1)} MB, over 3 MB: use a smaller thing`);
  return { bytes, frames, width: size, height: size };
}
