// The low-poly people: every one of the library builds, stands on the floor and hangs on its bones;
// words change the right thing; the GLB has the skin and the moves.
import test from "node:test";
import assert from "node:assert/strict";
import { LIBRARY, byName } from "../site/lowpoly/library.mjs";
import { build, clipsOf, posed, PERSON } from "../site/lowpoly/make.mjs";
import { fromWords, mainColour, wear, HUES } from "../site/lowpoly/words.mjs";
import { personGlb } from "../site/lowpoly/glb.mjs";

const ys = (meshes) => meshes.flatMap(({ position }) => [...position].filter((_, i) => i % 3 === 1));
const low = (meshes) => ys(meshes).reduce((a, b) => Math.min(a, b));
const high = (meshes) => ys(meshes).reduce((a, b) => Math.max(a, b));

test("every person of the library builds, stands on the floor and hangs wholly on real bones", () => {
  assert.ok(LIBRARY.length >= 19);
  assert.equal(new Set(LIBRARY.map((r) => r.name)).size, LIBRARY.length);
  for (const recipe of LIBRARY) {
    const model = build(recipe), joints = new Set(model.rig.joints.map((j) => j.name)), meshes = posed(model);
    assert.ok(model.mesh.tris.length > 1000 && model.mesh.tris.length < 6000, `${recipe.name}: ${model.mesh.tris.length} triangles`);
    for (const t of model.mesh.tris) {
      assert.match(t.colour, /^#[0-9a-fA-F]{6}$/, recipe.name);
      assert.ok(t.p.flat().every(Number.isFinite), recipe.name);
      for (const weights of t.weights) {
        assert.ok(Math.abs(weights.reduce((s, [, share]) => s + share, 0) - 1) < 1e-6, `${recipe.name}: weights`);
        for (const [name] of weights) assert.ok(joints.has(name), `${recipe.name}: bone ${name}`);
      }
    }
    assert.ok(low(meshes) > -1 && low(meshes) < 1, `${recipe.name}: the soles are on the floor, lowest ${low(meshes)}`);
    assert.ok(high(meshes) > 58 && high(meshes) < 90, `${recipe.name}: height ${high(meshes)}`);
  }
});

test("in every move nothing sinks through the floor and a foot comes down to it", () => {
  for (const name of ["frost_wizard", "night_ninja", "white_guard"]) {
    const model = build(byName(name));
    for (const clip of clipsOf(model)) {
      const lows = [0, 0.25, 0.5, 0.75, 1].map((t) => low(posed(model, clip.pose(t))));
      assert.ok(Math.min(...lows) > -2.5, `${name} ${clip.id}: sinks to ${Math.min(...lows)}`);
      assert.ok(Math.min(...lows) < 2.5, `${name} ${clip.id}: floats at ${Math.min(...lows)}`);
    }
  }
});

test("words pick who it is and change the thing they name; the rest is said to be left out", () => {
  const witch = fromWords("red witch with a sword and a banana");
  assert.equal(witch.recipe.female, true);
  assert.equal(mainColour(witch.recipe), HUES.red);
  assert.ok(witch.recipe.gear.some((g) => g.type === "sword"));
  assert.deepEqual(witch.leftOut, ["banana"]);
  assert.equal(fromWords("old sage, no hat").recipe.hat, undefined);
  assert.equal(fromWords("woman samurai").recipe.female, true);
  assert.equal(fromWords("ninja with white hair").recipe.hair.colour, HUES.white);
  assert.equal(fromWords("green hood knight").recipe.hat.type, "hood");
  assert.equal(fromWords("blue hat wizard").recipe.hat.colour, HUES.blue);
  assert.equal(fromWords("ninja with a red sword").recipe.gear.find((g) => g.type === "sword").steel, HUES.red);
  assert.equal(fromWords("blorp").recipe, null);
  assert.equal(fromWords("").recipe, null);
  const before = JSON.stringify(byName("grey_witch"));
  wear(byName("grey_witch"), "outfit", HUES.blue);
  assert.equal(JSON.stringify(byName("grey_witch")), before, "the library is never changed");
  for (const hue of Object.keys(HUES)) assert.ok(build(fromWords(`${hue} wizard`).recipe).mesh.tris.length > 1000, hue);
});

test("the GLB holds one skin on the bones, the colour picture and the eight moves, in metres", async () => {
  const model = build(byName("night_ninja")), made = await personGlb(model, { height: 1.8 });
  const view = new DataView(made.glb.buffer), length = view.getUint32(12, true);
  assert.equal(view.getUint32(0, true), 0x46546c67);
  assert.equal(view.getUint32(8, true), made.glb.length);
  const json = JSON.parse(new TextDecoder().decode(made.glb.subarray(20, 20 + length))), at = 28 + length;
  const read = (i) => {
    const a = json.accessors[i], v = json.bufferViews[a.bufferView], Type = { 5126: Float32Array, 5121: Uint8Array }[a.componentType];
    return new Type(made.glb.buffer.slice(at + v.byteOffset, at + v.byteOffset + v.byteLength), 0, a.count * { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type]);
  };
  assert.equal(json.skins[0].joints.length, made.bones);
  assert.equal(read(json.skins[0].inverseBindMatrices).length, made.bones * 16);
  let corners = 0;
  for (const primitive of json.meshes[0].primitives) {
    const weights = read(primitive.attributes.WEIGHTS_0), joints = read(primitive.attributes.JOINTS_0);
    for (let i = 0; i < weights.length; i += 4) assert.ok(Math.abs(weights[i] + weights[i + 1] + weights[i + 2] + weights[i + 3] - 1) < 1e-5);
    assert.ok(joints.every((j) => j < made.bones));
    corners += json.accessors[primitive.attributes.POSITION].count;
  }
  assert.equal(corners, made.triangles * 3);
  assert.deepEqual(json.animations.map((a) => a.name), ["idle-loop", "walk-loop", "run-loop", "jump", "strike", "dash", "hurt", "win"]);
  const top = Math.max(...json.meshes[0].primitives.map((p) => json.accessors[p.attributes.POSITION].max[1]));
  assert.ok(top > 1.7 && top < 2.5, `1.8 m to the crown, a hat above: ${top}`);
  assert.ok(Math.abs(model.places.chin) > 0 && PERSON === 1.62);
  assert.ok(made.speed.run > made.speed.walk && made.speed.walk > 0.8);
});
