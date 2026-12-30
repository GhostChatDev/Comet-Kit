// The saved ready-made models. node --test tests/models.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { modelOf, STYLES, HEROES, list } from "../tools/make_models.mjs";
import { heroOf } from "../site/cast.js";
import { findProblems } from "../site/recipe-rules.js";
import { ALL_MOVES } from "../site/moves-more.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "models");
const listed = JSON.parse(fs.readFileSync(path.join(root, "list.json"), "utf8"));
const read = (file) => fs.readFileSync(path.join(root, file));

// A GLB file: its JSON and a way to read an accessor's numbers.
function open(bytes) {
  assert.equal(bytes.readUInt32LE(0), 0x46546c67, "a GLB file");
  assert.equal(bytes.readUInt32LE(8), bytes.length, "the length it says");
  const length = bytes.readUInt32LE(12), json = JSON.parse(bytes.subarray(20, 20 + length)), bin = bytes.subarray(28 + length);
  const numbers = (index) => {
    const a = json.accessors[index], view = json.bufferViews[a.bufferView];
    const wide = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type];
    const [read_, size] = { 5121: ["readUInt8", 1], 5123: ["readUInt16LE", 2], 5125: ["readUInt32LE", 4], 5126: ["readFloatLE", 4] }[a.componentType];
    const stride = view.byteStride || wide * size;
    return Array.from({ length: a.count }, (_, i) => Array.from({ length: wide }, (__, k) => bin[read_](view.byteOffset + i * stride + k * size)));
  };
  return { json, numbers };
}

test("eight heroes in blocks and voxels, and the list matches the folder", () => {
  assert.deepEqual(STYLES, ["blocks", "voxels"]);
  assert.equal(HEROES.length, 8);
  assert.equal(listed.models.length, 16);
  assert.match(listed.licence, /MIT/);
  assert.match(read("LICENSE.txt").toString(), /Permission is hereby granted/);
  for (const style of STYLES) {
    const names = fs.readdirSync(path.join(root, style)).sort();
    assert.deepEqual(names, listed.models.filter((m) => m.style === style).flatMap((m) => [m.file, m.picture, m.recipe].map((f) => path.basename(f))).sort(), style);
  }
});

test("each file opens, is closed, coloured, small, jointed and moves", () => {
  for (const model of listed.models) {
    const what = `${model.style}/${model.name}`, bytes = read(model.file), { json, numbers } = open(bytes);
    assert.equal(bytes.length, model.bytes, what);
    assert.ok(bytes.length < 600 * 1024, `${what}: ${bytes.length} bytes`);
    let triangles = 0;
    const colours = new Set();
    for (const mesh of json.meshes) {
      const list_ = [];
      for (const { attributes, indices, material } of mesh.primitives) {
        assert.equal(attributes.COLOR_0, undefined, `${what}: colours are materials, not corner paint`);
        const { name, pbrMetallicRoughness: { baseColorFactor } } = json.materials[material];
        assert.ok(name && name !== "paint", `${what}: a named material`);
        colours.add(baseColorFactor.join());
        const at = numbers(attributes.POSITION).map((p) => p.join());
        list_.push(...numbers(indices).map(([i]) => at[i]));
      }
      const edges = new Map();
      for (let i = 0; i < list_.length; i += 3) {
        for (const [a, b] of [[0, 1], [1, 2], [2, 0]].map(([u, v]) => [list_[i + u], list_[i + v]])) {
          if (a === b) continue;
          const key = a < b ? `${a}|${b}` : `${b}|${a}`;
          edges.set(key, (edges.get(key) || 0) + (a < b ? 1 : -1));
        }
      }
      assert.ok([...edges.values()].every((n) => n === 0), `${what}: ${mesh.name} is closed`);
      triangles += list_.length / 3;
    }
    assert.equal(new Set(json.materials.map((m) => m.name)).size, json.materials.length, `${what}: one material for each colour`);
    assert.equal(colours.size, json.materials.length, what);
    assert.equal(triangles, model.triangles, what);
    assert.ok(colours.size >= 8, `${what}: ${colours.size} colours`);
    assert.ok(model.height > 1 && model.height < 2, `${what}: ${model.height} m tall`);
    // "-loop" is how Godot is told a move goes round; it names the clip without it.
    assert.deepEqual(json.animations.map((a) => a.name), ["idle-loop", "walk-loop", "run-loop", "jump", "strike", "dash", "hurt", "win"], what);
    for (const joint of ["hips", "chest", "head", "arm_l", "fore_r", "leg_l", "shin_r"]) assert.ok(json.nodes.some((n) => n.name === `${joint} joint`), `${what}: ${joint}`);
    const recipe = JSON.parse(read(model.recipe));
    assert.deepEqual(findProblems(recipe), [], what);
    assert.deepEqual(recipe, heroOf(model.hero), what);
    assert.equal(read(model.picture).subarray(1, 4).toString(), "PNG", what);
  }
});

test("the script gives the same files again", async () => {
  for (const [hero, style] of [["knight", "blocks"], ["archer", "voxels"]]) {
    const again = await modelOf(hero, style);
    assert.ok(Buffer.from(again.glb).equals(read(`${style}/${hero}.glb`)), `${style}/${hero}: run node tools/make_models.mjs`);
    assert.deepEqual(list(again), listed.models.find((m) => m.hero === hero && m.style === style));
  }
});

test("every move of the Moves page is in the file", () => {
  const { json } = open(read("blocks/ninja.glb"));
  assert.deepEqual(json.animations.map((a) => a.name.replace("-loop", "")), ALL_MOVES.map((m) => m.id));
});
