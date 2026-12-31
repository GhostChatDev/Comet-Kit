// What Save gives a game: a model with every move in each look, and one sheet with every move.
// node --test tests/hero_save.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { loadManifold } from "../cad/shapes.mjs";
import { buildParts } from "../cad/build.mjs";
import { heroOf } from "../site/cast.js";
import { dress, LOOKS } from "../site/looks.js";
import { buildLook } from "../site/look-build.js";
import { savers } from "../site/hero-save.js";
import { allMovesSheet, heroSheet, CELL } from "../site/hero-sheet.js";
import { ALL_MOVES, LOOPS } from "../site/moves-more.js";
import { modelOf } from "../tools/make_models.mjs";

const MOVE_IDS = ALL_MOVES.map((m) => m.id);
const linear = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));

async function stageOf(words, look) {
  const M = await loadManifold(), recipe = heroOf(words), drawn = dress(recipe, look), parts = buildLook(M, drawn, buildParts);
  return { recipe, drawn, parts, stage: { parts: () => parts } };
}

const jsonOf = (glb) => JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + new DataView(glb.buffer, glb.byteOffset).getUint32(12, true))));

// The lowest and highest point of the model standing still: each mesh sits under its joints.
function standing(json) {
  let low = Infinity, high = -Infinity;
  const walk = (index, y) => {
    const node = json.nodes[index], at = y + (node.translation?.[1] || 0);
    for (const { attributes } of node.mesh === undefined ? [] : json.meshes[node.mesh].primitives) {
      const box = json.accessors[attributes.POSITION];
      [low, high] = [Math.min(low, at + box.min[1]), Math.max(high, at + box.max[1])];
    }
    for (const child of node.children || []) walk(child, at);
  };
  json.scenes[0].nodes.forEach((n) => walk(n, 0));
  return high - low;
}

test("Save gives a person-sized model with every move inside, in every look", async () => {
  for (const { id: look } of LOOKS) {
    const { recipe, drawn, parts, stage } = await stageOf("knight", look);
    const [glb, name, type] = savers(stage, recipe, drawn).glb();
    assert.deepEqual([name, type], ["knight_hero.glb", "model/gltf-binary"], look);
    const json = jsonOf(glb);
    assert.deepEqual(json.animations.map((a) => a.name), MOVE_IDS.map((m) => (LOOPS.includes(m) ? `${m}-loop` : m)), look);
    for (const { channels, samplers } of json.animations) {
      assert.ok(channels.length > 0 && samplers.length === channels.length, look);
      for (const { target } of channels) assert.match(json.nodes[target.node].name, / joint$/, look);
    }
    assert.ok(Math.abs(standing(json) - 1.6) < 0.02, `${look}: ${standing(json)} m tall`);
    // The same file the AI tools make for this hero at this height.
    const tool = await modelOf(recipe, look, { height: 1.6 });
    assert.deepEqual(jsonOf(tool.glb).animations, json.animations, look);
    parts.forEach((p) => p.solid.delete());
  }
});

test("a Classic hero keeps its own colours in the model, not grey", async () => {
  const { recipe, drawn, parts, stage } = await stageOf("knight", "classic");
  const [glb] = savers(stage, recipe, drawn).glb();
  const main = jsonOf(glb).materials.find((m) => m.name === "main");
  assert.ok(main, "a material named main");
  linear(drawn.palette.main).forEach((v, i) => assert.ok(Math.abs(main.pbrMetallicRoughness.baseColorFactor[i] - v) < 1e-6, `channel ${i}`));
  parts.forEach((p) => p.solid.delete());
});

test("the Godot sheet has every move four ways, with the steps of walk and run", async () => {
  const before = globalThis.document;
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage() {} }) }) };
  try {
    const viewer = { setPose() {}, setTrail() {}, capture: () => ({ canvas: {}, foot: [64, 100], scale: 4 }) };
    const { canvas, meta } = await allMovesSheet(viewer, dress(heroOf("knight"), "blocks"));
    assert.equal(meta.rows.length, MOVE_IDS.length * 4);
    assert.equal(canvas.width, CELL * Math.max(...ALL_MOVES.map((m) => m.frames)));
    assert.equal(canvas.height, CELL * meta.rows.length);
    assert.ok(canvas.width <= 4096 && canvas.height <= 4096, "small enough for a phone");
    assert.deepEqual(meta.rows.map((r) => r.y), meta.rows.map((_, i) => i * CELL));
    for (const row of meta.rows) {
      const move = ALL_MOVES.find((m) => m.id === row.clip);
      assert.deepEqual([row.frames, row.loop], [move.frames, LOOPS.includes(move.id)], row.clip);
      assert.equal(row.travel?.length, ["walk", "run"].includes(row.clip) ? move.frames : undefined, row.clip);
    }
    assert.deepEqual(meta.travel, meta.rows.find((r) => r.clip === "walk").travel, "where older players read it");
  } finally {
    globalThis.document = before;
  }
});

test("every picture of a hero is taken from one distance, far enough for its widest move", async () => {
  const before = globalThis.document;
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage() {} }) }) };
  try {
    const used = new Set();
    let asked = 0;
    // The camera that needs to step back once, at the 40th pose: a wide swing part way through.
    const viewer = { setPose() {}, setTrail() {}, reachFor: (_, reach) => ((asked += 1) === 40 ? 3.4 : reach), capture: (_size, _yaw, _pitch, reach) => { used.add(reach); return { canvas: {}, foot: [64, 100], scale: 4 }; } };
    const drawn = dress(heroOf("knight"), "blocks");
    await allMovesSheet(viewer, drawn);
    assert.deepEqual([...used], [3.4], "all moves in one sheet");
    used.clear();
    asked = 0;
    heroSheet(viewer, drawn, ALL_MOVES.find((m) => m.id === "walk"));
    assert.deepEqual([...used], [3.4], "and a sheet of one move, so the hero keeps its size beside the others");
  } finally {
    globalThis.document = before;
  }
});

test("Save gives a 3D walk scene: the moving model and a script for it", async () => {
  const { recipe, drawn, parts, stage } = await stageOf("knight", "blocks");
  const [zip, name, type] = savers(stage, recipe, drawn).scene();
  assert.deepEqual([name, type], ["knight_hero-godot-3d.zip", "application/zip"]);
  const inside = Buffer.from(zip).toString("latin1");
  for (const file of ["project.godot", "main.tscn", "main.gd", "hero.glb"]) assert.ok(inside.includes(file), file);
  parts.forEach((p) => p.solid.delete());
});
