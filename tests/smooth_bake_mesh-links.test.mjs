import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeLinks } from '../site/smooth/mesh-links.js';

test('lists the triangles of a vertex, skips dead ones, joins two vertices', () => {
  const indices = Uint32Array.from([0, 1, 2, 2, 1, 3, 3, 4, 5]);
  const links = makeLinks(indices, 6), list = [];
  assert.deepEqual(list.slice(0, links.faces(1, list)), [0, 1]);
  links.dead[0] = 1;
  assert.deepEqual(list.slice(0, links.faces(1, list)), [1]);
  links.join(1, 3);
  assert.deepEqual(list.slice(0, links.faces(1, list)), [1, 1, 2]);
  assert.equal(links.faces(3, list), 0);
  assert.deepEqual([...indices], [0, 1, 2, 2, 1, 1, 1, 4, 5]);
});
