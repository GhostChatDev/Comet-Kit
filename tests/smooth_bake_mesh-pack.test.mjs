import { test } from 'node:test';
import assert from 'node:assert/strict';
import { packMesh, mixSkin } from '../site/smooth/mesh-pack.js';

test('keeps only what is used and makes normals length 1', () => {
  const positions = Float32Array.from([9, 9, 9, 0, 0, 0, 1, 0, 0, 0, 1, 0]);
  const normals = Float32Array.from([0, 0, 1, 0, 0, 2, 0, 0, 2, 0, 0, 2]);
  const part = Uint8Array.from([7, 1, 2, 3]);
  const out = packMesh({ positions }, { positions, normals, part }, Uint32Array.from([0, 1, 2, 1, 2, 3]), Uint8Array.from([1, 0]));
  assert.deepEqual([...out.indices], [0, 1, 2]);
  assert.deepEqual([...out.part], [1, 2, 3]);
  assert.deepEqual([...out.normals], [0, 0, 1, 0, 0, 1, 0, 0, 1]);
});

test('mixes bone pairs, four strongest, adding to 1', () => {
  const weights = Float32Array.from([0.4, 0.3, 0.2, 0.1, 0.5, 0.5, 0, 0]);
  const joints = Uint16Array.from([1, 2, 3, 4, 5, 1, 0, 0]);
  mixSkin(weights, joints, 0, 1, 0.5);
  assert.deepEqual([...joints.slice(0, 4)], [1, 5, 2, 3]);
  assert.ok(Math.abs(weights.slice(0, 4).reduce((a, b) => a + b) - 1) < 1e-6);
  const plain = Float32Array.from([1, 0, 0, 0, 0, 1, 0, 0]);
  mixSkin(plain, undefined, 0, 1, 0.25);
  assert.deepEqual([...plain.slice(0, 4)], [0.75, 0.25, 0, 0]);
});
