// Regression tests for detailed 3D and farm review fixes.
// Run: node --test tests/review_fixes.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { buildEllipsoid } from "../detailed3d/mesh.mjs";
import { nearestFreeSpot, makeThing } from "../site/myfarm-store.js";
import { disposeLoaded, createPresetLoader, resizeViewer } from "../site/detailed-3d-controls.js";

test("ellipsoid UVs produce the correct negative tangent handedness", () => {
  const sphere = buildEllipsoid(0, 0, 0, 1, 1, 1, 8, 6);
  assert.ok(sphere.tan.some((v, i) => i % 4 === 3 && v === -1), "the handedness component is negative for mirrored UVs");
  assert.ok(sphere.tan.every((v, i) => i % 4 !== 3 || v === 1 || v === -1), "every tangent has a valid handedness");
});

test("nearest free farm spot checks every integer point in distance order", () => {
  const first = nearestFreeSpot([makeThing("barn", 0, 0)]);
  assert.equal(Math.hypot(...first), 28);
  assert.deepEqual(nearestFreeSpot([makeThing("barn", 0, 0), makeThing("well", 0, -28), makeThing("well", -28, 0), makeThing("well", 28, 0)]), [0, 28]);
});

function trackedModel() {
  const calls = [];
  const track = (name) => () => calls.push(name);
  const texture = { dispose: track("texture"), image: { close: track("close") } };
  const material = { dispose: track("material") };
  const mesh = { isMesh: true, geometry: { dispose: track("geometry") }, material };
  return { calls, group: { traverse: (fn) => fn(mesh) }, materials: [material], textures: [texture] };
}

test("viewer disposal frees geometry, material, texture and closes its image", () => {
  const model = trackedModel();
  disposeLoaded(model);
  assert.deepEqual(model.calls.sort(), ["close", "geometry", "material", "texture"]);
});

test("a late stale preset cannot replace the current one and its resources are freed", async () => {
  let releaseA;
  const waitA = new Promise((resolve) => { releaseA = resolve; });
  const modelA = trackedModel(), modelB = trackedModel();
  const items = [
    { id: "a", file: "a.glb", name: "A", triangles: 1 },
    { id: "b", file: "b.glb", name: "B", triangles: 2 },
  ];
  const applied = [];
  // Response byte lengths identify A and B without private loader state.
  let requests = 0;
  const controlled = createPresetLoader({
    manifest: { items }, viewer: { setModel: (model) => applied.push(model) },
    fetch: async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(++requests === 1 ? 8 : 16) }),
    decode: async (bytes) => {
      if (bytes.byteLength === 8) { await waitA; return modelA; }
      return modelB;
    },
  });
  const a = controlled.selectPreset("a");
  const b = controlled.selectPreset("b");
  await b;
  releaseA();
  await a;
  assert.deepEqual(applied, [modelB], "only B was installed");
  assert.deepEqual(modelA.calls.sort(), ["close", "geometry", "material", "texture"]);
  assert.deepEqual(modelB.calls, [], "B stays alive");
});

test("idle resize does nothing; changed size updates camera, canvas and dirty state", () => {
  let sizes = 0, projections = 0;
  const canvas = { width: 200, height: 100, clientWidth: 200, clientHeight: 100 };
  const renderer = { setSize: (w, h) => { sizes += 1; canvas.width = w; canvas.height = h; } };
  const camera = { aspect: 2, updateProjectionMatrix: () => { projections += 1; } };
  assert.deepEqual(resizeViewer({ canvas, renderer, camera, dpr: 1, dirty: false }), { changed: false, dirty: false });
  assert.equal(sizes + projections, 0);
  canvas.clientWidth = 300;
  assert.deepEqual(resizeViewer({ canvas, renderer, camera, dpr: 1, dirty: false }), { changed: true, dirty: true });
  assert.equal(sizes, 1);
  assert.equal(projections, 1);
  assert.equal(camera.aspect, 3);
});
