import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeCharts, plane } from '../site/smooth/charts.js';
import { ball, torus } from './smooth_meshes.mjs';

test('the two directions of a plane are square to its axis', () => {
  for (const axis of [[0, 1, 0], [1, 0, 0], [0.6, 0, 0.8]]) {
    const [a, b] = plane(axis);
    for (const [u, v] of [[a, b], [a, axis], [b, axis]]) assert.ok(Math.abs(u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) < 1e-9);
    assert.ok(Math.abs(Math.hypot(...a) - 1) < 1e-9 && Math.abs(Math.hypot(...b) - 1) < 1e-9);
  }
});

test('every triangle is in one chart that faces it, in few charts', () => {
  for (const m of [ball(3), torus()]) {
    const { chart, charts } = makeCharts(m.positions, m.indices);
    assert.equal(charts.reduce((s, c) => s + c.faces.length, 0), m.indices.length / 3);
    assert.ok(charts.length < 60, `${charts.length}`);
    charts.forEach((c, i) => c.faces.forEach((f) => assert.equal(chart[f], i)));
  }
});
