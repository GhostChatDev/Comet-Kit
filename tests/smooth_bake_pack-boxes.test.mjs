import { test } from 'node:test';
import assert from 'node:assert/strict';
import { packShapes, profile, box } from '../site/smooth/pack-boxes.js';

test('places all boxes apart, or says they do not fit', () => {
  const sizes = Array.from({ length: 60 }, (_, i) => [3 + ((i * 7) % 11), 2 + ((i * 5) % 9)]);
  const at = packShapes(sizes.map(([w, h]) => box(w, h)), 100);
  sizes.forEach(([w, h], i) => {
    assert.ok(at[i][0] >= 0 && at[i][1] >= 0 && at[i][0] + w <= 100 && at[i][1] + h <= 100);
    for (let j = 0; j < i; j++) {
      const [u, v] = sizes[j];
      assert.ok(at[i][0] + w <= at[j][0] || at[j][0] + u <= at[i][0] || at[i][1] + h <= at[j][1] || at[j][1] + v <= at[i][1]);
    }
  });
  assert.equal(packShapes(sizes.map(([w, h]) => box(w, h)), 40), null);
});

test('two slanted halves share one square', () => {
  const lower = profile([[0, 0, 40, 0, 0, 40]], 40, 1), upper = profile([[40, 0, 40, 40, 0, 40]], 40, 1);
  assert.ok(packShapes([lower, upper], 56), 'they nest');
  assert.equal(packShapes([box(43, 43), box(43, 43)], 56), null);
});
