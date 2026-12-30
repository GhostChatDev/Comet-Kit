import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeQuadrics } from '../site/smooth/quadric.js';

test('three planes meet in the best point, one plane has none', () => {
  const q = makeQuadrics(2), out = [0, 0, 0];
  q.addPlane(0, 1, 0, 0, -1, 2);
  assert.equal(q.best(0, 1, out), false);
  q.addPlane(0, 0, 1, 0, -2, 1);
  q.addPlane(1, 0, 0, 1, -3, 1);
  assert.equal(q.best(0, 1, out), true);
  out.forEach((v, i) => assert.ok(Math.abs(v - (i + 1)) < 1e-9));
  assert.ok(q.error(0, 1, 1, 2, 3) < 1e-9);
  assert.ok(Math.abs(q.error(0, 1, 2, 2, 3) - 2) < 1e-9);
  q.merge(0, 1);
  assert.ok(Math.abs(q.error(0, 0, 1, 2, 4) - 2) < 1e-9);
});
