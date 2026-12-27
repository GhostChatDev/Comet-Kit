/**
 * Draws a strip that has a light strip beside it (see light.py): light from the upper left
 * of the screen, a dark outline, a ground shadow and a tint for the time of day.
 * lit_stack.gdshader does the same sums in Godot; change both or neither.
 */
import { LOOK, footprint, nightOf, sourceFrom, turned } from "./lit-pixels.js";
import { plan } from "./stack.js";

export { dayTint } from "./lit-pixels.js";

const STEPS = 256; // a full turn in steps of about 1.4 degrees
const MOST_KEPT = 96e6; // bytes of finished pictures kept in memory, never on disk
const pictures = new Map(); // oldest first
let bytes = 0;
let begun = null; // the picture that is being made: its key and the paused work
let allowance = Infinity; // milliseconds left for new pictures, see newScreen()

const sources = new WeakMap();

function pixelsOf(img) {
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth || img.width;
  canvas.height = img.naturalHeight || img.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
}

/** A picture from lit-pixels.js as a canvas, keeping where its foot is. */
function canvasOf({ data, width, height, left, top }) {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  canvas.getContext("2d").putImageData(new ImageData(data, width, height), 0, 0);
  return { canvas, left, top };
}

function sourceOf(img, light, meta) {
  let source = sources.get(img);
  if (!source) {
    source = sourceFrom(pixelsOf(img), pixelsOf(light), meta);
    sources.set(img, source);
  }
  return source;
}

/** The kept picture for this key, or a new one. The ones not used for longest go first. */
function kept(key, make) {
  let picture = pictures.get(key);
  if (picture) {
    pictures.delete(key);
  } else {
    picture = make();
    bytes += picture.canvas.width * picture.canvas.height * 4;
  }
  pictures.set(key, picture);
  while (bytes > MOST_KEPT && pictures.size > 1) {
    const [old, gone] = pictures.entries().next().value;
    bytes -= gone.canvas.width * gone.canvas.height * 4;
    pictures.delete(old);
  }
  return picture;
}

/** At night, the light of the windows on the ground. */
function drawPatches(ctx, spots, squash, x, y, turn, scale, night) {
  for (const spot of spots) {
    const [cos, sin, r] = [Math.cos(turn), Math.sin(turn), spot.r * scale];
    const light = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    for (let d = 0; d <= 1; d += 0.125) {
      light.addColorStop(d, `rgba(${spot.colour.join()},${(1 - d) ** 2 * LOOK.patch * night})`);
    }
    ctx.setTransform(1, 0, 0, squash, x + (spot.x * cos - spot.y * sin) * scale, y + (spot.x * sin + spot.y * cos) * squash * scale);
    ctx.fillStyle = light;
    ctx.fillRect(-r, -r, 2 * r, 2 * r);
  }
}

/** The shadow and, at night, the light on the ground. Draw these for a whole scene first. */
export function drawShadow(ctx, img, light, meta, x, y, turn, scale, options = {}) {
  const frame = options.frame ?? 0;
  const source = sourceOf(img, light, meta);
  const picture = kept(`${source.id} shadow ${frame}`, () => canvasOf(footprint(source, frame)));
  const [a, b, c, d, e, f] = plan(meta, turn, scale, frame)[0].m;
  const [mx, my] = LOOK.shadowMove.map((v) => v * meta.count * scale);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = LOOK.shadow;
  ctx.setTransform(a, b, c, d, x + e + mx, y + f + my);
  ctx.drawImage(picture.canvas, 0, 0);
  ctx.globalAlpha = 1;
  const night = nightOf(options.tint || [1, 1, 1]);
  const spots = meta.glow?.[frame];
  if (night > 0 && spots) drawPatches(ctx, spots, Number(meta.squash ?? 0.75), x, y, turn, scale, night);
  ctx.restore();
}

/**
 * For a scene that turns: call this before each new screen. Pictures that are not kept yet are
 * made for at most `ms` milliseconds; after that a thing shows the nearest direction it has.
 */
export function newScreen(ms = 5) {
  allowance = ms;
}

function finish(work) {
  let part = work.next();
  while (!part.done) part = work.next();
  return part.value;
}

/** Work on the begun picture until it is done or this screen's time is used up. */
function workOn(job) {
  while (allowance > 0) {
    const start = performance.now();
    const part = job.work.next();
    allowance -= performance.now() - start;
    if (part.done) {
      kept(job.key, () => canvasOf(part.value));
      begun = null;
      return;
    }
  }
}

/**
 * Draw one lit stack. Takes the same place, turn and scale as draw() in stack.js.
 *
 * @param {{frame?:number, tint?:number[], outline?:boolean, shadow?:boolean, steps?:number}} [options]
 *   steps: directions in a full turn. 64 is enough for a scene and is soon all kept.
 */
export function drawLit(ctx, img, light, meta, x, y, turn, scale, options = {}) {
  const frame = options.frame ?? 0;
  const tint = options.tint || [1, 1, 1];
  if (options.shadow !== false) drawShadow(ctx, img, light, meta, x, y, turn, scale, options);
  const source = sourceOf(img, light, meta);
  const steps = options.steps ?? STEPS;
  const outline = options.outline !== false;
  const shade = tint.map((v) => v.toFixed(2)).join();
  const near = Math.round((turn / (Math.PI * 2)) * steps);
  const keyOf = (step) => [source.id, frame, steps, ((step % steps) + steps) % steps, scale, outline, shade].join();
  const work = (step) => turned(source, meta, frame, (step / steps) * Math.PI * 2, scale, tint, outline);
  let step = near;
  if (!pictures.has(keyOf(near)) && allowance < Infinity) {
    for (let d = 1; d <= steps / 2 && step === near; d += 1) {
      if (pictures.has(keyOf(near - d))) step = near - d;
      else if (pictures.has(keyOf(near + d))) step = near + d;
    }
    if (step !== near) { // something to show meanwhile: go on with one picture while there is time
      begun ??= { key: keyOf(near), work: work(near) };
      workOn(begun);
      if (pictures.has(keyOf(near))) step = near;
    }
  }
  const picture = kept(keyOf(step), () => canvasOf(finish(work(step))));
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(picture.canvas, Math.round(x) - picture.left, Math.round(y) - picture.top);
  ctx.restore();
}
