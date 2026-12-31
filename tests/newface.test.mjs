// The New face data: a whole GLB with skin, hair and eyes, and triangles that point at real points.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const file = readFileSync(new URL("../site/assets/newface/head.glb", import.meta.url));

test("new face: skin, hair and eyes are whole meshes", () => {
  assert.equal(file.toString("ascii", 0, 4), "glTF");
  assert.equal(file.readUInt32LE(8), file.length);
  const length = file.readUInt32LE(12), start = 28 + length;
  const doc = JSON.parse(file.toString("utf8", 20, 20 + length));
  assert.deepEqual(doc.meshes.map((m) => m.name), ["skin", "hair", "eyes"]);
  for (const { name, primitives: [p] } of doc.meshes) {
    const points = doc.accessors[p.attributes.POSITION].count, index = doc.accessors[p.indices];
    for (const id of Object.values(p.attributes)) assert.equal(doc.accessors[id].count, points, name);
    assert.equal(index.count % 3, 0, name);
    const from = start + doc.bufferViews[index.bufferView].byteOffset;
    for (let i = 0; i < index.count; i += 1) assert.ok(file.readUInt32LE(from + i * 4) < points, name);
  }
});
