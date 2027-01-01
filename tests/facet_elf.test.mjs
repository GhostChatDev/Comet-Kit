// The elf ranger and the woman's body she is made from.
import test from "node:test";
import assert from "node:assert/strict";
import { build, fileOf, bonesOf } from "../site/facet/hero.js";
import { planes } from "../site/facet/glow.js";
import { elf, palette } from "../site/facet/elf.js";
import { bodyW, WOMAN } from "../site/facet/heroine-body.js";
import { headW } from "../site/facet/heroine-head.js";

const names = new Set(bonesOf(WOMAN).map((b) => b.name));
const sound = ({ mesh }) => {
  assert.ok(mesh.positions.every(Number.isFinite) && mesh.normals.every(Number.isFinite), "a number is missing");
  for (const own of mesh.weights) { assert.ok(Math.abs(own.reduce((s, [, k]) => s + k, 0) - 1) < 1e-6, "shares do not add up to one"); for (const [b, k] of own) assert.ok(names.has(b) && k >= 0, `bone ${b} ${k}`); }
  let low = Infinity; for (let i = 1; i < mesh.positions.length; i += 3) low = Math.min(low, mesh.positions[i]);
  assert.ok(Math.abs(low) < 0.005, `lowest point ${low}`);
};

test("the elf is whole, light and stands on the ground, with the bow on her back, in her hand or left at home", async () => {
  for (const bow of ["back", "hand", false]) {
    const made = build(elf({ bow })); sound(made);
    assert.ok(made.report.triangles >= 2000 && made.report.triangles <= 5000, `${made.report.triangles} triangles`);
    assert.ok((await fileOf(made, "elf")).length < 1e6);
  }
});

test("every colour of the elf is named in her palette, twelve at most, and each is used", () => {
  const used = new Set(elf().pieces.flatMap((p) => p.faces.map((f) => f.c)));
  assert.deepEqual([...used].sort(), Object.keys(palette).sort());
  assert.ok(Object.keys(palette).length <= 12);
});

test("the bare woman is about seven and a half heads high and has few planes", () => {
  const pieces = [...bodyW(WOMAN), ...headW(WOMAN.head)], made = build({ frame: WOMAN, pieces, palette }); sound(made);
  assert.ok(planes(pieces).length <= 1000, `${planes(pieces).length} triangles`);
  const { at, high } = WOMAN.head; assert.ok(Math.abs((at[1] + high) / high - 7.5) < 0.1);
});
