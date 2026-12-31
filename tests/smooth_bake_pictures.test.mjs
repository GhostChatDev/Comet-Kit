import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bake } from '../site/smooth/pictures.js';
import { ball, openEdges, triangles } from './smooth_meshes.mjs';

const made = () => {
  const b = ball(3);
  return [{ name: 'body', look: 'skin', ...b, colours: new Float32Array(b.positions.length).fill(0.5) },
    { name: 'eyes', look: 'shiny', ...ball(1, 0.2), colours: new Float32Array(ball(1).positions.length).fill(1) }];
};

import { seams } from "./smooth_seams.mjs";

const out = bake(made(), { body: { layers: ['scales'], roughness: 0.4, paints: [{ distance: (x, y, z) => Math.hypot(x, y, z - 1) - 0.5, colour: [1, 0, 0], soft: 0.004 }] } }, { size: 512 });

test('only dressed meshes get pictures; the rest are left as they were', () => {
  const [body, eyes] = out.meshes;
  assert.equal(triangles(body), triangles(ball(3)));
  assert.equal(body.uv.length / 2, body.positions.length / 3);
  assert.equal(body.tangents.length / 4, body.positions.length / 3);
  assert.equal(body.material.textured, true);
  assert.equal(body.material.roughness, 0.4);
  assert.equal(eyes.uv, undefined);
  assert.equal(eyes.material.textured, false);
  assert.equal(out.size, 512);
  assert.equal(out.normal.length, 512 * 512 * 3);
  assert.equal(out.colour.length, 512 * 512 * 3);
  assert.ok(out.charts < 40, `${out.charts} charts`);
  assert.equal(openEdges(ball(3)), 0);
});

test('both sides of a chart border give the same light', () => {
  const angles = seams(out.meshes[0], out.normal, 512);
  const at = (q) => angles[Math.floor(q * (angles.length - 1))];
  assert.ok(angles.length > 100);
  assert.ok(at(0.5) < 3, `median ${at(0.5)}`);
  assert.ok(angles.filter((a) => a > 10).length < angles.length * 0.03, `95% ${at(0.95)}`);
});

test('sharp paint is sharp in the colour picture, and the picture is the same each time', () => {
  const [body] = out.meshes;
  const at = (z) => {
    let best = 0, gap = 9;
    for (let v = 0; v < body.positions.length / 3; v++) {
      const d = Math.abs(body.positions[v * 3 + 2] - z) + Math.abs(body.positions[v * 3 + 1]);
      if (d < gap) { gap = d; best = v; }
    }
    const i = (Math.floor(body.uv[best * 2 + 1] * 512) * 512 + Math.floor(body.uv[best * 2] * 512)) * 3;
    return out.colour.slice(i, i + 3);
  };
  assert.ok(at(1)[0] > at(1)[1] * 2, `red inside ${at(1)}`);
  assert.ok(Math.abs(at(-1)[0] - at(-1)[1]) < 4, `grey outside ${at(-1)}`);
  const again = bake(made(), { body: { layers: [] } }, { size: 512 }), twice = bake(made(), { body: { layers: [] } }, { size: 512 });
  assert.deepEqual(again.normal, twice.normal);
  assert.ok(again.normal.every((v, i) => v === (i % 3 === 2 ? 255 : 128)), 'no pattern: flat blue');
});

test('a layer can ask for finer texels than its size with `grain`', async () => {
  const size = async (more) => (await bake(made(), { body: { layers: [{ name: 'scales', size: 0.11, ...more }] } })).size;
  assert.ok(await size({ grain: 0.05 }) > await size({}));
});

test('two meshes with one name are refused, and an empty mesh is left alone', () => {
  assert.throws(() => bake([made()[0], made()[0]], { body: {} }, { size: 512 }), /name/);
  const empty = { name: 'none', look: 'skin', positions: new Float32Array(0), normals: new Float32Array(0), colours: new Float32Array(0), indices: new Uint32Array(0) };
  const out = bake([...made(), empty], { body: {}, none: {} }, { size: 512 });
  assert.equal(out.meshes.length, 3);
  assert.equal(out.meshes[2].indices.length, 0);
});
