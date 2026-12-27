// Still pictures of a lit thing without a canvas: ground shadow, light on the ground at night
// and the body, drawn by the same code as the viewer (lit-pixels.js). Used by the tools for
// an AI to show what was made, and to write sprite sheets. Takes what exportRecipe() gives.
import { LOOK, dayTint, footprint, nightOf, sourceFrom, turned } from "./lit-pixels.js";

export { dayTint };

/** A thing ready to draw: made = exportRecipe(recipe). */
export function stillSource(made) {
  return { source: sourceFrom(made.strip.rgba, made.light.rgba, made.meta), meta: made.meta };
}

/** The size of one cell that holds the thing at every angle, and where its foot is. */
export function cellSize(meta, scale) {
  const across = Math.hypot(meta.slice_w, meta.slice_h);
  const tall = Math.ceil(meta.count * meta.spacing * scale);
  const half = Math.ceil((across / 2) * scale) + Math.ceil(LOOK.shadowMove[0] * meta.count * scale) + scale + 2;
  const deep = Math.ceil((across / 2) * scale * meta.squash) + scale + 2;
  return { width: half * 2, height: tall + deep * 2, footX: half, footY: tall + deep };
}

function blend(out, at, colour, alpha) {
  for (let c = 0; c < 3; c += 1) out.data[at + c] = out.data[at + c] * (1 - alpha) + colour[c] * alpha;
  out.data[at + 3] = Math.max(out.data[at + 3], Math.round(alpha * 255) + (out.data[at + 3] * (1 - alpha)));
}

function drawGround(out, thing, turn, scale, x, y, frame, tint) {
  const { source, meta } = thing;
  const shade = footprint(source, frame);
  const [cos, sin, q] = [Math.cos(turn), Math.sin(turn), meta.squash];
  const [mx, my] = LOOK.shadowMove.map((v) => v * meta.count * scale);
  const night = nightOf(tint);
  const spots = night > 0 ? meta.glow?.[frame] ?? [] : [];
  for (let py = 0; py < out.height; py += 1) {
    for (let px = 0; px < out.width; px += 1) {
      const at = (py * out.width + px) * 4;
      // Back from the screen to the footprint: undo the move, the pitch and the turn.
      const gx = (px + 0.5 - x - mx) / scale, gy = (py + 0.5 - y - my) / (scale * q);
      const u = Math.floor(gx * cos + gy * sin + meta.slice_w / 2);
      const v = Math.floor(gy * cos - gx * sin + meta.slice_h / 2);
      if (u >= 0 && v >= 0 && u < shade.width && v < shade.height && shade.data[(v * shade.width + u) * 4 + 3]) {
        blend(out, at, LOOK.shadowColour, LOOK.shadow);
      }
      for (const spot of spots) {
        const cx = x + (spot.x * cos - spot.y * sin) * scale, cy = y + (spot.x * sin + spot.y * cos) * q * scale;
        const d = Math.hypot(px + 0.5 - cx, (py + 0.5 - cy) / q) / (spot.r * scale);
        if (d < 1) blend(out, at, spot.colour, (1 - d) ** 2 * LOOK.patch * night);
      }
    }
  }
}

/** Draw one thing with its foot at (x, y) into out = { data, width, height }. */
export function drawStill(out, thing, turn, scale, x, y, { frame = 0, tint = [1, 1, 1], shadow = true, outline = true } = {}) {
  if (shadow) drawGround(out, thing, turn, scale, x, y, frame, tint);
  const work = turned(thing.source, thing.meta, frame, turn, scale, tint, outline);
  let part = work.next();
  while (!part.done) part = work.next();
  const { data, width, height, left, top } = part.value;
  for (let py = 0; py < height; py += 1) {
    const oy = y - top + py;
    if (oy < 0 || oy >= out.height) continue;
    for (let px = 0; px < width; px += 1) {
      const ox = x - left + px, from = (py * width + px) * 4;
      if (data[from + 3] && ox >= 0 && ox < out.width) out.data.set(data.subarray(from, from + 4), (oy * out.width + ox) * 4);
    }
  }
}

/** A blank picture, filled with `colour` ([r, g, b]) or see-through without one. */
export function blankPicture(width, height, colour) {
  const data = new Uint8ClampedArray(width * height * 4);
  if (colour) for (let i = 0; i < data.length; i += 4) data.set([...colour, 255], i);
  return { data, width, height };
}

/**
 * One row per frame asked for, one column per direction. Returns { data, width, height,
 * cell, angles }. Direction 0 looks at the front; the thing turns by an equal step each column.
 */
export function directionSheet(made, { directions = 8, scale = 3, frames = [0], hour = 12, background = null, shadow = true, start = 0 } = {}) {
  const thing = stillSource(made);
  const tint = dayTint(hour);
  const cell = cellSize(thing.meta, scale);
  const ground = background && background.map((v, i) => Math.round(v * tint[i]));
  const out = blankPicture(cell.width * directions, cell.height * frames.length, ground);
  const angles = Array.from({ length: directions }, (_, i) => start + (i * 2 * Math.PI) / directions);
  frames.forEach((frame, row) => angles.forEach((angle, column) => {
    drawStill(out, thing, angle, scale, column * cell.width + cell.footX, row * cell.height + cell.footY, { frame, tint, shadow });
  }));
  return { ...out, cell, angles };
}
