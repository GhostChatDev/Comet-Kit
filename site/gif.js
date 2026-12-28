// A GIF file from RGBA pictures, in a browser or in Node (no libraries).
// Frames are drawn whole: one global colour table, one full-size picture per frame.

const MAX_COLOURS = 256;

function writer() {
  const bytes = [];
  return {
    bytes,
    byte: (v) => bytes.push(v & 255),
    short: (v) => { bytes.push(v & 255, (v >> 8) & 255); },
    text: (s) => { for (let i = 0; i < s.length; i += 1) bytes.push(s.charCodeAt(i)); },
    all: (list) => { for (const v of list) bytes.push(v & 255); },
  };
}

/** One colour table for every frame: first seen first. Returns { colours, index, transparent }. */
function paletteOf(frames, background) {
  const colours = [];
  const index = new Map();
  let transparent = -1;
  const add = (r, g, b) => {
    const key = (r << 16) | (g << 8) | b;
    let at = index.get(key);
    if (at === undefined) {
      at = colours.length;
      if (at >= MAX_COLOURS - (transparent >= 0 || !background ? 1 : 0)) throw new Error(`the pictures hold more than ${MAX_COLOURS} colours`);
      colours.push([r, g, b]);
      index.set(key, at);
    }
    return at;
  };
  const solid = (rgba) => {
    for (let i = 0; i < rgba.length; i += 4) if (rgba[i + 3] >= 128) add(rgba[i], rgba[i + 1], rgba[i + 2]);
  };
  if (background) add(background[0], background[1], background[2]);
  for (const { rgba } of frames) solid(rgba);
  if (!background) { // a colour of its own stands for "see through", so a black pixel stays black
    if (colours.length >= MAX_COLOURS) throw new Error(`the pictures hold more than ${MAX_COLOURS - 1} colours`);
    transparent = colours.length;
    colours.push([0, 0, 0]);
  }
  return { colours, index, transparent };
}

/** The LZW code stream (GIF variant) as bytes, LSB first, then cut into sub-blocks. */
function lzwBlocks(indexes, minCodeSize) {
  const clear = 1 << minCodeSize;
  const end = clear + 1;
  let size = minCodeSize + 1;
  let next = end + 1;
  const out = [];
  let bits = 0;
  let held = 0;
  const push = (code) => {
    held |= code << bits;
    bits += size;
    while (bits >= 8) {
      out.push(held & 255);
      held >>>= 8;
      bits -= 8;
    }
  };
  const dict = new Map();
  push(clear);
  if (indexes.length) {
    let current = indexes[0];
    for (let i = 1; i < indexes.length; i += 1) {
      const k = indexes[i];
      const key = (current << 8) | k;
      const found = dict.get(key);
      if (found !== undefined) {
        current = found;
        continue;
      }
      push(current);
      if (next < 4096) {
        dict.set(key, next);
        next += 1;
        if (next === 1 << size && size < 12) size += 1;
      } else {
        push(clear);
        dict.clear();
        next = end + 1;
        size = minCodeSize + 1;
      }
      current = k;
    }
    push(current);
  }
  push(end);
  if (bits > 0) out.push(held & 255);
  const blocks = [];
  for (let i = 0; i < out.length; i += 255) {
    const part = out.slice(i, i + 255);
    blocks.push(part.length, ...part);
  }
  blocks.push(0);
  return blocks;
}

/**
 * A GIF89a file of the frames, all width x height.
 * frames: [{ rgba, width, height }]; delayMs is the time each frame shows;
 * background: [r, g, b] to fill behind, or nothing for a see-through background.
 */
export function gifBytes(frames, { delayMs = 110, loop = 0, background = null } = {}) {
  if (!Array.isArray(frames) || !frames.length) throw new Error("a GIF needs at least one frame");
  const { width, height } = frames[0];
  for (const frame of frames) {
    if (frame.width !== width || frame.height !== height || frame.rgba.length !== width * height * 4) {
      throw new Error("every frame of a GIF must be the same size");
    }
  }
  const { colours, index, transparent } = paletteOf(frames, background);
  const tableSize = 1 << Math.max(1, Math.ceil(Math.log2(Math.max(2, colours.length))));
  const out = writer();
  out.text("GIF89a");
  out.short(width);
  out.short(height);
  // one global colour table, 8 bits a colour, its size in the last three bits
  out.byte(0x80 | 0x70 | Math.ceil(Math.log2(tableSize)) - 1);
  out.byte(0);
  out.byte(0);
  for (let i = 0; i < tableSize; i += 1) {
    const c = colours[i] ?? [0, 0, 0];
    out.all(c);
  }
  if (frames.length > 1) { // play again from the start
    out.all([0x21, 0xff, 0x0b]);
    out.text("NETSCAPE2.0");
    out.all([0x03, 0x01, loop & 255, (loop >> 8) & 255, 0]);
  }
  const delay = Math.max(1, Math.round(delayMs / 10));
  const minCodeSize = Math.max(2, Math.ceil(Math.log2(Math.max(2, colours.length))));
  const last = tableSize - 1;
  const behind = background ? index.get((background[0] << 16) | (background[1] << 8) | background[2]) : transparent;
  for (const { rgba } of frames) {
    // disposal 2: a see-through pixel clears the frame before it, so nothing trails behind
    out.all([0x21, 0xf9, 0x04, 0x08 | (transparent >= 0 ? 1 : 0)]);
    out.short(delay);
    out.byte(transparent >= 0 ? transparent : 0);
    out.byte(0);
    out.byte(0x2c);
    out.short(0);
    out.short(0);
    out.short(width);
    out.short(height);
    out.byte(0);
    out.byte(minCodeSize);
    const indexes = new Uint8Array(width * height);
    for (let i = 0; i < indexes.length; i += 1) {
      const at = i * 4;
      const colour = rgba[at + 3] >= 128
        ? index.get((rgba[at] << 16) | (rgba[at + 1] << 8) | rgba[at + 2])
        : behind;
      indexes[i] = colour === undefined ? 0 : Math.min(last, colour);
    }
    out.all(lzwBlocks(indexes, minCodeSize));
  }
  out.byte(0x3b);
  return Uint8Array.from(out.bytes);
}
