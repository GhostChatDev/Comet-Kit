// Twist must move complete joint chains, not only one box. Run: node --test tests/limb_twist.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { walkPose } from "../site/character-joints.js";
import { walkRecipe } from "../site/character-walk.js";
import { heroFromWords } from "../site/character-words.js";

test("shoulder twist carries the elbow, wrist and hand together", () => {
  for (let i = 0; i < 8; i += 1) {
    const pose = walkPose(i);
    for (const side of ["left", "right"]) {
      const turn = (side === "left" ? -pose.twist : pose.twist) || 0; // the chest turns against the hips
      const arm = pose[side].arm;
      assert.equal(arm.shoulder[0] || 0, turn, `frame ${i}: ${side} shoulder follows the chest`);
      assert.equal(arm.wrist[0] || 0, -pose[side].leg.ankle[0] || 0, `frame ${i}: ${side} hand swings opposite its leg`);
    }
  }

  const base = heroFromWords("green knight");
  const recipe = walkRecipe(base);
  for (let i = 0; i < 8; i += 1) {
    for (const side of ["l", "r"]) {
      const offset = (name) => {
        const now = recipe.parts.find((p) => p.name === name && p.in[0] === `walk${i}`);
        const before = base.parts.find((p) => p.name === name);
        return now.at[1] - before.at[1];
      };
      assert.ok(Math.abs(offset(`arm_${side}`) - offset(`chest_${side}`)) <= 1, `frame ${i}: arm_${side} stays on its chest half`);
      const pose = walkPose(i)[side === "l" ? "left" : "right"].arm;
      assert.equal(offset(`arm_${side}`) || 0, Math.round((pose.shoulder[0] + pose.elbow[0]) / 2) || 0);
      assert.equal(offset(`fore_${side}`) || 0, Math.round((pose.elbow[0] + pose.wrist[0]) / 2) || 0);
      assert.equal(offset(`hand_${side}`) || 0, pose.wrist[0] || 0);
    }
  }
});

test("each moving hip half carries its leg root", () => {
  for (let i = 0; i < 8; i += 1) {
    const pose = walkPose(i);
    assert.equal(pose.left.leg.hip[0], pose.twist, `frame ${i}: left thigh stays under left hip`);
    assert.equal(pose.right.leg.hip[0], pose.twist === 0 ? 0 : -pose.twist, `frame ${i}: right thigh stays under right hip`);
  }
});
