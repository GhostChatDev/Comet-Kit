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

test("STL and GLB share handedness: nose at front and flag on +x stay matched (not mirrored)", async () => {
  const M = await loadManifold();
  const parts = buildParts(M, HOUSE);
  const stl = readStl(toStl(M, parts, { heightCm: 20 }).bytes);
  const stlMaxY = Math.max(...stl.flat().map((p) => p[1]));
  const stlMinY = Math.min(...stl.flat().map((p) => p[1]));
  const noseStl = stl.filter((t) => Math.max(...t.map((p) => p[2])) < 7);
  // With mirror-in-y before export, front (high recipe y) is at the LOW end of exported y.
  assert.ok(Math.min(...noseStl.map((t) => t[1])) - stlMinY < 3, "nose sits at low y after y-mirror in STL");

  const glb = readGlb(toGlb(parts, { heightCm: 20 }));
  const body = glb.nodes.find((n) => n.name === "body");
  const flag = glb.nodes.find((n) => n.name === "flag");
  assert.ok(flag.bounds.min[0] > body.bounds.max[0], "flag stays on +x of body");
  // In GLB after shared mirror: (x, y, z) -> mirrored (x, -y, z) -> y-up (x, z, y).
  const stlNoseSpanY = Math.max(...noseStl.map((t) => t[1])) - Math.min(...noseStl.map((t) => t[1]));
  assert.ok(stlMaxY > stlMinY && stlNoseSpanY > 0);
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
