// A picture file (PNG or JPEG) -> { width, height, rgba }, upright, and made smaller by averaging.
import { inflateSync } from "node:zlib";
import { LINEAR } from "../site/fill.mjs";
import { held, readJpeg } from "./jpeg.mjs";

const DEPTHS = { 0: [1, 2, 4, 8, 16], 2: [8, 16], 3: [1, 2, 4, 8], 4: [8, 16], 6: [8, 16] };
const MOST = 40e6; // dots; more than this is refused before any memory is taken

function readPng(data) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength), packed = [];
  let w = 0, h = 0, depth = 8, kind = 6, palette = null, clear = null, turn = 1;
  for (let at = 8; at + 8 <= data.length;) {
    const len = view.getUint32(at), type = String.fromCharCode(...data.subarray(at + 4, at + 8)), o = at + 8;
    if (o + len > data.length) throw new Error("this PNG is cut short");
    if (type === "IHDR") {
      [w, h, depth, kind] = [view.getUint32(o), view.getUint32(o + 4), data[o + 8], data[o + 9]];
      if (data[o + 12]) throw new Error("this PNG is interlaced; save it again without that");
      if (!w || !h || w * h > MOST) throw new Error("this PNG is too big");
    } else if (type === "PLTE") palette = data.subarray(o, o + len);
    else if (type === "tRNS") clear = data.subarray(o, o + len);
    else if (type === "eXIf") turn = held(data.subarray(o, o + len)) || 1;
    else if (type === "IDAT") packed.push(data.subarray(o, o + len));
    else if (type === "IEND") break;
    at = o + len + 4;
  }
  const per = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[kind], step = Math.max(1, (per * depth) >> 3), row = Math.ceil((w * per * depth) / 8);
  if (!w || !DEPTHS[kind]?.includes(depth) || (kind === 3 && !palette)) throw new Error("this PNG is damaged");
  let raw;
  try { raw = inflateSync(Buffer.concat(packed), { maxOutputLength: (row + 1) * h + 64 }); } catch { throw new Error("this PNG is cut short or damaged"); }
  if (raw.length < (row + 1) * h) throw new Error("this PNG is cut short");
  // One grey or one colour of the picture may stand for "see-through".
  const hole = (kind === 0 && clear?.length >= 2) || (kind === 2 && clear?.length >= 6) ? Array.from({ length: per }, (_, i) => clear[i * 2] * 256 + clear[i * 2 + 1]) : null;
  const fine = kind === 0 && depth === 16 ? new Float32Array(w * h) : null; // all 65,536 steps of grey, for a depth picture
  const rgba = new Uint8ClampedArray(w * h * 4), line = new Uint8Array(row), above = new Uint8Array(row);
  for (let y = 0; y < h; y += 1) {
    const o = y * (row + 1), filter = raw[o];
    if (filter > 4) throw new Error("this PNG is damaged");
    for (let i = 0; i < row; i += 1) {
      const a = i >= step ? line[i - step] : 0, b = above[i], c = i >= step ? above[i - step] : 0;
      let guess = 0;
      if (filter === 1) guess = a; else if (filter === 2) guess = b; else if (filter === 3) guess = (a + b) >> 1;
      else if (filter === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); guess = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      line[i] = raw[o + 1 + i] + guess;
    }
    above.set(line);
    const get = (i) => (depth === 8 ? line[i] : depth === 16 ? line[i * 2] : (line[(i * depth) >> 3] >> (8 - depth - ((i * depth) & 7))) & ((1 << depth) - 1));
    const gone = (i) => hole !== null && hole.every((v, n) => (depth === 16 ? line[(i + n) * 2] * 256 + line[(i + n) * 2 + 1] : get(i + n)) === v);
    const grey = depth < 8 ? 255 / ((1 << depth) - 1) : 1;
    for (let x = 0; x < w; x += 1) {
      const k = (y * w + x) * 4, i = x * per;
      if (fine) fine[y * w + x] = (line[i * 2] * 256 + line[i * 2 + 1]) / 65535;
      if (kind === 3) { const p = get(i); rgba.set([palette[p * 3], palette[p * 3 + 1], palette[p * 3 + 2], clear?.[p] ?? 255], k); }
      else if (kind === 0 || kind === 4) { const g = get(i) * grey; rgba.set([g, g, g, kind === 4 ? get(i + 1) : gone(i) ? 0 : 255], k); }
      else rgba.set([get(i), get(i + 1), get(i + 2), kind === 6 ? get(i + 3) : gone(i) ? 0 : 255], k);
    }
  }
  return { width: w, height: h, rgba, turn, ...(fine ? { fine } : {}) };
}

