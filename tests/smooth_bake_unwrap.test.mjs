import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unwrap } from '../site/smooth/unwrap.js';
import { ball, torus, triangles, openEdges, pieces, together } from './smooth_meshes.mjs';

const weld = (m) => {
  const ids = new Map();
  const indices = Uint32Array.from(m.indices, (v) => {
    const key = m.positions.subarray(v * 3, v * 3 + 3).join(',');
    if (!ids.has(key)) ids.set(key, v);
    return ids.get(key);
  });
  return { ...m, indices };
};
// How many triangles cover each texel centre (strictly inside).
function cover(m, size) {
  const owner = new Int32Array(size * size).fill(-1);
  let twice = 0, inside = 0;
  for (let f = 0; f < m.indices.length / 3; f++) {
    const p = [0, 1, 2].map((k) => [m.uv[m.indices[f * 3 + k] * 2] * size, m.uv[m.indices[f * 3 + k] * 2 + 1] * size]);
    const edge = (a, b, x, y) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
    const area = edge(p[0], p[1], p[2][0], p[2][1]);
    for (let y = Math.floor(Math.min(...p.map((q) => q[1]))); y <= Math.max(...p.map((q) => q[1])); y++)
      for (let x = Math.floor(Math.min(...p.map((q) => q[0]))); x <= Math.max(...p.map((q) => q[0])); x++) {
        const w = [0, 1, 2].map((k) => edge(p[(k + 1) % 3], p[(k + 2) % 3], x + 0.5, y + 0.5) / area);
        if (w.every((v) => v > 1e-6)) { inside++; if (owner[y * size + x] >= 0) twice++; owner[y * size + x] = f; }
      }
  }
  return { twice, inside, owner };
}
const scene = together(ball(3, 0.6), torus(48, 24, 1.2, 0.3));
const out = unwrap(scene, { size: 512, border: 3 });

test('same shape, uv inside the picture, one tangent for each vertex', () => {
  assert.equal(triangles(out), triangles(scene));
  assert.equal(openEdges(weld(out)), 0);
  assert.equal(pieces(weld(out)), 2);
  assert.ok([...out.uv].every((v) => v >= 0 && v <= 1));
  assert.equal(out.tangents.length / 4, out.positions.length / 3);
  assert.equal(out.colours.length, out.positions.length);
  assert.equal(out.weights.length / 4, out.positions.length / 3);
  for (let i = 0; i < out.tangents.length; i += 4) {
    assert.ok(Math.abs(Math.hypot(out.tangents[i], out.tangents[i + 1], out.tangents[i + 2]) - 1) < 1e-5);
    assert.ok(Math.abs(out.tangents[i + 3]) === 1);
  }
});

test('no two triangles share a texel, and the picture is well used', () => {
  const { twice, inside } = cover(out, 512);
  assert.equal(twice, 0);
  assert.ok(inside > 512 * 512 * 0.4, `${(inside / 512 / 512).toFixed(2)} used`);
});

test('charts keep a border between them', () => {
  const { owner } = cover(out, 512);
  const chartOf = (f) => out.charts[f];
  let near = 0;
  for (let y = 0; y < 510; y++) for (let x = 0; x < 510; x++) {
    const a = owner[y * 512 + x];
    if (a < 0) continue;
    for (const [dx, dy] of [[1, 0], [2, 0], [0, 1], [0, 2], [1, 1]]) {
      const b = owner[(y + dy) * 512 + x + dx];
      if (b >= 0 && chartOf(a) !== chartOf(b)) near++;
    }
  }
  assert.equal(near, 0);
  assert.ok(new Set(out.charts).size < triangles(out) / 20, `${new Set(out.charts).size} charts`);
});

test('a place that matters gets more texels, and it is the same each time', () => {
  const big = ball(3);
  const plain = unwrap(big, { size: 256 }), fine = unwrap(big, { size: 256, density: (x, y, z) => (z > 0.3 ? 3 : 1) });
  const share = (m) => {
    let front = 0, all = 0;
    for (let f = 0; f < m.indices.length / 3; f++) {
      const [a, b, c] = [0, 1, 2].map((k) => m.indices[f * 3 + k]);
      const area = Math.abs((m.uv[b * 2] - m.uv[a * 2]) * (m.uv[c * 2 + 1] - m.uv[a * 2 + 1]) - (m.uv[c * 2] - m.uv[a * 2]) * (m.uv[b * 2 + 1] - m.uv[a * 2 + 1]));
      all += area;
      if (m.positions[a * 3 + 2] > 0.5) front += area;
    }
    return front / all;
  };
  assert.ok(share(fine) > share(plain) * 1.8, `${share(fine)} ${share(plain)}`);
  assert.deepEqual(unwrap(big, { size: 256 }).uv, plain.uv);
});
