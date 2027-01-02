// Names that break files: an emoji cut in half, and names that Windows keeps for itself.   node --test tests/break_names.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { fileName, notDevice, shortName } from "../site/plain-name.js";
import { readGame } from "../site/create/game-rules.js";
import { readPerson } from "../site/facet/person-recipe.js";
import { unzipped as unzip } from "../site/create/unzip.js";
import { buildPack } from "../site/pack.js";
import { nodeEngines } from "../mcp/tools_pack.mjs";

const whole = (text) => text.isWellFormed(), cow = "The small farm of Bella and her animals🐄", tree = { name: "tree", role: "thing", tool: "house", recipe: { kind: "house", of: "tree", look: "toy" } };

test("a long name is cut between two letters, never through an emoji, and a broken one is mended", () => {
  for (let n = 30; n < 45; n += 1) assert.ok(whole(shortName(`${"x".repeat(n)}🐄🐄`)), `${n}`);
  assert.equal(shortName(cow), cow); assert.ok(whole(shortName("cow \ud83d"))); assert.equal(shortName(undefined), "");
});

test("the name of a game and of a person stays whole", () => {
  const { game, problem } = readGame({ kind: "game", name: cow, style: "toy", things: [tree] }); assert.ok(!problem, problem); assert.equal(game.name, cow);
  const read = readPerson({ kind: "person", name: `he small farmer Bella from the big farm🐄 and more` }); assert.ok(whole((read.person ?? read).name ?? ""), JSON.stringify(read).slice(0, 200));
});

test("no file or folder gets a name that Windows keeps for itself", async () => {
  for (const name of ["CON", "nul", "Aux", "com1", "LPT9"]) assert.notEqual(fileName(name).toLowerCase(), name.toLowerCase());
  assert.equal(fileName("Red Barn!"), "red_barn"); assert.equal(fileName("", "song", "-"), "song"); assert.equal(notDevice("console"), "console");
  const { zip, problems } = await buildPack([{ name: "con", size: [4, 4, 4], parts: [{ name: "b", shape: "box", at: [0, 0, 0], size: [4, 4, 4], colour: "red" }] }], nodeEngines());
  assert.deepEqual(problems, []); const names = (await unzip(zip)).map((f) => f.name); assert.ok(names.length > 5); assert.deepEqual(names.filter((f) => f.split("/").some((p) => /^con(\.|$)/i.test(p))), []);
});
