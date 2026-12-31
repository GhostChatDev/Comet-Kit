import { test } from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { png } from '../site/smooth/png.js';

// A small PNG reader for the test: every filter kind undone.
export function read(file) {
  assert.deepEqual([...file.slice(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  const data = Buffer.from(file), idat = [];
  let at = 8, width, height, kind;
  while (at < data.length) {
    const long = data.readUInt32BE(at), type = data.toString('latin1', at + 4, at + 8), body = data.subarray(at + 8, at + 8 + long);
    assert.equal(data.readUInt32BE(at + 8 + long), zlib.crc32(data.subarray(at + 4, at + 8 + long)), `crc of ${type}`);
    if (type === 'IHDR') { width = body.readUInt32BE(0); height = body.readUInt32BE(4); kind = body[9]; }
    if (type === 'IDAT') idat.push(body);
    at += long + 12;
  }
  assert.equal(kind, 2);
  const raw = zlib.inflateSync(Buffer.concat(idat)), row = width * 3, out = new Uint8Array(row * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (row + 1)];
    for (let x = 0; x < row; x++) {
      const a = x >= 3 ? out[y * row + x - 3] : 0, b = y ? out[(y - 1) * row + x] : 0, c = y && x >= 3 ? out[(y - 1) * row + x - 3] : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      const paeth = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      out[y * row + x] = raw[y * (row + 1) + 1 + x] + [0, a, b, (a + b) >> 1, paeth][filter];
    }
  }
  return { width, height, pixels: out };
}

const picture = (w, h) => Uint8Array.from({ length: w * h * 3 }, (_, i) => {
  const x = (i / 3 | 0) % w, y = i / 3 / w | 0;
  return [x * 2 + y, 128 + 60 * Math.sin(x / 9 + y / 13), (x * y) >> 4][i % 3] & 255;
});

test('the same bytes come back, much smaller than raw', async () => {
  const rgb = picture(200, 120), file = await png(rgb, 200, 120);
  const back = read(file);
  assert.equal(back.width, 200);
  assert.equal(back.height, 120);
  assert.deepEqual(back.pixels, rgb);
  assert.ok(file.length < zlib.deflateSync(rgb).length * 0.8, `${file.length} against ${zlib.deflateSync(rgb).length} unfiltered`);
});

test('the browser way (CompressionStream) packs the same picture', async () => {
  const rgb = picture(64, 64), file = await png(rgb, 64, 64, { stream: true });
  assert.deepEqual(read(file).pixels, rgb);
});

test('a flat picture costs almost nothing', async () => {
  assert.ok((await png(new Uint8Array(512 * 512 * 3).fill(128), 512, 512)).length < 2500);
});
