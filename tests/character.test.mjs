// Words -> hero recipe -> 8-frame walk -> sprite sheet, all deterministic and problem-free.
// Run: node --test tests/character.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { heroFromWords, HERO_SIZE } from "../site/character-words.js";
import { walkRecipe, walkOffsets, makeHeroSheet, WALK_STATES } from "../site/character-walk.js";
import { findProblems } from "../site/recipe-rules.js";
import { buildProblems } from "../site/recipe-frames.js";
import { voxelizeRecipe } from "../site/recipe-voxels.js";

const WORD_SETS = [
  "blue knight with a red cape and helmet",
  "purple wizard with a hat and hair",
  "small green robot",
  "big orange cape hero",
  "pink tiny knight in gold",
  "xyzzy blorp unknown words",
  "",
];

function minZOf(vox) {
  const { rgb, w, l, h } = vox;
  for (let z = 0; z < h; z += 1) {
    for (let y = 0; y < l; y += 1) {
      for (let x = 0; x < w; x += 1) if (rgb[z * l * w + y * w + x]) return z;
    }
  }
  return -1;
}

test("heroFromWords makes valid recipes inside 64 per side for many word sets", () => {
  for (const words of WORD_SETS) {
    const recipe = heroFromWords(words);
    assert.ok(recipe.size.every((n) => n >= 1 && n <= 64));
    assert.deepEqual(recipe.size, HERO_SIZE);
    assert.deepEqual(findProblems(recipe), [], words);
    assert.deepEqual(buildProblems(recipe), [], words);
  }
});

test("colours change the palette and hero types change the parts", () => {
  const red = heroFromWords("red knight");
  const blue = heroFromWords("blue knight");
  assert.notDeepEqual(red.palette, blue.palette);
  const wizard = heroFromWords("wizard with a hat");
  assert.ok(wizard.parts.some((p) => p.name === "hat_top" || p.name === "brim"));
  const robot = heroFromWords("robot");
  assert.ok(robot.parts.some((p) => p.name === "antenna"));
  const plainA = heroFromWords("nobody knows these words qqq");
  const plainB = heroFromWords("nobody knows these words qqq");
  assert.deepEqual(plainA, plainB, "same words give the same recipe twice");
});

test("walk states exist with parts using in, arms and legs swing opposite, feet stay planted", () => {
  const base = heroFromWords("blue knight with a red cape");
  const recipe = walkRecipe(base);
  assert.deepEqual(recipe.states, WALK_STATES);
  assert.deepEqual(findProblems(recipe), []);
  assert.deepEqual(buildProblems(recipe), []);

  for (let i = 0; i < 8; i += 1) {
    const state = WALK_STATES[i];
    const shown = recipe.parts.filter((p) => !p.in || p.in.includes(state));
    assert.ok(shown.length >= 4, `state ${state} shows parts`);
    // Every part belongs to exactly one frame, and each frame shows the whole hero once, in that frame's pose.
    assert.ok(recipe.parts.every((p) => p.in?.length === 1 && WALK_STATES.includes(p.in[0])), "each part names one walk frame");
    assert.deepEqual(shown.map((p) => p.name), base.parts.map((p) => p.name), `${state} shows each part once`);
    const pose = walkOffsets(i);
    for (const [name, dy] of [["boot_l", pose.leftLegY], ["boot_r", pose.rightLegY], ["hand_l", pose.leftArmY], ["hand_r", pose.rightArmY]]) {
      const [now, still] = [shown, base.parts].map((list) => list.find((p) => p.name === name));
      assert.equal(now.at[1], still.at[1] + dy, `${state}: ${name} is where this frame puts it`);
    }
    const vox = voxelizeRecipe(recipe, { state });
    assert.equal(minZOf(vox), 0, `${state}: lowest voxel touches the ground z=0 (never floats)`);
    // One foot on ground: boots are at z = 0 with whole height 3.
    const boots = shown.filter((p) => p.name.startsWith("boot_"));
    assert.ok(boots.some((b) => b.at[2] === 0), `${state}: a boot sits on the ground`);
  }
  // Opposite arm and leg swing:
  for (let i = 0; i < 4; i += 1) {
    const o = walkOffsets(i);
    assert.equal(o.leftLegY, -o.rightLegY);
    assert.equal(o.leftArmY, -o.leftLegY);
  }
  // Body bob is at most 1 voxel across the loop:
  const bobs = WALK_STATES.map((_, i) => walkOffsets(i).bob);
  assert.ok(bobs.every((b) => b === 0 || b === 1));
  assert.ok(new Set(bobs).size === 2, "bob alternates between 0 and 1");
});

test("loop flows smoothly: frame 7 to frame 0 is no bigger a jump than other steps", () => {
  const strides = WALK_STATES.map((_, i) => walkOffsets(i).stride);
  const steps = strides.map((s, i) => Math.abs(strides[(i + 1) % 8] - s));
  const wrapStep = Math.abs(strides[0] - strides[7]);
  assert.ok(wrapStep <= Math.max(...steps.slice(0, 7)), "frame 7 -> frame 0 is continuous");
  assert.deepEqual(strides, [0, 2, 3, 2, 0, -2, -3, -2]);
});

test("makeHeroSheet returns walk rows per facing and differs between frames", () => {
  const a = makeHeroSheet("green knight with a cape", { directions: 4, scale: 1 });
  assert.equal(a.problems.length, 0);
  assert.equal(a.meta.kind, "pixel");
  assert.equal(a.meta.rows.length, 4);
  assert.deepEqual(a.meta.rows.map((r) => r.view), ["down", "left", "up", "right"]);
  for (const row of a.meta.rows) {
    assert.equal(row.clip, "walk");
    assert.equal(row.frames, 8);
    assert.ok(row.fps > 0);
  }
  assert.ok(a.rgba.some((v) => v !== 0), "sheet is not blank");
  // Two frames of the down row must have different pixels (hero is walking, not frozen).
  const [cw, ch] = a.meta.cell;
  const f0 = (r, c) => { let sum = 0; for (let y = 0; y < ch; y += 1) for (let x = c * cw; x < (c + 1) * cw; x += 1) sum += a.rgba[((r * ch + y) * a.width + x) * 4 + 3]; return sum; };
  assert.notEqual(f0(0, 1), f0(0, 3), "walk frames differ");
  const b = makeHeroSheet("green knight with a cape", { directions: 4, scale: 1 });
  assert.deepEqual(b.meta, a.meta);
  assert.deepEqual(Buffer.from(b.rgba), Buffer.from(a.rgba), "same sheet output twice");
});