// Exif says how the camera was held: which dot of the file belongs at (x, y) of the upright picture.
function upright({ width: w, height: h, rgba, turn, fine }) {
  if (!(turn > 1 && turn < 9)) return { width: w, height: h, rgba, ...(fine ? { fine } : {}) };
  const W = turn > 4 ? h : w, H = turn > 4 ? w : h, out = new Uint8ClampedArray(rgba.length), deep = fine && new Float32Array(fine.length);
  const from = [null, null, (x, y) => [w - 1 - x, y], (x, y) => [w - 1 - x, h - 1 - y], (x, y) => [x, h - 1 - y],
    (x, y) => [y, x], (x, y) => [y, h - 1 - x], (x, y) => [w - 1 - y, h - 1 - x], (x, y) => [w - 1 - y, x]][turn];
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) { const [a, b] = from(x, y), k = (b * w + a) * 4; out.set(rgba.subarray(k, k + 4), (y * W + x) * 4); if (fine) deep[y * W + x] = fine[k / 4]; }
  return { width: W, height: H, rgba: out, ...(fine ? { fine: deep } : {}) };
}

const screen = (c) => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

/**
 * The picture with its longest side at most `side`, each dot the mean of the LIGHT of those it covers. (The mean of the
 * screen colours would be too dark at every edge, and a dark thing on a light wall would come out too wide.)
 */
export function smaller({ width: w, height: h, rgba }, side) {
  const s = Math.min(1, side / Math.max(w, h)), W = Math.max(1, Math.round(w * s)), H = Math.max(1, Math.round(h * s));
  if (W === w && H === h) return { width: w, height: h, rgba };
  const out = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
    const sum = [0, 0, 0, 0], x0 = (x * w) / W, x1 = ((x + 1) * w) / W, y0 = (y * h) / H, y1 = ((y + 1) * h) / H;
    let all = 0;
    for (let b = Math.floor(y0); b < Math.min(h, y1); b += 1) for (let a = Math.floor(x0); a < Math.min(w, x1); a += 1) {
      const share = (Math.min(a + 1, x1) - Math.max(a, x0)) * (Math.min(b + 1, y1) - Math.max(b, y0)), k = (b * w + a) * 4, clear = rgba[k + 3] * share;
      if (share <= 0) continue;
      for (let i = 0; i < 3; i += 1) sum[i] += LINEAR[rgba[k + i]] * clear;
      sum[3] += clear; all += share;
    }
    out.set([...[0, 1, 2].map((i) => (sum[3] ? screen(sum[i] / sum[3]) : 0)), sum[3] / all], (y * W + x) * 4);
  }
  return { width: W, height: H, rgba: out };
}

/** A cut-out piece of a picture. */
export function cropped({ width: w, rgba }, [x0, y0, x1, y1]) {
  const W = x1 - x0, H = y1 - y0, out = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y += 1) out.set(rgba.subarray(((y + y0) * w + x0) * 4, ((y + y0) * w + x1) * 4), y * W * 4);
  return { width: W, height: H, rgba: out };
}

/** Bytes of a PNG or JPEG file -> the upright picture. Throws one plain sentence. */
export function readPicture(bytes) {
  const data = new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (data[0] === 0x89 && data[1] === 0x50) return upright(readPng(data));
  if (data[0] === 0xff && data[1] === 0xd8) return upright(readJpeg(data, MOST));
  throw new Error("the picture must be a PNG or a JPEG");
}
