// Reads a JPEG picture (baseline and progressive, 8 bit, grey or colour) into RGBA, written from the standard.
const ZIG = [0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28,
  35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63];
const WAVE = Array.from({ length: 64 }, (_, i) => Math.cos((((i >> 3) * 2 + 1) * (i & 7) * Math.PI) / 16) * ((i & 7) ? 0.5 : Math.SQRT1_2 / 2));

// Huffman codes as a table: length and 16 bits of code -> symbol.
function codes(counts, symbols) {
  const table = new Map();
  let code = 0, k = 0;
  for (let len = 1; len <= 16; len += 1) {
    for (let i = 0; i < counts[len - 1]; i += 1) table.set((len << 16) | code++, symbols[k++]);
    code <<= 1;
  }
  return table;
}

/** One scan: fills the numbers of its blocks. Returns where the next marker begins. */
function scan(data, start, frame, comps, { from, to, high, low }, every) {
  let at = start, bits = 0, left = 0, run = 0;
  const bit = () => {
    if (!left) {
      if (at >= data.length) throw new Error("this JPEG is cut short");
      bits = data[at];
      if (bits === 0xff && data[at + 1] === undefined) throw new Error("this JPEG is cut short");
      if (bits === 0xff && data[at + 1] !== 0) bits = 0; // a marker: only zeros follow
      else at += bits === 0xff ? 2 : 1;
      left = 8;
    }
    left -= 1;
    return (bits >> left) & 1;
  };
  const take = (n) => { let v = 0; for (let i = 0; i < n; i += 1) v = (v << 1) | bit(); return v; };
  const signed = (n) => { const v = take(n); return n && v < 1 << (n - 1) ? v - (1 << n) + 1 : v; };
  const symbol = (table) => {
    let code = 0;
    for (let len = 1; len <= 16; len += 1) {
      code = (code << 1) | bit();
      const found = table.get((len << 16) | code);
      if (found !== undefined) return found;
    }
    throw new Error("this JPEG is damaged");
  };
  const block = (c, o) => {
    const z = c.numbers;
    if (from === 0) {
      if (high) { if (bit()) z[o] |= 1 << low; } else { c.last += signed(symbol(c.dc)); z[o] = c.last * (1 << low); }
    }
    let k = Math.max(1, from);
    if (k > to) return;
    if (!high) {
      if (run) { run -= 1; return; }
      for (; k <= to; k += 1) {
        const s = symbol(c.ac), size = s & 15, skip = s >> 4;
        if (!size) {
          if (skip === 15) { k += 15; continue; }
          run = (1 << skip) - 1 + take(skip);
          return;
        }
        k += skip;
        z[o + ZIG[k & 63]] = signed(size) * (1 << low);
      }
      return;
    }
    // A later pass adds one bit to the numbers that are there and may put new ones in the gaps.
    const more = (i) => { if (bit() && !(z[i] & (1 << low))) z[i] += z[i] > 0 ? 1 << low : -(1 << low); };
    if (!run) {
      for (; k <= to; k += 1) {
        const s = symbol(c.ac);
        let skip = s >> 4, fresh = 0;
        if (s & 15) fresh = bit() ? 1 << low : -(1 << low);
        else if (skip < 15) { run = (1 << skip) + take(skip); break; }
        for (; k <= to; k += 1) {
          const i = o + ZIG[k];
          if (z[i]) more(i); else if (skip-- === 0) { if (fresh) z[i] = fresh; break; }
        }
      }
    }
    if (run) { for (; k <= to; k += 1) if (z[o + ZIG[k]]) more(o + ZIG[k]); run -= 1; }
  };
  const alone = comps.length === 1, one = comps[0];
  const wide = alone ? Math.ceil((frame.w * one.h) / frame.h0 / 8) : frame.mx;
  const tall = alone ? Math.ceil((frame.h * one.v) / frame.v0 / 8) : frame.my;
  comps.forEach((c) => { c.last = 0; });
  for (let n = 0; n < wide * tall; n += 1) {
    if (every && n && n % every === 0) {
      left = 0; run = 0;
      comps.forEach((c) => { c.last = 0; });
      while (at < data.length && !(data[at] === 0xff && data[at + 1] >= 0xd0 && data[at + 1] <= 0xd7)) at += 1;
      at += 2;
    }
    const x = n % wide, y = Math.floor(n / wide);
    if (alone) block(one, (y * one.across + x) * 64);
    else for (const c of comps) for (let j = 0; j < c.v; j += 1) for (let i = 0; i < c.h; i += 1) block(c, ((y * c.v + j) * c.across + x * c.h + i) * 64);
  }
  return at;
}

