import test from "node:test";
import assert from "node:assert/strict";
import { parseAIAnswer } from "../site/ai-handoff.js";

test("hostile-5: submitting the same valid answer twice produces identical recipes without false positives", () => {
  const jsonText = '{"kind": "part", "name": "spacer", "params": {"d": 12}, "parts": []}';

  const res1 = parseAIAnswer(jsonText);
  const res2 = parseAIAnswer(jsonText);

  assert.equal(res1.ok, true);
  assert.equal(res2.ok, true);
  assert.deepEqual(res1.recipe, res2.recipe);
  assert.equal(res1.recipe.name, "spacer");
});
