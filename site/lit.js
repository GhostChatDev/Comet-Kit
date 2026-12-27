/**
 * Draws a strip that has a light strip beside it (see light.py): light from the upper left
 * of the screen, a dark outline, a ground shadow and a tint for the time of day.
 * lit_stack.gdshader does the same sums in Godot; change both or neither.
 */
import { plan } from "./stack.js";

export const LOOK = {
  base: 0.8, side: 0.24, top: 0.22, height: 0.06, // brightness = base + what each adds
  light: [-0.94, -0.34], // where the light comes from on the screen, y down
  layers: 2, // how often each slice is drawn: more is smoother
  glow: 2, patch: 0.5, // how soon windows shine at dusk, and how strong their light on the ground is
  outline: 0.5, outlineShade: 0.34, // width in sprite pixels, and how dark its own colour gets
  shadow: 0.3, shadowColour: [18, 16, 38], shadowMove: [0.16, 0.05], // moved by this much of the height
};
const STEPS = 256; // a full turn in steps of about 1.4 degrees
const MOST_KEPT = 48e6; // bytes of finished pictures kept in memory, never on disk
const sources = new WeakMap();
const pictures = new Map(); // oldest first
let bytes = 0;
let nextId = 0;

const HOURS = [ // hour, then the tint
  [0, [0.4, 0.46, 0.78]], [5, [0.46, 0.5, 0.8]], [7, [1, 0.86, 0.76]], [9, [1, 1, 1]],
  [17, [1, 1, 1]], [19, [1, 0.78, 0.62]], [21, [0.46, 0.5, 0.8]], [24, [0.4, 0.46, 0.78]],
];

/** How much a window glows: 0 by day, 1 at night. */
function nightOf(tint) {
  return Math.min(1, (1 - Math.min(...tint)) * LOOK.glow);
}

/** The tint for an hour from 0 to 24: white by day, warm at the edges, blue at night. */
export function dayTint(hour) {
  const h = ((hour % 24) + 24) % 24;
  const next = HOURS.findIndex((row) => row[0] > h);
  const [h0, a] = HOURS[next - 1];
  const [h1, b] = HOURS[next];
  return a.map((v, i) => v + ((b[i] - v) * (h - h0)) / (h1 - h0));
}

function pixelsOf(img) {
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth || img.width;
  canvas.height = img.naturalHeight || img.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
}

function pictureOf(width, height, data) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d").putImageData(new ImageData(data, width, height), 0, 0);
  return canvas;
}

