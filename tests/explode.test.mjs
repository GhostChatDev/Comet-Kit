// Pulling a hero apart. node --test tests/explode.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { heroFromWords } from "../site/character-words.js";
import { groupsOf, groupsFromWords, LEVELS } from "../site/part-groups.js";
import { piecesOf, explodeOffsets } from "../site/explode.js";
import { placeLabels } from "../site/explode-labels.js";
import { fixture, KINDS, PRESET_WORDS, TRUNK, isBody } from "./heroes_fixture.mjs";

const HEROES = ["knight", "wizard", "robot", "small hero", "", "big knight", "small wizard", "big robot with cape and hat"];
function* splits() {
  const heroes = [...HEROES.map((words) => [words, heroFromWords(words)]),
    ...KINDS.flatMap((kind) => PRESET_WORDS.map((words) => [`${kind} ${words}`, fixture(kind, words)]))];
  for (const [words, recipe] of heroes) {
    for (const level of LEVELS) yield [`${words} ${level}`, recipe, groupsOf(recipe, level)];
    for (const typed of ["head, hands", "torso", "chest", "hips, belt", "chest_l", "arms, hands, boots", "hat, cape, staff, body", "eye_l", "mouth"]) {
      yield [`${words} "${typed}"`, recipe, groupsFromWords(recipe, typed).groups];
    }
  }
}
const moved = (box, move) => ({ min: box.min.map((v, i) => v + move[i]), max: box.max.map((v, i) => v + move[i]) });
const tooClose = (a, b) => [0, 1, 2].every((i) => a.min[i] < b.max[i] + 1 - 1e-6 && b.min[i] < a.max[i] + 1 - 1e-6);
const centre = (box, i) => (box.min[i] + box.max[i]) / 2;

test("every part of every group is in exactly one piece", () => {
  for (const [what, recipe, groups] of splits()) {
    const pieces = piecesOf(recipe, groups);
    assert.deepEqual(pieces.flatMap((p) => p.names).sort(), groups.flatMap((g) => g.names).sort(), what);
    for (const p of pieces) assert.ok(groups.find((g) => g.id === p.group).names.length >= p.names.length, what);
  }
});

test("together every move is exactly zero", () => {
  for (const [what, recipe, groups] of splits()) {
    for (const move of explodeOffsets(piecesOf(recipe, groups), 0)) assert.deepEqual(move, [0, 0, 0], what);
  }
});

test("fully apart no two pieces overlap, with a gap of at least one voxel, and nothing is underground", () => {
  for (const [what, recipe, groups] of splits()) {
    const pieces = piecesOf(recipe, groups);
    const after = explodeOffsets(pieces, 1).map((move, i) => moved(pieces[i], move));
    after.forEach((a, i) => {
      assert.ok(a.min[2] > -1e-6, `${what}: ${pieces[i].names} below ground`);
      after.slice(i + 1).forEach((b, j) => assert.ok(!tooClose(a, b), `${what}: ${pieces[i].names} / ${pieces[i + 1 + j].names}`));
    });
  }
});

test("in between each piece moves steadily, never below ground, and left stays left", () => {
  for (const [what, recipe, groups] of splits()) {
    const pieces = piecesOf(recipe, groups), full = explodeOffsets(pieces, 1);
    for (const amount of [0.1, 0.35, 0.5, 0.8]) {
      explodeOffsets(pieces, amount).forEach((move, i) => {
        move.forEach((v, axis) => assert.ok(Math.abs(v - full[i][axis] * amount) < 1e-6, what));
        const box = moved(pieces[i], move);
        assert.ok(box.min[2] > -1e-6, what);
        const side = Math.sign(centre(pieces[i], 0) - 16);
        if (side) assert.equal(Math.sign(centre(box, 0) - 16), side, `${what}: ${pieces[i].names}`);
      });
    }
  }
});

test("left and right are mirror images", () => {
  for (const [what, recipe, groups] of splits()) {
    const pieces = piecesOf(recipe, groups), moves = explodeOffsets(pieces, 1);
    pieces.forEach((p, i) => {
      if (!p.names.every((n) => n.endsWith("_l"))) return;
      const mirror = p.names.map((n) => n.replace(/_l$/, "_r")).join();
      const j = pieces.findIndex((q) => q.names.join() === mirror);
      if (j < 0) return;
      assert.deepEqual(moves[j], [0 - moves[i][0], moves[i][1], moves[i][2]], `${what}: ${mirror}`);
    });
  }
});

test("head goes up, arms sideways, legs down and out, the cape back", () => {
  for (const kind of KINDS) {
    const recipe = fixture(kind, "knight"), pieces = piecesOf(recipe, groupsOf(recipe, "balanced"));
    const moves = explodeOffsets(pieces, 1);
    const move = (name) => moves[pieces.findIndex((p) => p.names.includes(name))];
    const body = move(recipe.parts.find((p) => TRUNK.includes(p.name)).name);
    const from = (name) => move(name).map((v, i) => v - body[i]);
    assert.ok(from("head")[2] > 0 && from("helm")[2] > from("head")[2], kind);
    assert.ok(from("arm_l")[0] < 0 && from("arm_r")[0] > 0 && from("arm_l")[2] === 0, kind);
    assert.ok(from("leg_l")[0] < 0 && from("leg_r")[0] > 0 && from("leg_l")[2] < 0, kind);
    assert.ok(from("cape")[1] < 0 && from("cape")[0] === 0, kind);
  }
});

test("the body is one piece in Simple and Balanced, never halves; Detailed keeps them single", () => {
  for (const kind of KINDS) for (const words of PRESET_WORDS) {
    const recipe = fixture(kind, words);
    const body = recipe.parts.map((p) => p.name).filter(isBody).sort();
    for (const level of ["simple", "balanced"]) {
      const holding = piecesOf(recipe, groupsOf(recipe, level)).filter((p) => p.names.some(isBody));
      assert.equal(holding.length, 1, `${kind} ${words} ${level}`);
      assert.deepEqual([...holding[0].names].sort(), body);
    }
    for (const piece of piecesOf(recipe, groupsOf(recipe, "detailed"))) assert.equal(piece.names.length, 1);
  }
});

test("the mouth leaves with the face", () => {
  const recipe = fixture("chest", "wizard");
  const balanced = piecesOf(recipe, groupsOf(recipe, "balanced"));
  assert.ok(balanced.find((p) => p.names.includes("head")).names.includes("mouth"));
  const pieces = piecesOf(recipe, groupsOf(recipe, "detailed")), moves = explodeOffsets(pieces, 1);
  const move = (name) => moves[pieces.findIndex((p) => p.names.includes(name))];
  const [mouth, head] = [move("mouth"), move("head")];
  assert.ok(mouth[1] > head[1], "forward, as the eyes go");
  assert.equal(mouth[0], head[0]);
  assert.equal(mouth[2], head[2]);
});

test("names never overlap and stay on the picture", () => {
  const items = Array.from({ length: 20 }, (_, i) => ({ text: `part ${i}`, box: { x0: 150, x1: 190, y0: 100 + (i % 3), y1: 140 }, width: 70 }));
  const placed = placeLabels(items, 360, 350, 20);
  assert.equal(placed.length, 20);
  placed.forEach((a, i) => {
    assert.ok(a.x >= 0 && a.x + a.width <= 360 && a.y >= 0 && a.y + 20 <= 350, a.text);
    for (const b of placed.slice(i + 1)) {
      assert.ok(a.x >= b.x + b.width || b.x >= a.x + a.width || a.y >= b.y + 20 || b.y >= a.y + 20, `${a.text} / ${b.text}`);
    }
  });
});
