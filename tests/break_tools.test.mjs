// Faults of the AI tools that a bug scan found by breaking them on purpose, each kept from coming back.   node --test tests/break_tools.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runToolDirect } from "../mcp/tools.mjs";
import { findProblems } from "../site/recipe-rules.js";

const root = fileURLToPath(new URL("..", import.meta.url)), cube = { name: "a", size: [8, 8, 8], parts: [{ name: "b", shape: "box", at: [1, 1, 1], size: [6, 6, 6], colour: "red" }] };
const room = (t) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), "comet-break-")); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; };
const call = async (name, args, outDir) => { const got = await runToolDirect(name, args, { outDir, counter: 1 }); return { bad: Boolean(got.isError), text: got.content[0].text }; };

/** Lines in, lines out, of the real server. */
async function talk(lines, { env = {}, wait = 1 } = {}) {
  const own = fs.mkdtempSync(path.join(os.tmpdir(), "comet-talk-")), child = spawn(process.execPath, [path.join(root, "mcp/server.mjs"), "--out", own], { env: { ...process.env, ...env } });
  let out = "", err = ""; child.stderr.on("data", (d) => { err += d; });
  const enough = new Promise((done) => { child.stdout.on("data", (d) => { out += d; if (out.split("\n").length > wait) done(); }); setTimeout(done, 15000).unref(); });
  for (const line of lines) child.stdin.write(`${line}\n`);
  await enough; child.kill(); fs.rmSync(own, { recursive: true, force: true }); return { lines: out.split("\n").filter(Boolean), err };
}

test("a colour or a measure may be called path or out; a file path is still refused", async (t) => {
  const out = room(t), bridge = JSON.parse((await call("get_template", { id: "stone_bridge" }, out)).text).recipe;
  assert.equal((await call("check_recipe", { recipe: bridge }, out)).bad, false);
  assert.match((await call("make_3d", { recipe: cube, path: "/etc/x" }, out)).text, /Do not pass "path"/);
  assert.match((await call("check_recipe", { recipe: { ...cube, outdir: "x" } }, out)).text, /Do not pass "outdir"/);
});

test("a wrong, missing or misspelt argument is said, never passed over", async (t) => {
  const out = room(t);
  assert.match((await call("make_3d", { recipe: cube, height: 20 }, out)).text, /"height".*heightCm/);
  assert.match((await call("make_song", { length: 10, tempo: 90 }, out)).text, /make_song/);
  assert.match((await call("check_recipe", { recipe: JSON.stringify(cube) }, out)).text, /"recipe".*object/);
  assert.match((await call("make_sheet", { recipe: cube, direction: 8 }, out)).text, /"direction"/);
  assert.deepEqual(fs.readdirSync(out), [], "nothing was made");
});

test("check_plan is never finished with a plan it could not read or a line nobody measured", async (t) => {
  const out = room(t), coin = { tool: "sound", recipe: { kind: "coin", length: 0.7 } }, line = { says: "0.7 seconds", fact: "length", want: 0.7 };
  for (const plan of [JSON.stringify([line]), line]) assert.match((await call("check_plan", { ...coin, plan }, out)).text, /"plan".*list/);
  const finished = async (plan) => JSON.parse((await call("check_plan", { ...coin, plan }, out)).text).finished;
  assert.equal(await finished([line]), true); assert.equal(await finished([line, { says: "broken" }]), false); assert.equal(await finished([line, { says: "it smells", fact: "smell", want: "good" }]), false);
});

test("open_step opens every STEP file it lists, whatever it is called", async (t) => {
  const out = room(t), made = JSON.parse((await call("make_part", { recipe: { kind: "part", name: "motor_mounting_bracket_long", parts: [{ name: "base", shape: "box", at: [0, 0, 0], size: [20, 10, 5] }] } }, out)).text);
  const step = fs.readdirSync(out).find((f) => f.endsWith(".step")); assert.ok(step, JSON.stringify(made));
  for (const name of ["Bracket v2.step", "bracket (1).step", "M5x0.8.step", "Gehäuse.step", `${"long-".repeat(12)}.step`]) fs.copyFileSync(path.join(out, step), path.join(out, name));
  for (const name of JSON.parse((await call("open_step", {}, out)).text).files) { const got = await call("open_step", { step: name }, out); assert.equal(got.bad, false, `${name}: ${got.text}`); assert.equal(JSON.parse(got.text).recipe.parts[0].step, name); }
});

test("null in a recipe is refused in plain words, the same in JavaScript and Python", () => {
  const wrong = ["palette", "states", "fps"].map((k) => ({ ...cube, [k]: null })).concat(["top", "round", "noise", "seed", "cut", "glow", "shadow", "along", "mirror"].map((k) => ({ ...cube, parts: [{ ...cube.parts[0], [k]: null }] })));
  const py = spawnSync("python3", ["-c", "import json,sys; from recipe_rules import find_problems; print(json.dumps([bool(find_problems(r)) for r in json.load(sys.stdin)]))"], { cwd: root, input: JSON.stringify(wrong), encoding: "utf8" });
  assert.deepEqual(wrong.map((r) => findProblems(r).length > 0), JSON.parse(py.stdout), py.stderr); assert.ok(wrong.every((r) => findProblems(r).length));
});

test("messages in a list and messages that are none get an answer; odd tool names are unknown tools", { timeout: 40000 }, async () => {
  const { lines } = await talk(['[{"jsonrpc":"2.0","id":1,"method":"ping"},{"jsonrpc":"2.0","id":2,"method":"ping"}]', "[]", "5", '{"jsonrpc":"2.0","id":3,"method":"initialize","params":{"protocolVersion":"banana"}}', '{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"toString","arguments":{}}}'], { wait: 5 });
  const all = lines.map((l) => JSON.parse(l)), by = (id) => all.find((m) => m.id === id);
  assert.deepEqual(all.find(Array.isArray).map((m) => m.id), [1, 2]); assert.equal(all.filter((m) => m.error?.code === -32600).length, 2);
  assert.match(by(3).result.protocolVersion, /^\d{4}-/); assert.match(by(4).result.content[0].text, /Unknown tool/);
});

test("an own tool that prints, or a door with faults, does not harm the other tools", { timeout: 60000 }, async (t) => {
  const door = (text) => { const dir = room(t); fs.writeFileSync(path.join(dir, "door.mjs"), text); return { COMET_OWN_TOOLS: dir }; };
  const spec = '{ name: "my_tool", description: "mine", inputSchema: { type: "object", properties: {} } }', list = '{"jsonrpc":"2.0","id":1,"method":"tools/list"}', use = '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"my_tool","arguments":{}}}';
  const loud = await talk([list, use], { wait: 2, env: door(`console.log("hello from the door"); export const specs = [${spec}]; export const run = async () => { console.log("working"); return { text: "done" }; };`) });
  for (const line of loud.lines) JSON.parse(line); assert.match(loud.lines.join("\n"), /"done"/);
  for (const bad of [`export const limits = null; export const specs = [${spec}]; export const run = async () => ({ text: "done" });`, 'export const specs = [{ name: "make_mine", description: "x" }]; export const run = async () => null;', `export const specs = [${spec}];`]) {
    const got = await talk([list, '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"list_tools","arguments":{}}}'], { wait: 2, env: door(bad) });
    const all = got.lines.map((l) => JSON.parse(l)); assert.ok(all.find((m) => m.id === 1).result.tools.length > 20, bad); assert.ok(!all.find((m) => m.id === 2).result.isError, bad);
  }
});
