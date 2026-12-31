// The files the workshop saves. node --test tests/parts_export.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { loadManifold } from "../cad/shapes.mjs";
import { buildParts } from "../cad/build.mjs";
import { toGlb, readGlb } from "../cad/glb.mjs";
import { toStl, readStl } from "../cad/stl.mjs";
import { heroFromWords } from "../site/character-words.js";
import { fixture, KINDS, PRESET_WORDS } from "./heroes_fixture.mjs";
import { groupsOf, LEVELS } from "../site/part-groups.js";
import { heroHeight, onePart, allParts, safeNames } from "../site/workshop-export.js";

const cad = { buildParts, toGlb, toStl };
const M = await loadManifold();
const unzip = (bytes) => {
  const view = new DataView(bytes.buffer, bytes.byteOffset), files = new Map();
  for (let o = 0; view.getUint32(o, true) === 0x04034b50;) {
    const size = view.getUint32(o + 18, true), len = view.getUint16(o + 26, true);
    const name = new TextDecoder().decode(bytes.subarray(o + 30, o + 30 + len));
    files.set(name, bytes.slice(o + 30 + len, o + 30 + len + size));
    o += 30 + len + size;
  }
  return files;
};
const boxOf = (nodes) => [0, 1].map((end) => [0, 1, 2].map((i) =>
  (end ? Math.max : Math.min)(...nodes.map((n) => (end ? n.bounds.max : n.bounds.min)[i]))));
const close = (a, b, what) => a.flat().forEach((v, i) => assert.ok(Math.abs(v - b.flat()[i]) * 1000 < 0.01, `${what}: ${a} / ${b}`));

test("the saved parts, put together, have the hero's bounding box", () => {
  const both = KINDS.flatMap((kind) => PRESET_WORDS.map((words) => [`${kind} ${words}`, fixture(kind, words)]));
  for (const [words, recipe] of [...both, ["here", heroFromWords("knight")]]) for (const level of LEVELS) {
    const hero = buildParts(M, recipe);
    const want = boxOf(readGlb(toGlb(hero, { palette: recipe.palette, heightCm: 8 })).nodes);
    hero.forEach((p) => p.solid.delete());
    const groups = groupsOf(recipe, level);
    const files = unzip(allParts(cad, M, recipe, groups, { heightCm: 8 }));
    const apart = [...files].filter(([n]) => n.endsWith(".glb") && !n.startsWith("hero")).flatMap(([, b]) => readGlb(b).nodes);
    assert.equal(files.size, groups.length + 3, `${words} ${level}`);
    close(boxOf(apart), want, `${words} ${level}`);
    close(boxOf(readGlb(files.get("hero.glb")).nodes), want, `${words} ${level} hero.glb`);
    assert.ok(JSON.stringify(JSON.parse(new TextDecoder().decode(files.get(`${recipe.name}.json`)))) === JSON.stringify(recipe), `${words} ${level}: the recipe`);
  }
});

test("hero.glb holds each group as a parent node of its parts", () => {
  const recipe = heroFromWords("knight"), groups = groupsOf(recipe, "balanced");
  const glb = unzip(allParts(cad, M, recipe, groups, { heightCm: 8 })).get("hero.glb");
  const json = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + new DataView(glb.buffer, glb.byteOffset).getUint32(12, true))));
  const top = json.scenes[0].nodes.map((i) => json.nodes[i]);
  assert.deepEqual(top.map((n) => n.name), groups.map((g) => g.label));
  assert.deepEqual(top[1].children.map((i) => json.nodes[i].name), ["helm", "crest"]);
});

test("hero-moves.glb is the same hero with joints and all eight moves, at the same height", () => {
  const recipe = heroFromWords("knight"), groups = groupsOf(recipe, "balanced");
  const glb = unzip(allParts(cad, M, recipe, groups, { heightCm: 8 })).get("hero-moves.glb");
  const json = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + new DataView(glb.buffer, glb.byteOffset).getUint32(12, true))));
  assert.deepEqual(json.animations.map((a) => a.name), ["idle-loop", "walk-loop", "run-loop", "jump", "strike", "dash", "hurt", "win"]);
  assert.ok(json.nodes.some((n) => n.name === "root joint"));
  // Standing still, from the lowest point to the highest: each mesh sits at its joints' places added up.
  const parent = new Map(json.nodes.flatMap((n, i) => (n.children || []).map((c) => [c, i])));
  const up = (i) => (i === undefined ? 0 : (json.nodes[i].translation?.[1] || 0) + up(parent.get(i)));
  const spans = json.nodes.flatMap((n, i) => (n.mesh === undefined ? [] : json.meshes[n.mesh].primitives.map((p) => {
    const a = json.accessors[p.attributes.POSITION];
    return [a.min[1] + up(i), a.max[1] + up(i)];
  })));
  const tall = Math.max(...spans.map((s) => s[1])) - Math.min(...spans.map((s) => s[0]));
  assert.ok(Math.abs(tall - 0.08) < 0.0005, `${tall} m`);
});

test("one part saves as GLB and STL at its real size", () => {
  const recipe = heroFromWords("knight");
  const [leg] = groupsOf(recipe, "balanced").filter((g) => g.id === "left-leg");
  const unit = 80 / heroHeight(cad, M, recipe);
  const z = readStl(onePart(cad, M, recipe, leg, "stl", { heightCm: 8 })).flat().map((p) => p[2]);
  assert.ok(Math.abs(Math.max(...z) - 14 * unit) < 0.01 && Math.abs(Math.min(...z)) < 0.01);
  assert.deepEqual(readGlb(onePart(cad, M, recipe, leg, "glb", { heightCm: 8 })).nodes.map((n) => n.name), ["leg_l", "shin_l", "boot_l"]);
});

test("file names are safe and never collide", () => {
  assert.deepEqual(safeNames(["Hero", "../a b", "a-b", "A-B", "", "a-b-2"], ["hero"]), ["hero-2", "a-b", "a-b-2", "a-b-3", "part", "a-b-2-2"]);
});
