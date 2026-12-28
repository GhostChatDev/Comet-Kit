import test from "node:test";
import assert from "node:assert/strict";
import { COPIED_INSTRUCTION_MESSAGE, parseAIAnswer } from "../site/ai-handoff.js";

test("JSON followed by Make is accepted without a copied-instruction marker", () => {
  const recipe = { kind: "pixel", name: "slime", size: [12, 12], parts: [] };
  const result = parseAIAnswer(`${JSON.stringify(recipe)}\nMake: a green slime`);
  assert.deepEqual(result, { ok: true, recipe });
});

test("Make does not hide a copied instruction when another marker is present", () => {
  const recipe = { kind: "pixel", name: "slime", size: [12, 12], parts: [] };
  const result = parseAIAnswer(`A picture is JSON\n${JSON.stringify(recipe)}\nMake: a green slime`);
  assert.equal(result.ok, false);
  assert.equal(result.reason, "instruction");
  assert.equal(result.message, COPIED_INSTRUCTION_MESSAGE);
});
