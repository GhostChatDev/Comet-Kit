// Shared by the kit tests: is a made character sound, on the ground, and does every piece fit.
import assert from "node:assert/strict";
import { checkRecipe } from "../site/smooth/rules.js";
import { makeMeshes } from "../site/smooth/skin.js";
import { makeField } from "../site/smooth/field.js";
import { openEdges } from "./smooth_helpers.mjs";

/** The connected pieces of a mesh, each as a list of vertex numbers. */
function islands({ positions, indices }) {
  const parent = Int32Array.from({ length: positions.length / 3 }, (_, i) => i);
  const find = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  for (let t = 0; t < indices.length; t += 3) {
    parent[find(indices[t + 1])] = find(indices[t]);
    parent[find(indices[t + 2])] = find(indices[t]);
  }
  const out = new Map();
  for (const v of new Set(indices)) out.set(find(v), [...(out.get(find(v)) || []), v]);
  return [...out.values()];
}

/** Nothing floats: every piece reaches the body, straight or over other pieces. Nothing is sunk. */
export function fitFaults(recipe, made) {
  const body = makeField(recipe).mesh("body").distance;
  // What floats on purpose (a sword beside a ghost) must instead be clear of the body.
  const adrift = made.meshes.filter((m) => m.name.endsWith(" afloat")).filter((m) => {
    for (let v = 0; v < m.positions.length; v += 3) if (body(m.positions[v], m.positions[v + 1], m.positions[v + 2]) < 0.03) return true;
    return false;
  }).map((m) => `${m.name} should float clear of the body`);
  const pieces = made.meshes.filter((m) => m.name !== "body" && !/eyes|lids| afloat$/.test(m.name))
    .flatMap((mesh) => islands(mesh).map((list) => ({ name: mesh.name, points: list.map((v) => Array.from(mesh.positions.subarray(v * 3, v * 3 + 3))) })));
  for (const p of pieces) {
    p.gap = Math.min(...p.points.map((q) => body(...q)));
    p.out = p.points.filter((q) => body(...q) > -0.005).length / p.points.length;
    p.box = [0, 1, 2, 3, 4, 5].map((i) => (i < 3 ? Math.min : Math.max)(...p.points.map((q) => q[i % 3])));
  }
  const near = (a, b) => [0, 1, 2].every((i) => a.box[i] - 0.09 <= b.box[i + 3] && b.box[i] - 0.09 <= a.box[i + 3])
    && a.points.some((q) => b.points.some((s) => Math.hypot(q[0] - s[0], q[1] - s[1], q[2] - s[2]) < 0.09));
  const held = new Set(pieces.filter((p) => p.gap < 0.045));
  for (let grew = true; grew;) {
    grew = false;
    for (const p of pieces) if (!held.has(p) && [...held].some((h) => near(p, h))) { held.add(p); grew = true; }
  }
  return [
    ...adrift,
    ...pieces.filter((p) => !held.has(p)).map((p) => `${p.name} floats ${p.gap.toFixed(3)} off the body`),
    ...pieces.filter((p) => p.out < 0.12).map((p) => `${p.name} is sunk: only ${(p.out * 100).toFixed(0)}% shows`),
  ];
}

/** Everything a made character is, as one string. */
export const bytes = (made) => made.meshes
  .map((m) => [m.positions, m.normals, m.indices, m.colours, m.weights].map((a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString("base64")).join()).join();

/** Makes it at the game size and checks all that must hold. */
export function assertSound(recipe, label) {
  assert.deepEqual(checkRecipe(recipe), [], label);
  const made = makeMeshes(recipe, { triangles: 20000 });
  assert.ok(made.triangles <= 20000, `${label}: ${made.triangles} triangles`);
  let low = Infinity;
  for (const mesh of made.meshes) {
    assert.equal(openEdges(mesh.indices), 0, `${label}: ${mesh.name} is open`);
    assert.ok(mesh.positions.every(Number.isFinite) && mesh.normals.every(Number.isFinite), `${label}: ${mesh.name}`);
    for (let v = 1; v < mesh.positions.length; v += 3) low = Math.min(low, mesh.positions[v]);
  }
  assert.ok(Math.abs(low) <= 0.015, `${label}: lowest point ${low}`);
  assert.deepEqual(fitFaults(recipe, made), [], label);
  return made;
}
