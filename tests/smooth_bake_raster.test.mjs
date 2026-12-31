import { test } from 'node:test';
import assert from 'node:assert/strict';
import { raster, fillRound } from '../site/smooth/raster.js';

test('two triangles of a square fill it once each, with weights that add to one', () => {
  const size = 16, uv = [0.25, 0.25, 0.75, 0.25, 0.75, 0.75, 0.25, 0.75];
  const filled = new Uint8Array(size * size), times = new Uint8Array(size * size);
  for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) {
    raster(uv, a, b, c, size, filled, (i, wa, wb, wc) => { assert.ok(Math.abs(wa + wb + wc - 1) < 1e-9); if (filled[i] === 2) times[i]++; });
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const inside = x >= 4 && x < 12 && y >= 4 && y < 12;
    assert.equal(filled[y * size + x] === 2, inside, `${x} ${y}`);
    assert.equal(times[y * size + x], inside ? 1 : 0);
  }
  assert.ok(filled[3 * size + 8] === 1, 'half a texel outside is filled too');
  assert.equal(filled[0], 0);
});

test('edges are carried outwards and the rest is one flat colour', () => {
  const size = 12, rgb = new Uint8Array(size * size * 3), filled = new Uint8Array(size * size);
  rgb.set([200, 100, 50], (5 * size + 5) * 3); filled[5 * size + 5] = 2;
  fillRound(rgb, filled, size, [1, 2, 3], 2);
  const read = (x, y) => [...rgb.subarray((y * size + x) * 3, (y * size + x) * 3 + 3)];
  assert.deepEqual(read(7, 5), [200, 100, 50]);
  assert.deepEqual(read(6, 6), [200, 100, 50]);
  assert.deepEqual(read(8, 5), [1, 2, 3]);
  assert.deepEqual(read(0, 0), [1, 2, 3]);
});
