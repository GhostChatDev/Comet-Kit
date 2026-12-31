import { test } from 'node:test';
import assert from 'node:assert/strict';
import { presence, layStamps, stampGrid } from '../site/smooth/stamps.js';
import { ball } from './smooth_meshes.mjs';

const b = () => ball(4);
const gap = (a, c) => Math.hypot(a.p[0] - c.p[0], a.p[1] - c.p[1], a.p[2] - c.p[2]);

test('stamps are spread evenly, lie along the surface and are the same every time', () => {
  const list = layStamps(b(), { spacing: 0.15, flow: [0, -1, 0], seed: 3 });
  assert.ok(list.length > 300 && list.length < 900, `${list.length}`);
  for (const s of list) {
    assert.ok(Math.abs(s.f[0] * s.n[0] + s.f[1] * s.n[1] + s.f[2] * s.n[2]) < 1e-6);
    assert.ok(Math.abs(Math.hypot(...s.s) - 1) < 1e-6);
  }
  for (let i = 0; i < list.length; i += 17) {
    const near = Math.min(...list.filter((o) => o !== list[i]).map((o) => gap(o, list[i])));
    assert.ok(near > 0.11 && near < 0.3, `${near}`);
  }
  assert.deepEqual(layStamps(b(), { spacing: 0.15, seed: 3 }), list);
  for (let i = 1; i < list.length; i++) assert.ok(list[i].order <= list[i - 1].order, 'downstream ones first');
});

test('clear balls and `where` keep stamps away', () => {
  assert.equal(presence([0, 0, 0], [0, 0, 1], null, [{ at: [0, 0, 0], r: 0.2 }]), 0);
  assert.equal(presence([1, 0, 0], [0, 0, 1], null, [{ at: [0, 0, 0], r: 0.2 }]), 1);
  const list = layStamps(b(), { spacing: 0.15, where: (p) => (p[1] > 0 ? 1 : 0), clear: [{ at: [0, 1, 0], r: 0.3 }] });
  assert.ok(list.length > 50);
  for (const s of list) assert.ok(s.p[1] > 0 && Math.hypot(s.p[0], s.p[1] - 1, s.p[2]) > 0.3);
});

test('the grid finds every stamp that reaches a point', () => {
  const list = layStamps(b(), { spacing: 0.2 }), find = stampGrid(list, 1.5);
  for (const at of list.filter((_, i) => i % 9 === 0)) {
    const found = new Set(find(...at.p));
    for (const s of list) if (gap(s, at) < s.size * 1.5) assert.ok(found.has(s));
  }
  assert.equal(find(9, 9, 9).length, 0);
});
