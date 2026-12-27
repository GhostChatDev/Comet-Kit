// The wish measurer, run against a pretend AI: no network and no cost.
//   node --test tests/measure.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { measure, recipeIn, runWish } from "../tools/measure_wishes.mjs";

const good = { name: "t", size: [8, 8, 8], parts: [{ name: "a", shape: "box", at: [1, 1, 0], size: [6, 6, 6], colour: "red" }] };
const replies = (...list) => { let i = 0; return async () => list[Math.min(i++, list.length - 1)]; };

test("there are 50 different wishes", () => {
  const all = fs.readFileSync(new URL("../tools/wishes.txt", import.meta.url), "utf8").trim().split("\n");
  assert.equal(new Set(all).size, 50);
});

test("the recipe is found inside chatter and fences", () => {
  assert.deepEqual(recipeIn(`Here you are:\n\`\`\`json\n${JSON.stringify(good)}\n\`\`\`\nEnjoy {it}`), good);
  assert.equal(recipeIn("no recipe here"), null);
});

test("a wrong recipe is sent back with the checker's sentence, then the picture", async () => {
  const seen = [];
  const answers = replies("oops", JSON.stringify({ ...good, size: [4, 4, 4] }), JSON.stringify(good), JSON.stringify(good));
  const result = await runWish("a red box", async (messages) => { seen.push(messages.at(-1).content); return answers(); });
  assert.deepEqual([result.firstTry, result.rounds, result.problem], [false, 4, ""]);
  assert.deepEqual(result.recipe, good);
  assert.match(seen[2], /sticks out/);
  assert.equal(seen[3][1].type, "image_url");
});

test("a run writes recipes, pictures and a report, and a dead AI does not stop it", async (t) => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "wishes-"));
  t.after(() => fs.rmSync(out, { recursive: true, force: true }));
  let calls = 0;
  const ask = async () => { calls += 1; if (calls > 2) throw new Error("the AI endpoint answered 500"); return JSON.stringify(good); };
  t.mock.method(console, "log", () => {});
  const { made, first } = await measure(["a box", "a second box"], out, ask);
  assert.deepEqual([made, first], [1, 1]);
  assert.ok(fs.existsSync(path.join(out, "01.json")) && fs.existsSync(path.join(out, "01.png")));
  assert.match(fs.readFileSync(path.join(out, "report.md"), "utf8"), /\| 02 \| a second box \| no \|/);
});
