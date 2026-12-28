import test from "node:test";
import assert from "node:assert/strict";
import { COPIED_INSTRUCTION_MESSAGE, parseAIAnswer } from "../site/ai-handoff.js";

test("hostile-2: copied instruction with kind in example but no boundary rejects", () => {
  const copiedInstruction = `# Machine parts
A part is JSON, sizes in millimetres. Reply with JSON only.
\`\`\`json
{"kind":"part","name":"bracket","params":{"w":60},"parts":[]}
\`\`\`
My part now:
{"kind":"part","name":"bracket","params":{"w":60},"parts":[]}`;

  const result = parseAIAnswer(copiedInstruction);
  assert.equal(result.ok, false);
  assert.equal(result.reason, "instruction");
  assert.equal(result.message, COPIED_INSTRUCTION_MESSAGE);
});
