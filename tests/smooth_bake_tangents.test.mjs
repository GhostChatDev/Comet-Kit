import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addTangents } from '../site/smooth/tangents.js';

test('tangent runs with u, side says where up is', () => {
  const make = (uv) => addTangents({
    positions: Float32Array.from([0, 0, 0, 1, 0, 0, 0, 1, 0]), normals: Float32Array.from([0, 0, 1, 0, 0, 1, 0, 0, 1]),
    indices: Uint32Array.from([0, 1, 2]), uv: Float32Array.from(uv),
  }).tangents.slice(0, 4);
  assert.deepEqual([...make([0, 1, 1, 1, 0, 0])], [1, 0, 0, 1]);
  assert.deepEqual([...make([0, 0, 1, 0, 0, 1])], [1, 0, 0, -1]);
});
