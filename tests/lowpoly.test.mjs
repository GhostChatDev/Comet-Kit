// The low-poly people: every one of the library builds, stands on the floor and hangs on its bones;
// words change the right thing; the GLB has the skin and the moves.
import test from "node:test";
import assert from "node:assert/strict";
import { LIBRARY, byName } from "../site/lowpoly/library.mjs";
import { build, clipsOf, posed, PERSON } from "../site/lowpoly/make.mjs";
import { fromWords, mainColour, wear, HUES } from "../site/lowpoly/words.mjs";
import { personGlb } from "../site/lowpoly/glb.mjs";
import { transformsOf } from "../site/rig.js";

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

const flat = (meshes) => meshes.flatMap((m) => [...m.position]);
const gap = (a, b) => a.reduce((most, v, i) => Math.max(most, Math.abs(v - b[i])), 0);

test("moves that go round close without a jump; moves that play once start and end standing", () => {
  for (const name of ["silver_ranger", "frost_wizard", "dojo_fighter"]) {
    const model = build(byName(name)), still = flat(posed(model, clipsOf(model)[0].pose(0)));
    for (const clip of clipsOf(model)) {
      const at = (t) => flat(posed(model, clip.pose(t))), bare = { ...model, mesh: { tris: model.mesh.tris.filter((tri) => !tri.part?.startsWith("held_")) } };
      // Body and cloth, read ten times as often as the file does: a fast limb makes small steps then, a jolt does not.
      // (A long staff's far end may move fast, so what is held is left out.)
      const body = (t) => flat(posed(bare, clip.pose(t)));
      let last = body(0);
      for (let f = 1; f <= clip.frames * 10; f += 1) {
        const now = body(f / (clip.frames * 10));
        assert.ok(gap(last, now) < 5, `${name} ${clip.id}: a jolt of ${gap(last, now).toFixed(1)} cells at ${(f / (clip.frames * 10)).toFixed(3)}`);
        last = now;
      }
      if (clip.loop) assert.ok(gap(at(0), at(0.9999)) < 0.5, `${name} ${clip.id}: the loop does not close`);
      else assert.ok(gap(still, at(1)) < 6, `${name} ${clip.id}: ends ${gap(still, at(1)).toFixed(1)} cells from standing`);
    }
  }
});

test("capes and long hair swing on their own bones, only where there is something to swing", () => {
  const ranger = build(byName("silver_ranger")), fighter = build(byName("dojo_fighter"));
  const names = (m) => m.rig.joints.map((j) => j.name);
  assert.ok(names(ranger).includes("cape") && names(build(byName("grey_witch"))).includes("locks"));
  assert.ok(!names(fighter).includes("cape") && !names(fighter).includes("locks"));
  const run = clipsOf(ranger).find((c) => c.id === "run"), idle = clipsOf(ranger).find((c) => c.id === "idle");
  assert.ok(run.pose(0.3).cape.fwd < -30, `the cape streams back in a run: ${run.pose(0.3).cape.fwd}`);
  assert.ok(Math.abs(idle.pose(0.3).cape.fwd) < 12, "and hangs while standing");
});

test("a staff stays upright in every move but the spell, and the strike follows the weapon", () => {
  const wizard = build(byName("frost_wizard")), s = wizard.rig.weapon.s;
  assert.equal(wizard.rig.weapon.type, "staff");
  for (const clip of clipsOf(wizard).filter((c) => !["strike", "dash"].includes(c.id))) for (const t of [0.1, 0.35, 0.6, 0.85]) {
    const { m } = transformsOf(wizard.rig, clip.pose(t))[`hand_${s}`];
    assert.ok(m[1][1] > 0.97, `${clip.id} at ${t}: the staff leans, up is ${m[1][1].toFixed(2)}`);
  }
  assert.equal(build(byName("ronin")).rig.weapon.type, "sword");
  assert.equal(build(byName("dojo_fighter")).rig.weapon, null);
  const fist = (name) => { const model = build(byName(name)), c = clipsOf(model).find((x) => x.id === "strike"); return JSON.stringify(c.pose(0.5).arm_r); };
  assert.notEqual(fist("ronin"), fist("dojo_fighter"));
});

test("a shield gives a block that brings it before the body; without one there is none", () => {
  const viking = build(byName("red_viking"));
  assert.equal(viking.rig.shield, "r");
  assert.equal(fromWords("viking").recipe.name, "red_viking");
  const block = clipsOf(viking).find((c) => c.id === "block");
  assert.ok(block && !clipsOf(build(byName("ronin"))).some((c) => c.id === "block"));
  const centre = (t) => {
    const only = { ...viking, mesh: { tris: viking.mesh.tris.filter((tri) => tri.part === `held_${viking.rig.shield}`) } }, all = flat(posed(only, block.pose(t)));
    return [0, 2].map((k) => all.filter((_, i) => i % 3 === k).reduce((a, b) => a + b, 0) / (all.length / 3));
  };
  assert.ok(Math.abs(centre(0.35)[0]) < Math.abs(centre(0)[0]) - 2, "the shield comes across");
  assert.ok(centre(0.35)[1] > centre(0)[1] + 3, "and forward");
});
