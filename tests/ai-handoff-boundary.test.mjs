import test from "node:test";
import assert from "node:assert/strict";
import { COPIED_INSTRUCTION_MESSAGE, parseAIAnswer } from "../site/ai-handoff.js";

test("a copied instruction without Make or My wish line is rejected even if it contains kind", () => {
  const guideWithoutBoundary = `# Pixel art
A picture is JSON, sizes in pixels. Reply with JSON only.
\`\`\`json
{"kind":"pixel","name":"knight","size":[18,23],"parts":[]}
\`\`\`
My picture now:
{"kind":"pixel","name":"knight","size":[18,23],"parts":[]}`;

  const result = parseAIAnswer(guideWithoutBoundary);
  assert.equal(result.ok, false);
  assert.equal(result.reason, "instruction");
  assert.equal(result.message, COPIED_INSTRUCTION_MESSAGE);
});
