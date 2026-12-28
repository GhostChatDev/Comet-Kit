import test from "node:test";
import assert from "node:assert/strict";
import { parseAIAnswer } from "../site/ai-handoff.js";

test("hostile-3: multiple JSON objects after Make/My wish boundary uses the last one", () => {
  const text = `# Machine parts
A part is JSON, sizes in millimetres. Reply with JSON only.
\`\`\`json
{"kind":"part","name":"example_bracket","params":{"w":60},"parts":[]}
\`\`\`
Make: a wall hook
Here is step 1 draft:
{"kind":"part","name":"draft_hook","params":{"w":20},"parts":[]}
And here is the final answer:
{"kind":"part","name":"final_hook","params":{"w":45},"parts":[]}`;

  const result = parseAIAnswer(text);
  assert.equal(result.ok, true);
  assert.equal(result.recipe.name, "final_hook");
  assert.equal(result.recipe.params.w, 45);
});
