import { test } from 'node:test';
import assert from 'node:assert/strict';
import { random, noise, cells, scatter } from '../site/smooth/noise.js';

test('random numbers are the same each time and spread out', () => {
  const all = Array.from({ length: 2000 }, (_, i) => random(i, -i, 3, 7));
  assert.deepEqual(all, Array.from({ length: 2000 }, (_, i) => random(i, -i, 3, 7)));
  assert.ok(all.every((v) => v >= 0 && v < 1));
  assert.ok(Math.abs(all.reduce((a, b) => a + b) / 2000 - 0.5) < 0.03);
  assert.notEqual(random(1, 2, 3, 7), random(1, 2, 3, 8));
});

test('noise is smooth, between -1 and 1', () => {
  for (let i = 0; i < 3000; i++) {
    const x = i * 0.017, v = noise(x, x * 0.7, -x, 3);
    assert.ok(v >= -1 && v <= 1);
    assert.ok(Math.abs(noise(x + 0.001, x * 0.7, -x, 3) - v) < 0.02);
  }
});

test('cells gives the two nearest points', () => {
  for (let i = 0; i < 500; i++) {
    const c = cells(i * 0.13, i * 0.07, i * 0.19, 1);
    assert.ok(c.near >= 0 && c.next >= c.near && c.near < 1.8 && c.id >= 0 && c.id < 1);
  }
});

test('scatter shows every point near by', () => {
  let n = 0, least = 9;
  scatter(0.3, 1.2, -0.7, 4, (d) => { n++; least = Math.min(least, d); });
  assert.equal(n, 27);
  assert.equal(least, cells(0.3, 1.2, -0.7, 4).near);
});
