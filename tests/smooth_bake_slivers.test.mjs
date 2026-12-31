import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeCharts } from '../site/smooth/charts.js';
import { ball, mesh } from './smooth_meshes.mjs';

test('slivers thinner than a hair do not each become their own chart', () => {
  const b = ball(4), v = [], f = [...b.indices];
  for (let i = 0; i < b.positions.length; i += 3) v.push([...b.positions.slice(i, i + 3)]);
  const plain = makeCharts(b.positions, b.indices).charts.length;
  // Every seventh triangle gets a tiny folded flap on one edge, as sharp paint leaves them.
  const out = [];
  for (let t = 0; t < f.length; t += 3) {
    const [a, c, d] = [f[t], f[t + 1], f[t + 2]];
    if (t % 21) { out.push(a, c, d); continue; }
    const m = v.length;
    v.push(v[a].map((x, k) => ((x + v[c][k]) / 2) * 1.0004));
    out.push(a, m, d, m, c, d, a, c, m);
  }
  const m = mesh(v, [], []), charts = makeCharts(m.positions, Uint32Array.from(out)).charts.length;
  assert.ok(charts <= plain + 3, `${charts} against ${plain}`);
});
