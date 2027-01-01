// Reads a PNG that has a colour table (our sprite people): the dots stay numbers, so new colours are a new table and nothing is drawn again.
import { crc32 } from "../png.js";

const four = (b, at) => ((b[at] << 24) | (b[at + 1] << 16) | (b[at + 2] << 8) | b[at + 3]) >>> 0;
async function unpacked(parts) { return new Uint8Array(await new Response(new Blob(parts).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer()); }
function chunk(name, data) {
  const out = new Uint8Array(data.length + 12), v = new DataView(out.buffer); v.setUint32(0, data.length); out.set([...name].map((c) => c.charCodeAt(0)), 4); out.set(data, 8);
  v.setUint32(data.length + 8, crc32(out.subarray(4, data.length + 8))); return out;
}
/** Undoes the line filters of a PNG with one byte for each dot. */
function unfiltered(raw, width, height) {
  const dots = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    const way = raw[y * (width + 1)], from = y * (width + 1) + 1, to = y * width;
    for (let x = 0; x < width; x += 1) {
      const a = x ? dots[to + x - 1] : 0, b = y ? dots[to + x - width] : 0, c = x && y ? dots[to + x - width - 1] : 0, p = a + b - c, [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)];
      dots[to + x] = raw[from + x] + (way === 1 ? a : way === 2 ? b : way === 3 ? (a + b) >> 1 : way === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? b : c) : 0);
    }
  }
  return dots;
}

/** { width, height, table, clear, dots, cut(x, y, w, h) -> RGBA, bytes(), withTable(table) } */
export async function readIndexed(png) {
  const parts = []; for (let at = 8; at < png.length;) { const long = four(png, at); parts.push({ name: String.fromCharCode(...png.subarray(at + 4, at + 8)), data: png.subarray(at + 8, at + 8 + long) }); at += long + 12; }
  const of = (name) => parts.find((p) => p.name === name)?.data, head = of("IHDR"), width = four(head, 0), height = four(head, 4);
  if (head[8] !== 8 || head[9] !== 3 || head[12]) throw new Error("this picture has no plain colour table");
  return withTable({ png, parts, width, height, dots: unfiltered(await unpacked(parts.filter((p) => p.name === "IDAT").map((p) => p.data)), width, height), clear: of("tRNS") ?? new Uint8Array(0) }, of("PLTE"));
}
function withTable(image, table) {
  const { width, height, dots, clear, parts } = image;
  return { width, height, dots, table, clear,
    cut(x, y, w, h) { const out = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i += 1) { const d = dots[(y + Math.floor(i / w)) * width + x + (i % w)], a = clear[d] ?? 255; if (a) out.set([table[d * 3], table[d * 3 + 1], table[d * 3 + 2], a], i * 4); } return out; },
    /** The whole picture as RGBA. */
    rgba() { const colours = new Uint32Array(new Uint8Array(1024).map((_, i) => (i % 4 < 3 ? table[(i >> 2) * 3 + (i % 4)] ?? 0 : clear[i >> 2] ?? 255)).buffer), out = new Uint32Array(dots.length); for (let i = 0; i < dots.length; i += 1) out[i] = colours[dots[i]]; return new Uint8ClampedArray(out.buffer); },
    bytes() { const all = parts.map((p) => (p.name === "PLTE" ? chunk("PLTE", table) : chunk(p.name, p.data))), out = new Uint8Array(8 + all.reduce((n, c) => n + c.length, 0)); out.set(image.png.subarray(0, 8)); let at = 8; for (const c of all) { out.set(c, at); at += c.length; } return out; },
    /** The same dots with another colour list. */
    withTable: (next) => withTable(image, next) };
}
