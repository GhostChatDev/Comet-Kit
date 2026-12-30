// The triangles serve the form: close to the exact field, and a smooth outline on the head.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { makeMeshes } from "../site/smooth/skin.js";
import { makeField } from "../site/smooth/field.js";
import { expandFace } from "../site/smooth/eyes.js";
import { strayOf, outlineTurns } from "./smooth_outline.mjs";

const load = (name) => JSON.parse(fs.readFileSync(new URL(`../site/smooth/samples/${name}.json`, import.meta.url), "utf8"));

// The smooth top of each head, as a window [x0, y0, x1, y1] seen from the front.
const TOP = { dragon: [-0.3, 2.1, 0.3, 2.5], cat: [-0.22, 1.8, 0.22, 2.15], knight: [-0.36, 1.95, 0.36, 2.3] };

for (const name of ["dragon", "cat", "knight"]) {
  test(`${name}: the mesh stays on the field, and the head's outline has no corner`, () => {
    const recipe = load(name), made = makeMeshes(recipe, { triangles: 20000 });
    const field = makeField(expandFace(recipe).recipe);
    const skull = name === "knight" ? "helmet" : "body";
    const mesh = made.meshes.find((m) => m.name === skull);
    const stray = strayOf(mesh, field.mesh(skull).distance);
    assert.ok(stray < 0.0015, `${stray}`);
    // The smooth top of the head between the ears: no corner there.
    const turns = outlineTurns(mesh, TOP[name]);
    assert.ok(turns.length > 10, `${turns.length} edges`);
    assert.ok(Math.max(...turns) < 6, `${Math.max(...turns).toFixed(1)} degrees`);
  });
}
