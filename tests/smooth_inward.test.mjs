// No triangle may face into the solid. Winding number: just behind a face one must be inside.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { makeMeshes } from "../site/smooth/skin.js";
import { inward, turnedVolume } from "./smooth_inward.mjs";

const sheet = (points, more = {}) => ({ smooth: 1, meshes: { b: { swept: true } }, parts: [{ id: "s", mesh: "b", shape: "sheet", points, thick: 0.04, colour: "#112233", ...more }] });
const OUTLINES = {
  L: [sheet([[0, 0, 0], [1, 0, 0], [1, 0.2, 0], [0.2, 0.2, 0], [0.2, 1, 0], [0, 1, 0]])],
  U: [sheet([[0, 0, 0], [1, 0, 0], [1, 1, 0], [0.8, 1, 0], [0.8, 0.2, 0], [0.2, 0.2, 0], [0.2, 1, 0], [0, 1, 0]])],
  dents: [sheet([[0, 1, 0], [0.9, 1.6, 0], [0.8, 0.7, 0], [0.3, 0.6, 0]], { dents: 0.15 })],
};

for (const [name, [recipe]] of Object.entries(OUTLINES)) {
  test(`${name}: a notched swept sheet faces outward everywhere`, () => {
    const mesh = makeMeshes(recipe).meshes[0];
    assert.equal(inward(mesh), 0);
    assert.ok(turnedVolume(mesh) > 0);
  });
}

test("the knight's belt, a thin shell, has almost no turned triangle", () => {
  const recipe = JSON.parse(fs.readFileSync(new URL("../site/smooth/samples/knight.json", import.meta.url), "utf8"));
  const armour = makeMeshes(recipe).meshes.find((m) => m.name === "armour");
  assert.ok(inward(armour) <= 2, `${inward(armour)} of ${armour.indices.length / 3}`);
});
