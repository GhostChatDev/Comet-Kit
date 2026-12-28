import test from "node:test";
import assert from "node:assert/strict";
import { COPIED_INSTRUCTION_MESSAGE, parseAIAnswer } from "../site/ai-handoff.js";

const thingInstruction = `# Recipes
A recipe is JSON; each part is a solid shape of voxels. Reply with JSON only.
\`\`\`json
{"name":"shed","size":[24,20,22],"parts":[]}
\`\`\`
Make: a tiny windmill with a blue roof`;

const partInstruction = `# Machine parts
A part is JSON, sizes in millimetres. Reply with JSON only.
\`\`\`json
{"kind":"part","name":"bracket","params":{"w":60},"parts":[]}
\`\`\`
My part now:
{"kind":"part","name":"bracket","params":{"w":60},"parts":[]}

Make: a wall hook`;

const pixelInstruction = `# Pixel art
A picture is JSON, sizes in pixels. Reply with JSON only.
\`\`\`json
{"kind":"pixel","name":"knight","size":[18,23],"parts":[]}
\`\`\`
My picture now:
{"kind":"pixel","name":"knight","size":[18,23],"parts":[]}

Make: a green slime`;

const soundInstruction = `Write sound-effect recipes for a math-only sound machine.
Example: {"kind":"sword","weight":"heavy"}
My current recipe: {"kind":"sword","seed":7}
My wish: a soft chime`;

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

test("a plain AI JSON answer is accepted", () => {
  const recipe = { kind: "pixel", name: "slime", size: [12, 12], parts: [] };
  const result = parseAIAnswer(`Here is your picture:\n\`\`\`json\n${JSON.stringify(recipe)}\n\`\`\``);
  assert.deepEqual(result, { ok: true, recipe });
});

test("an AI answer after a copied instruction is accepted", () => {
  const recipe = { kind: "part", name: "hook", params: { w: 40 }, parts: [] };
  const result = parseAIAnswer(`${partInstruction}\nHere is the answer:\n${JSON.stringify(recipe)}`);
  assert.deepEqual(result, { ok: true, recipe });
});

test("JSON inside a string does not confuse the parser", () => {
  const recipe = { kind: "thing", name: "brace", parts: [{ name: "a } brace", shape: "box" }] };
  const result = parseAIAnswer(JSON.stringify(recipe));
  assert.deepEqual(result, { ok: true, recipe });
});

test("text without JSON has a normal invalid-answer result", () => {
  const result = parseAIAnswer("I do not have a recipe for that.");
  assert.equal(result.ok, false);
  assert.equal(result.reason, "invalid");
});