function sourceOf(img, light, meta) {
  let source = sources.get(img);
  if (!source) {
    const [w, h, n] = [meta.slice_w, meta.slice_h, meta.count];
    source = { id: nextId += 1, rgba: pixelsOf(img), sides: pixelsOf(light), w, h, n, wide: n * w };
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

/** Brightness of one voxel of the strip once the object is turned by (cos, sin). */
function brightness(source, frame, x, y, cos, sin) {
  const { sides, w, h, n, wide } = source;
  const at = ((frame * h + y) * (wide + w) + x) * 4;
  const nx = (sides[at] - 128) / 127;
  const ny = (sides[at + 1] - 128) / 127;
  let sx = nx * cos - ny * sin;
  let sy = nx * sin + ny * cos;
  const length = Math.hypot(nx, ny);
  if (length > 0.25 && length < 0.75) { // open on two sides: take the one that faces us
    const flip = sy < 0 ? -2 : 2;
    sx *= flip;
    sy *= flip;
  }
  return LOOK.base + LOOK.side * (sx * LOOK.light[0] + sy * LOOK.light[1])
    + LOOK.top * (sides[at + 2] ? (sides[at + 2] - 128) / 127 : 0) + LOOK.height * (Math.floor(x / w) / Math.max(1, n - 1));
}

/**
 * The finished picture of a turned stack. For each pixel it looks down through the slices,
 * top one first, and stops at the first voxel it meets.
 */
function turned(source, meta, frame, turn, scale, tint, outline) {
  const { rgba, w, h, n, wide } = source;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const squash = Number(meta.squash ?? 0.75);
  const lifts = Array.from({ length: n * LOOK.layers }, (_, k) => (
    Math.floor((k / LOOK.layers) * Number(meta.spacing ?? 1) * scale + 0.5)));
  const o = outline ? Math.max(1, Math.floor(LOOK.outline * scale + 0.5)) : 0;
  const reach = Math.ceil((Math.hypot(w, h) / 2) * scale) + o + 1;
  const deep = Math.ceil((Math.hypot(w, h) / 2) * scale * squash) + o + 1;
  const top = deep + lifts[lifts.length - 1];
  const [wdt, hgt] = [reach * 2, top + deep];
  // Where layer k looks in its slice, seen from a pixel: the start plus k's own step.
  const rise = lifts.map((lift) => lift / (scale * squash));
  const stepU = Float64Array.from(rise, (r) => r * sin);
  const stepV = Float64Array.from(rise, (r) => r * cos);
  const perLayer = rise.length > 1 ? rise[rise.length - 1] / (rise.length - 1) : 1;
  const hits = new Int32Array(wdt * hgt).fill(-1);
  for (let py = 0; py < hgt; py += 1) {
    const gy = (py + 0.5 - top) / (scale * squash);
    for (let px = 0; px < wdt; px += 1) {
      const gx = (px + 0.5 - reach) / scale;
      const u0 = gx * cos + gy * sin + w / 2;
      const v0 = gy * cos - gx * sin + h / 2;
      // Only these layers can reach the pixel (one more at each end for the rounded lifts).
      let [low, high] = [-1e9, 1e9];
      if (Math.abs(sin) > 1e-6) {
        low = Math.min(-u0 / sin, (w - u0) / sin);
        high = Math.max(-u0 / sin, (w - u0) / sin);
      }
      if (Math.abs(cos) > 1e-6) {
        low = Math.max(low, Math.min(-v0 / cos, (h - v0) / cos));
        high = Math.min(high, Math.max(-v0 / cos, (h - v0) / cos));
      }
      const last = Math.max(0, Math.floor(low / perLayer) - 2);
      for (let k = Math.min(rise.length - 1, Math.ceil(high / perLayer) + 2); k >= last; k -= 1) {
        const u = u0 + stepU[k];
        const v = v0 + stepV[k];
        if (u < 0 || v < 0 || u >= w || v >= h) continue;
        const at = (frame * h + (v | 0)) * wide + ((k / LOOK.layers) | 0) * w + (u | 0);
        if (rgba[at * 4 + 3] > 127) {
          hits[py * wdt + px] = at;
          break;
        }
      }
    }
  }
  const out = new Uint8ClampedArray(wdt * hgt * 4);
  const night = nightOf(tint);
  const put = (i, at, bright, glow) => {
    for (let c = 0; c < 3; c += 1) out[i * 4 + c] = rgba[at * 4 + c] * Math.max(bright * tint[c], glow);
    out[i * 4 + 3] = 255;
  };
  const light = new Float32Array(wide * h); // of this frame, 0 is not worked out yet
  const first = frame * h * wide;
  for (let i = 0; i < hits.length; i += 1) {
    const at = hits[i];
    if (at >= 0) {
      const one = at - first;
      if (!light[one]) light[one] = brightness(source, frame, one % wide, Math.floor(one / wide), cos, sin);
      const glows = source.sides[(at + Math.floor(at / wide) * w) * 4 + 2] === 0;
      put(i, at, light[one], glows ? night : 0);
    } else if (o) { // beside the body: the outline, in the dark colour of what it touches
      for (const from of [i - o * wdt, i + o * wdt, i - o, i + o]) {
        if (hits[from] >= 0) {
          put(i, hits[from], LOOK.outlineShade, 0);
          break;
        }
      }
    }
  }
  return { canvas: pictureOf(wdt, hgt, out), left: reach, top };
}

function footprint(source, frame) {
  const { sides, w, h, wide } = source;
  const out = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i += 1) {
    const from = ((frame * h + Math.floor(i / w)) * (wide + w) + wide + (i % w)) * 4;
    if (sides[from]) out.set([...LOOK.shadowColour, 255], i * 4);
  }
  return { canvas: pictureOf(w, h, out) };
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
  const picture = kept(`${source.id} shadow ${frame}`, () => footprint(source, frame));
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
 * Draw one lit stack. Takes the same place, turn and scale as draw() in stack.js.
 *
 * @param {{frame?:number, tint?:number[], outline?:boolean, shadow?:boolean}} [options]
 */
export function drawLit(ctx, img, light, meta, x, y, turn, scale, options = {}) {
  const frame = options.frame ?? 0;
  const tint = options.tint || [1, 1, 1];
  if (options.shadow !== false) drawShadow(ctx, img, light, meta, x, y, turn, scale, options);
  const source = sourceOf(img, light, meta);
  const step = ((Math.round((turn / (Math.PI * 2)) * STEPS) % STEPS) + STEPS) % STEPS;
  const outline = options.outline !== false;
  const key = [source.id, frame, step, scale, outline, ...tint.map((v) => v.toFixed(2))].join();
  const picture = kept(key, () => turned(source, meta, frame, (step / STEPS) * Math.PI * 2, scale, tint, outline));
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(picture.canvas, Math.round(x) - picture.left, Math.round(y) - picture.top);
  ctx.restore();
}
