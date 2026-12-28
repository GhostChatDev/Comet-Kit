import test from "node:test";
import assert from "node:assert/strict";
import { parseAIAnswer } from "../site/ai-handoff.js";

test("hostile-4: empty text, unmatched braces, and braces inside quotes return invalid without throwing", () => {
  // Empty text
  const emptyRes = parseAIAnswer("");
  assert.equal(emptyRes.ok, false);
  assert.equal(emptyRes.reason, "invalid");

  // Unmatched braces
  const unmatchedRes = parseAIAnswer("{ name: 'broken' ");
  assert.equal(unmatchedRes.ok, false);
  assert.equal(unmatchedRes.reason, "invalid");

  // Braces inside quoted string without valid outer object
  const quotedRes = parseAIAnswer('"This is a string with { braces } inside but no JSON object"');
  assert.equal(quotedRes.ok, false);
  assert.equal(quotedRes.reason, "invalid");

  // Braces inside valid JSON string inside a valid object
  const validWithBraceString = '{"name": "bracket with { curly } in name", "size": [10, 10]}';
  const parsedValid = parseAIAnswer(validWithBraceString);
  assert.equal(parsedValid.ok, true);
  assert.equal(parsedValid.recipe.name, "bracket with { curly } in name");
});
