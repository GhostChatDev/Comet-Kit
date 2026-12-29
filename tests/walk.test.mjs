// The walk: planted feet don't slide, joints don't snap or bend the wrong way, the loop closes.
// Run: node --test tests/walk.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { walkPose, TRAVEL } from "../site/character-joints.js";
import { walkRecipe, makeHeroSheet } from "../site/character-walk.js";
import { heroFromWords } from "../site/character-words.js";
import { findProblems } from "../site/recipe-rules.js";

const FRAMES = [0, 1, 2, 3, 4, 5, 6, 7];
const SIDES = ["left", "right"];

test("a planted foot stays on one spot of the ground", () => {
  for (const side of SIDES) {
    let planted = 0;
    for (const i of FRAMES) {
      const now = walkPose(i)[side], next = walkPose(i + 1)[side];
      if (now.lift || next.lift) continue;
      const spot = now.leg.ankle[0], after = next.leg.ankle[0] + TRAVEL[i];
      assert.equal(after, spot, `${side} foot slides between frame ${i} and ${(i + 1) % 8}`);
      planted += 1;
    }
    assert.equal(planted, 4, `${side} foot is down for 5 frames in a row`);
  }
});

test("each foot lifts, one foot is always down, and the body is highest while passing", () => {
  for (const side of SIDES) assert.equal(Math.max(...FRAMES.map((i) => walkPose(i)[side].lift)), 2);
  for (const i of FRAMES) assert.ok(SIDES.some((side) => walkPose(i)[side].lift === 0), `frame ${i}`);
  assert.deepEqual(FRAMES.filter((i) => walkPose(i).bob === 0), [2, 6]);
});

test("knees and elbows stay inside what a body can do, and really bend", () => {
  for (const side of SIDES) {
    const knees = FRAMES.map((i) => walkPose(i)[side].leg.bend);
    const elbows = FRAMES.map((i) => walkPose(i)[side].arm.bend);
    assert.ok(knees.every((a) => a >= 0 && a <= 65), `knee ${knees}`);
    assert.ok(Math.max(...knees) > 45, "the swinging knee folds");
    assert.ok(elbows.every((a) => a >= 0 && a <= 45), `elbow ${elbows}`);
    assert.ok(Math.max(...elbows) > 10, "the elbow bends");
  }
});

test("no joint snaps, and the last frame runs into the first", () => {
  for (const i of FRAMES) {
    for (const side of SIDES) {
      for (const [limb, joints] of [["leg", ["hip", "knee", "ankle"]], ["arm", ["shoulder", "elbow", "wrist"]]]) {
        for (const joint of joints) {
          const [a, b] = [i, i + 1].map((f) => walkPose(f)[side][limb][joint]);
          assert.ok(Math.hypot(b[0] - a[0], b[1] - a[1]) <= 3.3, `${side} ${joint} jumps after frame ${i}`);
        }
      }
    }
  }
});

test("in every frame the bones of each limb touch, for every kind of hero", () => {
  const touch = (a, b) => [0, 1, 2].every((n) => a.at[n] <= b.at[n] + b.size[n] && b.at[n] <= a.at[n] + a.size[n]);
  for (const words of ["knight with a cape", "robot wizard with a hat", "big giant", "tiny robot knight"]) {
    const recipe = walkRecipe(heroFromWords(words));
    assert.deepEqual(findProblems(recipe), [], words);
    for (const i of FRAMES) {
      const part = (name) => recipe.parts.find((p) => p.name === name && p.in[0] === `walk${i}`);
      for (const side of ["l", "r"]) {
        for (const [a, b] of [["leg", "shin"], ["shin", "boot"], ["arm", "fore"], ["fore", "hand"]]) {
          assert.ok(touch(part(`${a}_${side}`), part(`${b}_${side}`)), `${words} frame ${i}: ${a}_${side} and ${b}_${side} come apart`);
        }
      }
    }
  }
});

test("the sheet says how far to move the hero after each frame", () => {
  const sheet = makeHeroSheet("green knight", { scale: 2 });
  assert.deepEqual(sheet.meta.travel, TRAVEL.map((v) => v * 2));
});

test("in the recipe that is drawn, a planted boot keeps its spot over two loops", () => {
  const recipe = walkRecipe(heroFromWords("knight with a cape"));
  for (const name of ["boot_l", "boot_r"]) {
    const boot = (i) => recipe.parts.find((p) => p.name === name && p.in[0] === `walk${i % 8}`);
    let gone = 0;
    for (let i = 0; i < 16; i += 1) {
      const now = boot(i), next = boot(i + 1);
      if (now.at[2] === 0 && next.at[2] === 0) {
        assert.equal(next.at[1] + gone + TRAVEL[i % 8], now.at[1] + gone, `${name} slides after frame ${i}`);
      }
      gone += TRAVEL[i % 8];
    }
  }
});
