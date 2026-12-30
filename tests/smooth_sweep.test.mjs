// Parts of a "swept" mesh are built from their own lines and outlines: clean rims, true tapers.
import test from "node:test";
import assert from "node:assert/strict";
import { checkRecipe } from "../site/smooth/rules.js";
import { makeMeshes } from "../site/smooth/skin.js";
import { sweep } from "../site/smooth/sweep.js";
import { small, openEdges, pieces, volume } from "./smooth_helpers.mjs";

const SHAPES = {
  tube: { shape: "curve", points: [[0, 1.4, 0], [0.3, 1.6, 0], [0.6, 1.4, 0]], r: [0.05, 0.03, 0.002] },
  rod: { shape: "limb", from: [0, 1.5, 0], to: [0.5, 1.8, 0], r: [0.06, 0.02] },
  spike: { shape: "cone", from: [0, 1.5, 0], to: [0, 1.8, 0], r: 0.08 },
  band: { shape: "ring", at: [0, 1.5, 0], r: [0.3, 0.03], flat: 0.4 },
  loop: { shape: "curve", points: [[0.3, 1.5, 0], [0, 1.5, 0.3], [-0.3, 1.5, 0], [0, 1.5, -0.3]], r: [0.03, 0.03, 0.03, 0.03], loop: true },
  wing: { shape: "sheet", points: [[0, 1, -0.5], [0.9, 1.6, -0.5], [0.8, 0.7, -0.5], [0.3, 0.6, -0.5]], thick: 0.04, dents: 0.15, inner: "light" },
  cape: { shape: "sheet", points: [[-0.3, 1.2, -0.3], [0.3, 1.2, -0.3], [0.45, 0.3, -0.4], [-0.45, 0.3, -0.4]], thick: 0.04, folds: [0.06, 3], bevel: 0.2 },
  lid: { shape: "lid", at: [0, 1.5, 0], size: [0.2, 0.24, 0.18], thick: 0.02, open: 20, inner: "light" },
};
const swept = (part) => {
  const r = small();
  r.meshes = { extra: { swept: true } };
  r.parts.push({ id: "extra", mesh: "extra", colour: "skin", bone: "hips", ...part });
  return r;
};

for (const [name, part] of Object.entries(SHAPES)) {
  test(`${name}: a closed, outward, clean surface`, () => {
    const r = swept(part);
    assert.deepEqual(checkRecipe(r), []);
    const mesh = makeMeshes(r, { triangles: 20000 }).meshes.find((m) => m.name === "extra");
    assert.equal(openEdges(mesh.indices), 0);
    assert.ok(volume(mesh) > 0);
    assert.equal(pieces(mesh.indices, mesh.positions.length / 3).length, 1);
    assert.ok([mesh.positions, mesh.normals, mesh.colours].every((l) => l.every(Number.isFinite)));
  });
}

test("a swept line ends as thin as it says, and a mirrored one has two sides", () => {
  const r = swept({ ...SHAPES.tube, mirror: true });
  const mesh = makeMeshes(r).meshes.find((m) => m.name === "extra");
  assert.equal(pieces(mesh.indices, mesh.positions.length / 3).length, 2);
  let far = 0;
  for (let v = 0; v < mesh.positions.length; v += 3) far = Math.max(far, mesh.positions[v]);
  assert.ok(far > 0.59 && far < 0.61, `${far}`);
  assert.ok(volume(mesh) > 0);
});

test("the looks fur and metal are known", () => {
  for (const look of ["fur", "metal"]) assert.deepEqual(checkRecipe({ ...small(), meshes: { body: { look } } }), []);
});

test("a lid belongs in a swept mesh", () => {
  const r = small();
  r.parts.push({ id: "lid", mesh: "body", colour: "skin", ...SHAPES.lid });
  assert.match(checkRecipe(r).join(" "), /swept/);
});

// A flat band laid on a surface must not twist when the surface's slope jumps (at a cut edge).
test("a flat band stays level over a surface whose slope jumps", () => {
  const part = { shape: "curve", points: [[-0.4, 1, 0], [-0.13, 1, 0], [0.13, 1, 0], [0.4, 1, 0]], r: [0.04, 0.04, 0.04, 0.04], flat: 0.4 };
  let n = 0;
  const jumpy = () => { n += 1; return n % 2 ? [0, 0.64, 0.77] : [0, -0.64, 0.77]; };
  const { positions } = sweep(part, jumpy);
  const sides = 6, tips = [];
  for (let ring = 2; ring < 14; ring += 1) {
    const a = ring * sides, up = [0, 1, 2].map((i) => positions[(a + 1) * 3 + i] + positions[(a + 2) * 3 + i] - positions[(a + 4) * 3 + i] - positions[(a + 5) * 3 + i]);
    tips.push(Math.atan2(up[2], up[1]));
  }
  const turn = Math.max(...tips.slice(1).map((t, i) => Math.abs(t - tips[i])));
  assert.ok(turn < 0.3, `${turn}`);
});
