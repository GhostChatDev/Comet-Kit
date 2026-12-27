import test from "node:test";
import assert from "node:assert/strict";
import { loadManifold } from "../cad/shapes.mjs";
import { buildParts } from "../cad/build.mjs";
import { toStl, readStl } from "../cad/stl.mjs";
import { toGlb, readGlb } from "../cad/glb.mjs";

// A house with a nose at the front (high y) and a flag on the right (high x, also high y so we see side too).
const HOUSE = {
  name: "house", size: [20, 20, 20],
  parts: [
    { name: "body", shape: "box", at: [2, 2, 0], size: [16, 16, 10], colour: "red" },
    { name: "nose", shape: "box", at: [9, 18, 4], size: [2, 2, 2], colour: "pink" },
    { name: "flag", shape: "box", at: [18, 4, 12], size: [2, 2, 8], colour: "blue" },
  ],
};

test("STL and GLB share handedness: nose at front and flag on the right stay matched", async () => {
  const M = await loadManifold();
  const parts = buildParts(M, HOUSE);
  const stl = readStl(toStl(M, parts, { heightCm: 20 }).bytes);
  const stlMinY = Math.min(...stl.flat().map((p) => p[1]));
  // Low z in STL = ground to z < 7 mm (house body is 10 high = 20 mm here? height 20 cm -> scale 10 mm/unit, body 100 mm, nose z 4..6 -> 40..60 mm).
  // Compare a triangle on the nose's front face (highest |y| extent away from body): find vertices near nose x and z.
  const noseFront = stl.filter((t) => t.every((p) => p[0] >= 85 && p[0] <= 115 && p[2] >= 35 && p[2] <= 65));
  const bodyYs = noseStlYRange(noseFront);
  function noseStlYRange(tris) { return tris.map((t) => t.map((p) => p[1])).flat(); }
  assert.ok(bodyYs.length > 0 && Math.min(...bodyYs) - stlMinY < 1e-3, "nose reaches the front (min y) face of the STL");

  const glb = readGlb(toGlb(parts, { heightCm: 20 }));
  const body = glb.nodes.find((n) => n.name === "body");
  const flag = glb.nodes.find((n) => n.name === "flag");
  const nose = glb.nodes.find((n) => n.name === "nose");
  assert.ok((flag.bounds.min[0] + flag.bounds.max[0]) / 2 > body.bounds.max[0], "flag stays on +x (right) of body in GLB");
  // Front of the house is high recipe y -> high GLB z (y-up, front = +z).
  assert.ok(nose.bounds.max[2] > body.bounds.max[2], "nose is at the front (+z) of the body in GLB");
  assert.ok(flag.bounds.max[1] > body.bounds.max[1], "flag is above the body in GLB (y up)");
  for (const p of parts) p.solid.delete();
});

test("glb.mjs works in a browser with no Buffer global", async () => {
  const M = await loadManifold();
  const parts = buildParts(M, HOUSE);
  const saved = globalThis.Buffer;
  try {
    globalThis.Buffer = undefined;
    const bytes = toGlb(parts, { heightCm: 20 });
    const back = readGlb(bytes);
    assert.equal(back.nodes.length, 3);
  } finally {
    globalThis.Buffer = saved;
    for (const p of parts) p.solid.delete();
  }
});
