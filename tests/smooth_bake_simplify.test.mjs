import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simplify } from '../site/smooth/simplify.js';
import { ball, torus, together, mesh, triangles, openEdges, pieces, volume } from './smooth_meshes.mjs';

const pos = (m, i) => [...m.positions.subarray(i * 3, i * 3 + 3)];

test('comes to the asked count, stays closed, in one piece, same volume', () => {
  const big = ball(5), out = simplify(big, { triangles: 1000 });
  assert.ok(triangles(out) <= 1000 && triangles(out) >= 990, `${triangles(out)}`);
  assert.equal(openEdges(out), 0);
  assert.equal(pieces(out), 1);
  assert.ok(Math.abs(volume(out) / volume(big) - 1) < 0.02);
  for (let i = 0; i < out.positions.length / 3; i++) assert.ok(Math.abs(Math.hypot(...pos(out, i)) - 1) < 0.02);
});

test('no triangle is turned over', () => {
  const out = simplify(torus(), { triangles: 500 });
  assert.equal(openEdges(out), 0);
  for (let i = 0; i < out.indices.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => pos(out, out.indices[i + k]));
    const u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const id = out.indices[i];
    assert.ok(n[0] * out.normals[id * 3] + n[1] * out.normals[id * 3 + 1] + n[2] * out.normals[id * 3 + 2] > 0);
  }
});

test('never joins pieces, never loses one, never goes under a closed shape', () => {
  const near = ball(3, 1), other = ball(3, 0.999);
  for (let i = 0; i < other.positions.length; i += 3) other.positions[i] += 2.001;
  const out = simplify(together(near, other), { triangles: 1 });
  assert.equal(pieces(out), 2);
  assert.equal(openEdges(out), 0);
  assert.ok(triangles(out) >= 8);
});

test('colour borders stay where they are', () => {
  const out = simplify(ball(5), { triangles: 800 });
  let mixed = 0, n = 0;
  for (let i = 0; i < out.positions.length / 3; i++, n++) {
    const red = out.colours[i * 3], y = out.positions[i * 3 + 1];
    if (red > 0.1 && red < 0.9) mixed++;
    if (y > 0.08) assert.ok(red > 0.9, `red at y ${y}: ${red}`);
    if (y < -0.08) assert.ok(red < 0.1, `blue at y ${y}: ${red}`);
  }
  assert.ok(mixed < n * 0.15);
});

test('important places keep more triangles', () => {
  const big = ball(5);
  const keep = Float32Array.from({ length: big.positions.length / 3 }, (_, i) => (big.positions[i * 3 + 2] > 0 ? 4 : 1));
  const out = simplify(big, { triangles: 1500, keep });
  let front = 0, back = 0;
  for (let i = 0; i < out.positions.length / 3; i++) out.positions[i * 3 + 2] > 0 ? front++ : back++;
  assert.ok(front > back * 2, `${front} ${back}`);
});

test('keep may be a function of the place', () => {
  const out = simplify(ball(4), { triangles: 600, keep: (x) => (x > 0 ? 5 : 1) });
  let right = 0, left = 0;
  for (let i = 0; i < out.positions.length / 3; i++) out.positions[i * 3] > 0 ? right++ : left++;
  assert.ok(right > left * 2, `${right} ${left}`);
});

test('stays symmetric, weights add to 1, same result each time', () => {
  const big = torus(96, 48), a = simplify(big, { triangles: 1200 }), b = simplify(big, { triangles: 1200 });
  for (const k of Object.keys(a)) assert.deepEqual(a[k], b[k], k);
  for (let i = 0; i < a.weights.length; i += 4) assert.ok(Math.abs(a.weights[i] + a.weights[i + 1] + a.weights[i + 2] + a.weights[i + 3] - 1) < 1e-5);
  for (let i = 0; i < a.positions.length / 3; i++) {
    const [x, y, z] = pos(a, i);
    assert.ok(Math.abs(Math.hypot(Math.hypot(-x, z) - 1, y) - 0.3) < 0.015);
  }
});

test('an open sheet keeps its outline', () => {
  const v = [], f = [], n = 30;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) v.push([i / n, 0, j / n]);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; f.push([a, a + n + 1, a + 1], [a + 1, a + n + 1, a + n + 2]); }
  const out = simplify(mesh(v, f, v.map(() => [0, 1, 0])), { triangles: 40 });
  assert.ok(triangles(out) <= 40);
  for (const k of [0, 2]) {
    const all = [...out.positions].filter((_, i) => i % 3 === k);
    assert.ok(Math.min(...all) < 1e-6 && Math.max(...all) > 1 - 1e-6);
  }
});

test('skin joints and weights are mixed as pairs', () => {
  const big = ball(4);
  big.joints = Uint16Array.from({ length: big.weights.length }, (_, i) => [0, 1, 0, 0][i % 4]);
  const out = simplify(big, { triangles: 500 });
  assert.equal(out.joints.length, out.weights.length);
  for (let i = 0; i < out.joints.length; i += 4) {
    let one = 0, sum = 0;
    for (let k = 0; k < 4; k++) { sum += out.weights[i + k]; if (out.joints[i + k] === 1) one += out.weights[i + k]; }
    const y = out.positions[(i / 4) * 3 + 1];
    assert.ok(Math.abs(sum - 1) < 1e-5);
    assert.ok(Math.abs(one - (1 - Math.min(1, Math.max(0, y + 0.5)))) < 0.1);
  }
});

test('about 200,000 to 20,000 in under 4 seconds', () => {
  const big = torus(500, 200);
  const t = performance.now();
  const out = simplify(big, { triangles: 20000 });
  const seconds = (performance.now() - t) / 1000;
  console.log(`# ${triangles(big)} -> ${triangles(out)} in ${seconds.toFixed(2)} s`);
  assert.ok(seconds < 4);
  assert.equal(openEdges(out), 0);
});