function pixelsOf(c) {
  const wide = c.across * 8, out = new Uint8ClampedArray(wide * c.down * 8), half = new Float32Array(64);
  for (let b = 0; b < c.across * c.down; b += 1) {
    const o = b * 64, x0 = (b % c.across) * 8, y0 = Math.floor(b / c.across) * 8;
    for (let v = 0; v < 8; v += 1) for (let x = 0; x < 8; x += 1) {
      let s = 0;
      for (let u = 0; u < 8; u += 1) { const n = c.numbers[o + v * 8 + u]; if (n) s += n * c.quant[v * 8 + u] * WAVE[x * 8 + u]; }
      half[v * 8 + x] = s;
    }
    for (let x = 0; x < 8; x += 1) for (let y = 0; y < 8; y += 1) {
      let s = 128;
      for (let v = 0; v < 8; v += 1) s += half[v * 8 + x] * WAVE[y * 8 + v];
      out[(y0 + y) * wide + x0 + x] = s;
    }
  }
  return { out, wide };
}

/** { width, height, rgba, turn } where turn is how the camera was held (1 = upright). */
export function readJpeg(data, most = 40e6) {
  const quant = [], dc = [], ac = [];
  let at = 2, frame = null, ended = false, late = false, passes = 0, every = 0, turn = 1, adobe = -1;
  while (at < data.length - 3) {
    if (data[at] !== 0xff || data[at + 1] === 0xff || !data[at + 1]) { at += 1; continue; }
    const mark = data[at + 1], len = (data[at + 2] << 8) | data[at + 3], end = at + 2 + len;
    if (mark === 0xd9) { ended = true; break; }
    if (mark >= 0xd0 && mark <= 0xd8) { at += 2; continue; }
    let o = at + 4;
    if (mark === 0xdb) {
      while (o < end) {
        const id = data[o] & 15, wide = data[o++] >> 4, q = (quant[id] = new Uint16Array(64));
        for (let i = 0; i < 64; i += 1) { q[ZIG[i]] = wide ? (data[o] << 8) | data[o + 1] : data[o]; o += wide ? 2 : 1; }
      }
    } else if (mark === 0xc4) {
      while (o < end) {
        const id = data[o++], counts = data.subarray(o, o + 16), sum = counts.reduce((a, b) => a + b, 0);
        (id >> 4 ? ac : dc)[id & 15] = codes(counts, data.subarray(o + 16, o + 16 + sum));
        o += 16 + sum;
      }
    } else if (mark >= 0xc0 && mark <= 0xc2) {
      frame = { h: (data[o + 1] << 8) | data[o + 2], w: (data[o + 3] << 8) | data[o + 4], comps: [] };
      if (data[o] !== 8 || !frame.w || !frame.h || frame.w * frame.h > most) throw new Error("this JPEG is too big or of a rare kind");
      for (let i = 0; i < data[o + 5]; i += 1) frame.comps.push({ id: data[o + 6 + i * 3], h: data[o + 7 + i * 3] >> 4, v: data[o + 7 + i * 3] & 15, q: data[o + 8 + i * 3] });
      if (![1, 3].includes(frame.comps.length)) throw new Error("this JPEG is for printing; save it as PNG");
      if (frame.comps.some((c) => !c.h || !c.v || c.h > 4 || c.v > 4)) throw new Error("this JPEG is damaged");
      late = mark === 0xc2; // it comes in passes, each finer than the one before
      frame.h0 = Math.max(...frame.comps.map((c) => c.h)); frame.v0 = Math.max(...frame.comps.map((c) => c.v));
      frame.mx = Math.ceil(frame.w / 8 / frame.h0); frame.my = Math.ceil(frame.h / 8 / frame.v0);
      for (const c of frame.comps) { c.across = frame.mx * c.h; c.down = frame.my * c.v; c.numbers = new Int16Array(c.across * c.down * 64); }
    } else if (mark > 0xc2 && mark < 0xd0 && mark !== 0xc8 && mark !== 0xcc) throw new Error("this JPEG is of a rare kind; save it as PNG");
    else if (mark === 0xdd) every = (data[o] << 8) | data[o + 1];
    else if (mark === 0xee && data[o] === 65) adobe = data[o + 11];
    else if (mark === 0xe1 && data[o] === 69 && data[o + 1] === 120) turn = held(data.subarray(o + 6, end)) || 1;
    else if (mark === 0xda) {
      if (!frame) throw new Error("this JPEG is damaged");
      const n = data[o], comps = [];
      for (let i = 0; i < n; i += 1) {
        const c = frame.comps.find((k) => k.id === data[o + 1 + i * 2]), t = data[o + 2 + i * 2];
        if (!c) throw new Error("this JPEG is damaged");
        c.dc = dc[t >> 4]; c.ac = ac[t & 15];
        comps.push(c);
      }
      const p = o + 1 + n * 2;
      passes += 1;
      at = scan(data, end, frame, comps, { from: data[p], to: data[p + 1], high: data[p + 2] >> 4, low: data[p + 2] & 15 }, every);
      continue;
    }
    at = end;
  }
  if (!frame) throw new Error("this JPEG has no picture in it");
  ended ||= data[data.length - 2] === 0xff && data[data.length - 1] === 0xd9;
  if (!passes || (late && !ended)) throw new Error("this JPEG is cut short");
  const { w, h, comps } = frame, rgba = new Uint8ClampedArray(w * h * 4);
  const planes = comps.map((c) => { c.quant = quant[c.q]; if (!c.quant) throw new Error("this JPEG is damaged"); return pixelsOf(c); });
  const read = (i, x, y) => planes[i].out[Math.floor((y * comps[i].v) / frame.v0) * planes[i].wide + Math.floor((x * comps[i].h) / frame.h0)];
  for (let y = 0, k = 0; y < h; y += 1) for (let x = 0; x < w; x += 1, k += 4) {
    const Y = read(0, x, y);
    if (comps.length === 1) { rgba.set([Y, Y, Y, 255], k); continue; }
    const b = read(1, x, y), r = read(2, x, y);
    if (adobe === 0) rgba.set([Y, b, r, 255], k);
    else { rgba[k] = Y + 1.402 * (r - 128); rgba[k + 1] = Y - 0.344136 * (b - 128) - 0.714136 * (r - 128); rgba[k + 2] = Y + 1.772 * (b - 128); rgba[k + 3] = 255; }
  }
  return { width: w, height: h, rgba, turn };
}

// The camera's note on how it was held (Exif, tag 0x0112).
export function held(tiff) {
  if (tiff.length < 12) return 1;
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength), small = tiff[0] === 73, at = view.getUint32(4, small);
  if (at + 2 > tiff.length) return 1;
  for (let i = 0, n = view.getUint16(at, small); i < n && at + 14 + i * 12 <= tiff.length; i += 1) {
    if (view.getUint16(at + 2 + i * 12, small) === 0x112) return view.getUint16(at + 10 + i * 12, small);
  }
  return 1;
}
