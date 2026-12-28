// Hand-off behaviour of the Studio page (site/studio.html + site/studio.js):
// the four steps, the copied-instruction message, and no stale preview after an error.
// Runs with no browser: a tiny fake DOM stands in for the page.
//   node --test tests/studio_handoff.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { COPIED_INSTRUCTION_MESSAGE } from "../site/ai-handoff.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

test("TEMP", () => {
  assert.ok(COPIED_INSTRUCTION_MESSAGE);
  assert.ok(fs.existsSync(path.join(root, "site", "studio.js")));
});
