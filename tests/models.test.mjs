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
  assert.match(listed.licence, /Free to use in your games/);
  assert.equal(read("LICENSE.txt").toString(), fs.readFileSync(path.join(root, "..", "LICENSE"), "utf8"), "the models have the licence of the studio");
  for (const { file } of listed.models) assert.match(open(read(file)).json.asset.copyright, /GhostChat\. What you make with it is yours/, file);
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

// Game engines that redraw a hero (Remi's toon look) need to know which way every face looks.
function facesOut({ json, numbers }, what) {
  for (const mesh of json.meshes) {
    for (const { attributes, indices } of mesh.primitives) {
      assert.ok(attributes.NORMAL !== undefined, `${what}: ${mesh.name} has no normals`);
      const at = numbers(attributes.POSITION), way = numbers(attributes.NORMAL), list_ = numbers(indices).map(([i]) => i);
      for (let i = 0; i < list_.length; i += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => at[list_[i + k]]);
        const u = b.map((v, k) => v - a[k]), v = c.map((w, k) => w - a[k]);
        const face = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        assert.ok(face.reduce((n, x, k) => n + x * way[list_[i]][k], 0) > 0, `${what}: ${mesh.name} has a face turned in`);
      }
    }
  }
}

const rotate = ([x, y, z, w], p) => {
  const t = [2 * (y * p[2] - z * p[1]), 2 * (z * p[0] - x * p[2]), 2 * (x * p[1] - y * p[0])];
  return [p[0] + w * t[0] + y * t[2] - z * t[1], p[1] + w * t[1] + z * t[0] - x * t[2], p[2] + w * t[2] + x * t[1] - y * t[0]];
};
// The lowest corner of anything a hand holds, in every picture of every move, as a game plays it.
function lowestHeld({ json, numbers }) {
  const parent = new Map(json.nodes.flatMap((n, i) => (n.children || []).map((c) => [c, i])));
  const held = json.nodes.flatMap((n, i) => (n.mesh !== undefined && /^hand_/.test(json.nodes[parent.get(i)].name)
    ? [{ joint: parent.get(i), corners: json.meshes[n.mesh].primitives.flatMap((p) => numbers(p.attributes.POSITION)) }] : []));
  const worst = { low: 0, where: "" };
  for (const clip of json.animations) {
    const tracks = new Map(clip.channels.map((c) => [`${c.target.node} ${c.target.path}`, [numbers(clip.samplers[c.sampler].input).flat(), numbers(clip.samplers[c.sampler].output)]]));
    const moments = [...new Set([...tracks.values()].flatMap(([times]) => times))];
    for (const time of moments) {
      const value = (node, path_, else_) => {
        const track = tracks.get(`${node} ${path_}`);
        if (!track) return else_;
        const i = track[0].findIndex((t) => t >= time - 1e-6);
        return track[1][i < 0 ? track[1].length - 1 : i];
      };
      for (const { joint, corners } of held) {
        let points = corners;
        for (let node = joint; node !== undefined; node = parent.get(node)) {
          const turn = value(node, "rotation", json.nodes[node].rotation || [0, 0, 0, 1]), move = value(node, "translation", json.nodes[node].translation || [0, 0, 0]);
          points = points.map((p) => rotate(turn, p).map((v, k) => v + move[k]));
        }
        for (const p of points) if (p[1] < worst.low) Object.assign(worst, { low: p[1], where: `${clip.name} at ${time.toFixed(2)} s` });
      }
    }
  }
  return worst;
}

test("every file and every Remi hero: faces look out, small enough, nothing held goes through the floor", async () => {
  for (const model of listed.models) {
    const what = `${model.style}/${model.name}`;
    const remi = await modelOf(model.hero, model.style, { game: "remi-adventure" });
    assert.ok(remi.glb.length < 600 * 1024, `${what} for Remi: ${remi.glb.length} bytes`);
    for (const [bytes, tall, kind] of [[read(model.file), model.height, "usual"], [remi.glb, remi.size[1], "Remi"]]) {
      const file = open(bytes);
      facesOut(file, `${what} ${kind}`);
      const { low, where } = lowestHeld(file);
      assert.ok(low > -0.01 * tall, `${what} ${kind}: ${low.toFixed(3)} m under the floor in ${where}`);
    }
  }
});

test("every move of the Moves page is in the file", () => {
  const { json } = open(read("blocks/ninja.glb"));
  assert.deepEqual(json.animations.map((a) => a.name.replace("-loop", "")), ALL_MOVES.map((m) => m.id));
});
