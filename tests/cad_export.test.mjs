import test from "node:test";
import assert from "node:assert/strict";
import { loadManifold } from "../cad/shapes.mjs";
import { buildParts } from "../cad/build.mjs";
import { toStl, readStl } from "../cad/stl.mjs";
import { toGlb, readGlb, colourFactor } from "../cad/glb.mjs";
import { checkPrint } from "../cad/check.mjs";

export const SHED = {
  name: "shed", size: [24, 20, 22],
  palette: { red: "#b5402f", slate: "#4d5866", cream: "#ede0c4" },
  parts: [
    { name: "wall", shape: "box", at: [3, 3, 0], size: [18, 14, 10], colour: "red", noise: 0.05 },
    { name: "roof", shape: "gable", along: "y", at: [1, 1, 10], size: [22, 18, 10], colour: "slate" },
    { name: "doorway", shape: "box", at: [9, 15, 0], size: [6, 2, 8], cut: true },
    { name: "door", shape: "box", at: [9, 15, 0], size: [6, 1, 8], colour: "cream" },
  ],
};

function watertightReport(tris) {
  const key = (p) => p.map((v) => Math.round(v * 1e4)).join(",");
  const directed = new Map();
  for (const tri of tris) {
    for (let i = 0; i < 3; i += 1) {
      const a = key(tri[i]), b = key(tri[(i + 1) % 3]);
      directed.set(`${a}>${b}`, (directed.get(`${a}>${b}`) || 0) + 1);
    }
  }
  let unpaired = 0;
  for (const [k, count] of directed) {
    const [a, b] = k.split(">");
    unpaired += Math.abs(count - (directed.get(`${b}>${a}`) || 0));
  }
  return { unpaired };
}

test("shed 8 cm: binary STL read back has exact size and has no holes", async () => {
  const M = await loadManifold();
  const parts = buildParts(M, SHED);
  const { bytes, sizeMm } = toStl(M, parts, { heightCm: 8 });
  assert.equal(bytes.byteLength % 50, 84 % 50); // valid binary STL framing
  const tris = readStl(bytes);
  assert.equal(bytes.byteLength, 84 + tris.length * 50);
  const xs = tris.flat(2).map((_, i) => tris.flat().map((p) => p[i])).slice(0, 3);
  for (let axis = 0; axis < 3; axis += 1) {
    const vals = tris.flat().map((p) => p[axis]);
    const span = Math.max(...vals) - Math.min(...vals);
    assert.ok(Math.abs(span - sizeMm[axis]) < 1e-3, `axis ${axis} span ${span} != ${sizeMm[axis]}`);
  }
  assert.ok(Math.abs(Math.max(...tris.flat().map((p) => p[2])) - 80) < 1e-3, "STL height is 80 mm (8 cm)");
  assert.deepEqual(sizeMm.map((v) => +v.toFixed(3)), [88, 72, 80]);
  assert.equal(watertightReport(tris).unpaired, 0, "every directed edge has an opposite partner (watertight)");
  for (const p of parts) p.solid.delete();
});

test("shed 8 cm: GLB read back has part names, colours and y-up height in metres", async () => {
  const M = await loadManifold();
  const parts = buildParts(M, SHED);
  const bytes = toGlb(parts, { palette: SHED.palette, heightCm: 8 });
  assert.equal(Buffer.from(bytes).toString("utf8", 0, 4), "glTF");
  const read = readGlb(bytes);
  assert.deepEqual(read.nodes.map((n) => n.name), ["wall", "roof", "door"]);
  read.nodes.forEach((node, i) => {
    const want = colourFactor(SHED.parts[[0, 1, 3][i]].colour, SHED.palette);
    node.colour.forEach((c, k) => assert.ok(Math.abs(c - want[k]) < 1e-6));
  });
  // y-up: GLB's 2nd component (index 1) is height = 0.08 m; length 0.088 m sits on x, width 0.072 on z.
  assert.ok(Math.abs(read.sizeMeters[1] - 0.08) < 1e-6, `y height ${read.sizeMeters[1]} m`);
  assert.ok(Math.abs(read.sizeMeters[0] - 0.088) < 1e-6 && Math.abs(read.sizeMeters[2] - 0.072) < 1e-6);
  for (const p of parts) p.solid.delete();
});

test("checkPrint: good shed reports size in cm and no problems", async () => {
  const M = await loadManifold();
  const parts = buildParts(M, SHED);
  const r = checkPrint(M, parts, { heightCm: 8 });
  assert.deepEqual(r.problems, []);
  assert.equal(r.sizeText, "Finished size: 8.8 x 7.2 x 8 cm (width x length x height).");
  for (const p of parts) p.solid.delete();
});

test("checkPrint: floating roof says it doesn't touch the walls", async () => {
  const M = await loadManifold();
  const r2 = structuredClone(SHED);
  r2.parts[1].at = [1, 1, 25];
  const parts = buildParts(M, r2);
  const { problems } = checkPrint(M, parts, { heightCm: 8 });
  assert.ok(problems.some((s) => s.includes("The roof doesn't touch the walls")), problems.join(" | "));
  for (const p of parts) p.solid.delete();
});

test("checkPrint: 0.6 mm wall warns it will break when printed", async () => {
  const M = await loadManifold();
  // Height 20 units = 12 cm -> 1 unit = 6 mm; thickness 0.1 unit = 0.6 mm.
  const thin = { name: "thin", size: [20, 20, 20], parts: [{ name: "wall", shape: "box", at: [2, 2, 0], size: [16, 0.1, 20], colour: "red" }] };
  const parts = buildParts(M, thin);
  const { problems } = checkPrint(M, parts, { heightCm: 12 });
  assert.ok(problems.some((s) => s.includes("only 0.6 mm thick, it will break when printed")), problems.join(" | "));
  for (const p of parts) p.solid.delete();
});
