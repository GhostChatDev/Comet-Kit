// One list of tools: nothing that makes things may be missing in it.   node --test tests/tools_list.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { computerSentence, listForAI, NOT_MAKERS, SHORTCUTS, TOOLS } from "../site/tools-list.js";
import { joined } from "../site/create/makers.js";
import { buildToolSpecs } from "../mcp/tools.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), there = (file) => fs.existsSync(path.join(root, file));
const LOOKS_LIKE_A_MAKER = /(^|\/)(GUIDE\.md|make[-_a-z0-9]*\.(mjs|py|js|cjs)|Cargo\.toml)$|^site\/[^/]*\.html$|^audio\/[^/]*\.html$/;

test("every maker of the repository is in the list, or is named as none with a reason", () => {
  const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { cwd: root, encoding: "utf8" }).split("\n").filter((f) => LOOKS_LIKE_A_MAKER.test(f) && !f.startsWith("site/create/") && there(f));
  const listed = new Set(TOOLS.flatMap((t) => t.makers));
  assert.deepEqual(files.filter((f) => !listed.has(f) && !Object.hasOwn(NOT_MAKERS, f)), [], "add it to site/tools-list.js");
  assert.deepEqual([...listed, ...Object.keys(NOT_MAKERS)].filter((f) => f !== "site/create.html" && !there(f)), [], "listed, but not there");
  const made = buildToolSpecs().map((s) => s.name).filter((n) => /^make_|^crush$|^change_hero$/.test(n)), named = new Set(TOOLS.flatMap((t) => t.mcp));
  assert.deepEqual(made.filter((n) => !named.has(n)), [], "an AI tool that makes something is in no entry");
  assert.deepEqual([...named].filter((n) => !made.includes(n)), []);
});

test("every entry says what the page, the AI and the terminal need", () => {
  assert.equal(new Set(TOOLS.map((t) => t.id)).size, TOOLS.length);
  for (const t of TOOLS) {
    for (const key of ["id", "name", "for"]) assert.ok(typeof t[key] === "string" && t[key].length > 1, `${t.id}: ${key}`);
    assert.equal(t.examples.length, 3, t.id); assert.ok(t.gives.length && t.checks.length && t.makers.length, t.id); assert.ok(["browser", "computer"].includes(t.runs), t.id);
    for (const c of t.checks) assert.ok(c.says && c.fact && c.want !== undefined, t.id);
    if (t.runs === "computer") { assert.ok(t.needs, t.id); assert.match(computerSentence(t, "a red hut"), /a red hut/); }
    if (t.guide?.includes("/")) assert.ok(there(t.guide), t.guide);
    if (t.page) assert.ok(there(t.page.startsWith("audio/") ? t.page : `site/${t.page}`), t.page);
    assert.ok(listForAI().includes(`- ${t.id}:`));
  }
  assert.deepEqual(SHORTCUTS.filter((s) => TOOLS.filter((t) => t.shortcut === s).length !== 1), [], "one tool behind each small button");
  assert.deepEqual(TOOLS.filter((t) => t.joined).map((t) => t.id).sort(), [...joined].sort(), "joined means: the box has a door to it");
});
