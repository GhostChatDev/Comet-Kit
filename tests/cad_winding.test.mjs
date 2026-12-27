import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "../site/vendor/three/three.bundle.min.js";
import { loadManifold } from "../cad/shapes.mjs";
import { buildParts } from "../cad/build.mjs";
import { toGlb, readGlb } from "../cad/glb.mjs";
import { partGeometry } from "../site/three-scene.mjs";

// Signed volume of a closed triangle mesh; outward winding gives a positive number.
function signedVolume(pts, indices) {
  let vol = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const a = pts[indices[i]], b = pts[indices[i + 1]], c = pts[indices[i + 2]];
    vol += (a[0] * (b[1] * c[2] - b[2] * c[1])
      - a[1] * (b[0] * c[2] - b[2] * c[0])
      + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  return vol;
}

const MODELS = {
  shed: {
    name: "shed", size: [24, 20, 22],
    palette: { red: "#b5402f", slate: "#4d5866", cream: "#ede0c4" },
    parts: [
      { name: "wall", shape: "box", at: [3, 3, 0], size: [18, 14, 10], colour: "red", round: 1 },
      { name: "roof", shape: "gable", along: "y", at: [1, 1, 10], size: [22, 18, 10], colour: "slate" },
      { name: "doorway", shape: "box", at: [9, 15, 0], size: [6, 2, 8], cut: true },
      { name: "door", shape: "box", at: [9, 15, 0], size: [6, 1, 8], colour: "cream" },
    ],
  },
  noseAndFlag: {
    name: "nose_flag", size: [20, 20, 20],
    palette: { red: "#b5402f", blue: "#3f6fa8" },
    parts: [
      { name: "body", shape: "sphere", at: [4, 4, 4], size: [12, 12, 12], colour: "blue" },
      { name: "nose", shape: "box", at: [9, 15, 9], size: [2, 4, 2], colour: "red" },
      { name: "flag", shape: "box", at: [15, 8, 12], size: [4, 1, 5], colour: "red" },
    ],
  },
};

for (const [label, recipe] of Object.entries(MODELS)) {
  test(`${label}: every part in the exported GLB has positive signed volume`, async () => {
    const M = await loadManifold();
    const parts = buildParts(M, recipe);
    const bytes = toGlb(parts, { palette: recipe.palette, heightCm: 8 });
    const read = readGlb(bytes);
    assert.equal(read.nodes.length, parts.length);
    for (const node of read.nodes) {
      const vol = signedVolume(node.pts, node.indices);
      assert.ok(vol > 0, `GLB part ${node.name} signed volume ${vol} must be > 0`);
    }
    for (const p of parts) p.solid.delete();
  });

  test(`${label}: every part in the page's 3D geometry has positive signed volume`, async () => {
    const M = await loadManifold();
    const parts = buildParts(M, recipe);
    for (const part of parts) {
      const g = partGeometry(THREE, part);
      const pos = g.attributes.position.array;
      const pts = [];
      for (let i = 0; i < pos.length; i += 3) pts.push([pos[i], pos[i + 1], pos[i + 2]]);
      const indices = Array.from({ length: pts.length }, (_, i) => i);
      const vol = signedVolume(pts, indices);
      assert.ok(vol > 0, `page geometry part ${part.name} signed volume ${vol} must be > 0`);
      g.dispose();
      part.solid.delete();
    }
  });
}
