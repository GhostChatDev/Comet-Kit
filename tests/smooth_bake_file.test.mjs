import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toGlb } from '../site/smooth/file.js';
import { bake } from '../site/smooth/pictures.js';
import { read } from './smooth_bake_png.test.mjs';
import { ball } from './smooth_meshes.mjs';

const part = (name, level, r) => {
  const b = ball(level, r), count = b.positions.length / 3;
  const joints = new Uint16Array(count * 4), weights = new Float32Array(count * 4);
  for (let v = 0; v < count; v++) { joints.set([1, 0, 0, 0], v * 4); weights.set([1 / 3, 1 / 3, 1 / 3, 0], v * 4); }
  return { name, look: name === 'eyes' ? 'shiny' : 'skin', ...b, colours: new Float32Array(count * 3).fill(0.5), joints, weights };
};
const made = bake([part('body', 3, 1), part('eyes', 1, 0.2)], { body: { layers: ['scales'] } }, { size: 512 });
const bones = [{ name: 'hips', at: [0, 1, 0] }, { name: 'head', parent: 'hips', at: [0, 1.5, 0] }];

const open = (file) => {
  const view = new DataView(file.buffer, file.byteOffset);
  assert.equal(view.getUint32(0, true), 0x46546c67);
  assert.equal(view.getUint32(8, true), file.length);
  const long = view.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(file.subarray(20, 20 + long)));
  return { json, bin: file.subarray(28 + long) };
};

test('one skinned GLB with uv, tangents and two pictures where they are needed', async () => {
  const file = await toGlb(made, bones, { moves: [{ name: 'idle-loop', times: [0, 1], tracks: [{ bone: 'head', path: 'rotation', values: [0, 0, 0, 1, 0, 0, 0, 1] }] }] });
  const { json, bin } = open(file);
  const [body, eyes] = json.meshes[0].primitives;
  assert.deepEqual(Object.keys(body.attributes).sort(), ['JOINTS_0', 'NORMAL', 'POSITION', 'TANGENT', 'TEXCOORD_0', 'WEIGHTS_0']);
  assert.deepEqual(Object.keys(eyes.attributes).sort(), ['COLOR_0', 'JOINTS_0', 'NORMAL', 'POSITION', 'WEIGHTS_0']);
  const skin = json.materials[body.material];
  assert.equal(skin.normalTexture.index, 0);
  assert.equal(skin.pbrMetallicRoughness.baseColorTexture.index, 1);
  assert.equal(json.materials[eyes.material].normalTexture, undefined);
  assert.equal(json.images.length, 2);
  for (const image of json.images) {
    const v = json.bufferViews[image.bufferView];
    assert.equal(read(bin.subarray(v.byteOffset, v.byteOffset + v.byteLength)).width, 512);
  }
  for (const v of json.bufferViews) assert.equal(v.byteOffset % 4, 0);
  assert.equal(json.skins[0].joints.length, 2);
  assert.deepEqual(json.nodes[1].translation, [0, 0.5, 0]);
  assert.equal(json.animations[0].name, 'idle-loop');
  const weights = json.accessors[body.attributes.WEIGHTS_0], at = json.bufferViews[weights.bufferView].byteOffset;
  for (let v = 0; v < weights.count; v++) assert.equal(bin[at + v * 4] + bin[at + v * 4 + 1] + bin[at + v * 4 + 2] + bin[at + v * 4 + 3], 255);
  assert.ok(file.length < 700000, `${file.length}`);
  assert.deepEqual(await toGlb(made, bones), await toGlb(made, bones));
});
