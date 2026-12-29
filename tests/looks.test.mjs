// The looks of a workshop hero: blocks and classic. node --test tests/looks.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { heroFromWords } from "../site/character-words.js";
import { LOOKS, dress, withSword } from "../site/looks.js";
import { buildLook } from "../site/look-build.js";
import { loadManifold } from "../cad/shapes.mjs";
import { buildParts } from "../cad/build.mjs";
import { toGlb, readGlb } from "../cad/glb.mjs";
import { partsLibrary, swapPart, surprise, placeOf } from "../site/part-swap.js";
import { groupsOf, partNames } from "../site/part-groups.js";
import { piecesOf } from "../site/explode.js";
import { findProblems } from "../site/recipe-rules.js";
import { walkRecipe } from "../site/character-walk.js";
import { fixture, KINDS, PRESET_WORDS } from "./heroes_fixture.mjs";

const M = await loadManifold();
const WORDS = ["knight", "wizard", "robot", "small hero", "", "big knight", "small wizard", "big robot with cape and hat", "knight, red cape"];
const heroes = () => [
  ...WORDS.map((w) => [w, withSword(heroFromWords(w))]),
  ...KINDS.flatMap((kind) => PRESET_WORDS.map((w) => [`saved ${kind} ${w}`, fixture(kind, w)])),
];
const boxes = (drawn, name) => drawn.parts.filter((p) => p.name === name);
const span = (list, i) => [Math.min(...list.map((p) => p.at[i])), Math.max(...list.map((p) => p.at[i] + p.size[i]))];

test("blocks come first, classic is still there", () => {
  assert.equal(LOOKS[0].id, "blocks");
  assert.ok(LOOKS.some((l) => l.id === "classic"));
});

test("classic is today's hero, part for part, and has no sword", () => {
  for (const [what, hero] of heroes()) {
    const drawn = dress(hero, "classic");
    assert.deepEqual(drawn.parts, hero.parts.filter((p) => !["sword", "shield"].includes(p.name)), what);
  }
});

test("blocks keep every part name, in whole cells, with a real colour, and leave the hero alone", () => {
  for (const [what, hero] of heroes()) {
    const before = JSON.stringify(hero), drawn = dress(hero, "blocks");
    assert.equal(JSON.stringify(hero), before, what);
    assert.deepEqual([...partNames(drawn)].sort(), [...partNames(hero)].sort(), what);
    assert.equal(drawn.unit, 2, what);
    for (const p of drawn.parts) {
      assert.ok([...p.at, ...p.size].every(Number.isInteger) && p.size.every((v) => v > 0) && p.at[2] >= 0, `${what}: ${p.name} ${p.at} ${p.size}`);
      assert.match(p.colour, /^#[0-9a-f]{6}$/i, `${what}: ${p.name}`);
    }
  }
});

test("upper arm, lower arm and hand line up, and the two legs stand clearly apart", () => {
  for (const words of ["knight", "small hero", "big robot"]) {
    const drawn = dress(heroFromWords(words), "blocks");
    for (const s of ["l", "r"]) {
      const main = (name) => boxes(drawn, name)[0];
      for (const name of [`fore_${s}`, `hand_${s}`]) {
        for (const i of [0, 1]) {
          assert.equal(main(name).at[i], main(`arm_${s}`).at[i], `${words} ${name}`);
          assert.equal(main(name).size[i], main(`arm_${s}`).size[i], `${words} ${name}`);
        }
      }
    }
    const left = span(boxes(drawn, "leg_l"), 0), right = span(boxes(drawn, "leg_r"), 0);
    assert.ok(right[0] - left[1] >= 2, `${words}: gap ${right[0] - left[1]}`);
  }
});

test("the knight's sword stands upright beside the hand, the beard and the badge are shaped", () => {
  const knight = dress(withSword(heroFromWords("knight")), "blocks");
  const sword = boxes(knight, "sword");
  const [z0, z1] = span(sword, 2), [y0, y1] = span(sword, 1);
  assert.ok(z1 - z0 >= 3 * (y1 - y0), "the sword is tall, not pointing at the viewer");
  assert.ok(span(boxes(knight, "shield"), 0)[1] < span(sword, 0)[0], "shield in one hand, sword in the other");
  const wizard = dress(heroFromWords("wizard"), "blocks");
  const lips = boxes(wizard, "mouth")[0].colour;
  assert.ok(boxes(wizard, "mouth").filter((p) => p.colour !== lips).length >= 6, "a beard of several pieces");
  const chest = boxes(knight, "chest_l");
  assert.ok(new Set(chest.filter((p) => p.colour !== chest[0].colour).map((p) => `${p.size[0]}`)).size >= 3, "a badge with a shape");
});

test("only a knight with empty hands is armed, and it is still a good walking hero", () => {
  const armed = withSword(heroFromWords("knight"));
  assert.ok(partNames(armed).includes("sword") && partNames(armed).includes("shield"));
  for (const words of ["wizard", "robot", "hero", "knight wizard"]) assert.ok(!partNames(withSword(heroFromWords(words))).includes("sword"), words);
  assert.deepEqual(findProblems(armed), []);
  assert.deepEqual(findProblems(walkRecipe(armed)), []);
  assert.equal(placeOf("sword"), "held");
  assert.ok(groupsOf(armed, "balanced").find((g) => g.label === "Held item").names.includes("sword"));
});

test("words, colours and size carry into blocks", () => {
  assert.equal(boxes(dress(heroFromWords("knight, green cape"), "blocks"), "cape")[0].colour, "#5c8f3e");
  const width = (words) => {
    const [from, to] = span(dress(heroFromWords(words), "blocks").parts.filter((p) => /^(chest|hips)_/.test(p.name)), 0);
    return to - from;
  };
  assert.ok(width("small hero") < width("hero") && width("hero") < width("big hero"));
  const painted = heroFromWords("robot");
  for (const p of painted.parts) if (p.name.startsWith("leg_")) p.colour = "#b5402f";
  assert.equal(boxes(dress(painted, "blocks"), "leg_l")[0].colour, "#b5402f");
});

test("swapped and surprise heroes can be dressed", () => {
  const library = partsLibrary((w) => withSword(heroFromWords(w)));
  for (let seed = 1; seed <= 40; seed += 1) {
    const hero = surprise(seed, { library });
    assert.deepEqual([...partNames(dress(hero, "blocks"))].sort(), [...partNames(hero)].sort(), `seed ${seed}`);
  }
  const armed = swapPart(heroFromWords("wizard"), "held", "knight", { library });
  assert.ok(partNames(armed).includes("sword") && !partNames(armed).includes("staff"));
});

test("the shapes build closed, save as a GLB with every part, and pull apart at the hero's own size", () => {
  const drawn = dress(withSword(heroFromWords("knight")), "blocks");
  const parts = buildLook(M, drawn, buildParts);
  for (const p of parts) assert.ok(!p.solid.isEmpty() && p.solid.status() === "NoError", p.name);
  const glb = readGlb(toGlb(parts, { heightCm: 8 }));
  assert.deepEqual([...new Set(glb.nodes.map((n) => n.name))].sort(), [...partNames(drawn)].sort());
  assert.ok(Math.abs(glb.sizeMeters[1] - 0.08) < 1e-4);
  parts.forEach((p) => p.solid.delete());
  const pieces = piecesOf(drawn, groupsOf(drawn, "balanced"));
  assert.ok(Math.max(...pieces.map((p) => p.max[2])) <= 40, "boxes in the same units as today's heroes");
});
