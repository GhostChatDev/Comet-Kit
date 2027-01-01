// The crusher's door: with the program it gives the light figure and counts again; without it nothing is made and one sentence says what to do.
// The program itself is tested by crusher/check.sh; here a small stand-in plays it.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { callTool } from "../mcp/server.mjs";
import { elsewhere } from "../site/create/agent.js";
import { folder } from "../site/create/kit.js";
import { makeAndMeasure } from "../site/create/makers.js";

const root = path.join(import.meta.dirname, ".."), HEAVY = path.join(root, "site/things/chair-toy.glb"), LIGHT = path.join(root, "site/things/chair-low.glb");
const PLAN = [{ says: "fewer than 1000 triangles", fact: "triangles", want: [1, 1000] }];
function set(t, { light = LIGHT, names = ["outline", "colours", "no cracks"], ok = true } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "comet-crusher-door-")), program = path.join(dir, "stand-in"), old = process.env.COMET_CRUSHER;
  t.after(() => { folder.out = null; if (old === undefined) delete process.env.COMET_CRUSHER; else process.env.COMET_CRUSHER = old; fs.rmSync(dir, { recursive: true, force: true }); });
  fs.copyFileSync(HEAVY, path.join(dir, "hero.glb"));
  const said = JSON.stringify({ passed: ok, steps: [], files: ["light", "web"].map((k) => ({ file: `hero-${k}.glb`, passed: ok, notCheckedHere: "Godot", checks: names.map((name) => ({ name, ok, words: "98% or more" })) })) });
  fs.writeFileSync(program, `#!${process.execPath}\nconst fs = require("fs"), work = process.argv[3];\nfor (const k of ["light", "web"]) fs.copyFileSync(${JSON.stringify(light)}, work + "/hero-" + k + ".glb");\nfs.writeFileSync(work + "/hero-before-after.png", "picture");\nconsole.log(${JSON.stringify(said)}); process.exit(${ok ? 0 : 1});`, { mode: 0o755 });
  process.env.COMET_CRUSHER = program; folder.out = dir; return dir;
}
const wrong = (made) => made.lines.filter((l) => l.ok !== true).map((l) => [l.fact, l.ok]);

test("with the program: the light figure, counted again, and every line green", async (t) => {
  const dir = set(t), made = await makeAndMeasure("crusher", { kind: "crusher", figure: "hero.glb", triangles: 300 }, PLAN); assert.ok(!made.problem, made.problem); assert.deepEqual(wrong(made), []);
  assert.equal(made.facts.triangles, 276); assert.equal(made.facts["triangles before"], 8432); assert.ok(made.facts.megabytes < made.facts["megabytes before"]); assert.deepEqual(Object.keys(made.files), ["GLB", "Web", "PNG"]);
  assert.deepEqual(fs.readdirSync(dir).sort(), ["hero.glb", "stand-in"], "the door itself writes nothing beside the person's file");
  const answer = await callTool("check_plan", { tool: "crusher", recipe: { kind: "crusher", figure: "hero.glb" }, plan: PLAN }, { outDir: dir, project: null, counter: 1 }); assert.ok(!answer.isError, answer.content[0].text); assert.equal(JSON.parse(answer.content[0].text).finished, true);
});

test("what was not measured is never green, and a file that is not lighter is red", async (t) => {
  set(t, { light: HEAVY, names: ["outline"] }); const made = await makeAndMeasure("crusher", { kind: "crusher", figure: "hero.glb", wheels: 4 });
  assert.deepEqual(wrong(made), [["colours stay", null], ["fewer triangles", false], ["words not understood", false]]);
});

test("a check of the crusher that fails means: nothing was made", async (t) => { set(t, { ok: false }); const made = await makeAndMeasure("crusher", { kind: "crusher", figure: "hero.glb" }); assert.match(made.problem, /NOT READY, nothing was saved/); assert.ok(!made.files); });

test("without the program, and in the page: one plain sentence, no second question to the AI", async (t) => {
  set(t); process.env.COMET_CRUSHER = "/nowhere/crush"; const made = await makeAndMeasure("crusher", { kind: "crusher", figure: "hero.glb", triangles: 3000 }); assert.match(made.problem, /not built on this computer/); assert.match(made.sentence, /about 3000 triangles/); assert.match(made.sentence, /ask me before you install/); assert.ok(!made.files && !made.facts);
  const page = elsewhere("crusher", "make hero.glb light"); assert.match(page.stop, /needs Rust on your computer, so nothing was made/); assert.match(page.sentence, /make hero\.glb light/);
});

test("only plain file names, never a path", async (t) => { set(t); for (const file of ["../hero.glb", "/etc/hero.glb", "hero.png", 4, undefined]) assert.ok((await makeAndMeasure("crusher", { kind: "crusher", figure: file })).problem, String(file)); });
