import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeHeap } from '../site/smooth/queue.js';

test('gives the smallest cost first, then the smaller number', () => {
  const h = makeHeap();
  [[5, 1], [1, 9], [3, 2], [1, 4], [0, 7], [3, 1]].forEach(([c, i]) => h.push(c, i));
  const out = [];
  while (h.size) out.push(h.pop());
  assert.deepEqual(out, [7, 4, 9, 1, 2, 1]);
});

test('sorts many', () => {
  const h = makeHeap(), cost = (i) => (i * 7919) % 5003;
  for (let i = 0; i < 5000; i++) h.push(cost(i), i);
  let last = -1;
  while (h.size) { const c = cost(h.pop()); assert.ok(c >= last); last = c; }
});
