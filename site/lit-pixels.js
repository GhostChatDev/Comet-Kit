/**
 * The pixels of a lit stack: reads the strips and makes the finished picture of one
 * direction. site/lit.js keeps these pictures and puts them on the page.
 */

export const LOOK = {
  base: 0.8, side: 0.24, top: 0.22, height: 0.06, // brightness = base + what each adds
  light: [-0.94, -0.34], // where the light comes from on the screen, y down
  layers: 2, // how often each slice is drawn: more is smoother
  glow: 2, patch: 0.5, // how soon windows shine at dusk, and how strong their light on the ground is
  outline: 0.5, outlineShade: 0.34, // width in sprite pixels, and how dark its own colour gets
  shadow: 0.3, shadowColour: [18, 16, 38], shadowMove: [0.16, 0.05], // moved by this much of the height
};

const sources = new WeakMap();
let nextId = 0;

/** How much a window glows: 0 by day, 1 at night. */
export function nightOf(tint) {
  return Math.min(1, (1 - Math.min(...tint)) * LOOK.glow);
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

export function sourceOf(img, light, meta) {
  let source = sources.get(img);
  if (!source) {
    const [w, h, n] = [meta.slice_w, meta.slice_h, meta.count];
    source = { id: nextId += 1, rgba: pixelsOf(img), sides: pixelsOf(light), w, h, n, wide: n * w };
    // Is there a voxel? Sorted by column, so that looking down a column stays quick.
    const { rgba, wide } = source;
    source.solid = new Uint8Array(rgba.length / 4);
    for (let at = 0; at < source.solid.length; at += 1) {
      const row = Math.floor(at / wide);
      const x = at - row * wide;
      source.solid[(row * w + (x % w)) * n + Math.floor(x / w)] = rgba[at * 4 + 3] > 127 ? 1 : 0;
    }
    sources.set(img, source);
  }
  return source;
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
 * top one first, and stops at the first voxel it meets. It pauses (yields) after every few
 * rows, so that a big picture can be made over several screens.
 */
export function* turned(source, meta, frame, turn, scale, tint, outline) {
  const { rgba, solid, w, h, n, wide } = source;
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
    if (py % 12 === 11) yield;
    const gy = (py + 0.5 - top) / (scale * squash);
    for (let px = 0; px < wdt; px += 1) {
      const gx = (px + 0.5 - reach) / scale;
      const u0 = gx * cos + gy * sin + w / 2;
      const v0 = gy * cos - gx * sin + h / 2;
      // Only these layers can reach the pixel (one more at each end for the rounded lifts).
      let low = -1e9;
      let high = 1e9;
      if (Math.abs(sin) > 1e-6) {
        low = Math.min(-u0 / sin, (w - u0) / sin);
        high = Math.max(-u0 / sin, (w - u0) / sin);
      }
      if (Math.abs(cos) > 1e-6) {
        low = Math.max(low, Math.min(-v0 / cos, (h - v0) / cos));
        high = Math.min(high, Math.max(-v0 / cos, (h - v0) / cos));
      }
      const last = Math.max(0, Math.floor(low / perLayer) - 2);
      const highest = Math.min(rise.length - 1, Math.ceil(high / perLayer) + 2);
      for (let k = highest; k >= last; k -= 1) {
        const u = u0 + stepU[k];
        const v = v0 + stepV[k];
        if (u < 0 || v < 0 || u >= w || v >= h) continue;
        const row = frame * h + (v | 0);
        const slice = (k / LOOK.layers) | 0;
        if (solid[(row * w + (u | 0)) * n + slice]) {
          hits[py * wdt + px] = row * wide + slice * w + (u | 0);
          break;
        }
      }
    }
  }
  yield;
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
  return cropped(wdt, hgt, out, reach, top);
}

/** The picture without its empty border, which would only fill the memory. */
function cropped(wide, tall, data, left, top) {
  let [x0, y0, x1, y1] = [wide, tall, 0, 0];
  for (let y = 0; y < tall; y += 1) {
    let first = 0;
    while (first < wide && !data[(y * wide + first) * 4 + 3]) first += 1;
    if (first === wide) continue;
    let last = wide;
    while (!data[(y * wide + last) * 4 - 1]) last -= 1;
    if (first < x0) x0 = first;
    if (last > x1) x1 = last;
    if (y < y0) y0 = y;
    y1 = y + 1;
  }
  const [w, h] = [Math.max(1, x1 - x0), Math.max(1, y1 - y0)];
  const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
  canvas.getContext("2d").putImageData(new ImageData(data, wide, tall), -x0, -y0);
  return { canvas, left: left - x0, top: top - y0 };
}

export function footprint(source, frame) {
  const { sides, w, h, wide } = source;
  const out = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i += 1) {
    const from = ((frame * h + Math.floor(i / w)) * (wide + w) + wide + (i % w)) * 4;
    if (sides[from]) out.set([...LOOK.shadowColour, 255], i * 4);
  }
  return { canvas: pictureOf(w, h, out) };
}
