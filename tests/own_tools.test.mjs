// The socket for the owner's own tools (mcp/own_tools.mjs): off without a folder, in the list and callable with one, never in the way.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), dir = fs.mkdtempSync(path.join(os.tmpdir(), "comet-own-"));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
fs.writeFileSync(path.join(dir, "door.mjs"), `export const limits = { weigh: 60000 };
export const specs = [{ name: "weigh", description: "Weigh a figure. Example: {\\"figure\\":\\"hero.glb\\"}", inputSchema: { type: "object", properties: { figure: { type: "string", description: "Plain name" } }, required: ["figure"] } }];
export async function run(name, args, { write, n }) { return args.figure === "hero.glb" ? { text: JSON.stringify({ path: write("weighed-" + n + ".txt", Buffer.from("12 kg")).path }) } : { problem: "There is no such figure." }; }`);
function ask(folder, ...lines) {
  const env = { ...process.env }; delete env.COMET_OWN_TOOLS; if (folder) env.COMET_OWN_TOOLS = folder;
  const said = spawnSync(process.execPath, [path.join(ROOT, "mcp", "server.mjs"), "--out", path.join(dir, "out")], { input: `${lines.map((l, i) => JSON.stringify({ jsonrpc: "2.0", id: i + 1, ...l })).join("\n")}\n`, encoding: "utf8", env });
  return { err: said.stderr, answers: said.stdout.trim().split("\n").map((l) => JSON.parse(l)).sort((a, b) => a.id - b.id).map((a) => a.result) };
}
const LIST = { method: "tools/list" }, call = (args) => ({ method: "tools/call", params: { name: "weigh", arguments: args } });
const names = (r) => r.tools.map((t) => t.name);

test("without a folder, and switched off, there is no such tool", () => {
  for (const folder of [undefined, "off"]) { const { answers } = ask(folder, LIST, call({ figure: "hero.glb" })); assert.ok(!names(answers[0]).includes("weigh")); assert.ok(answers[1].isError); assert.match(answers[1].content[0].text, /Unknown tool/); }
});
test("with the folder it is listed beside all the others, works, and refuses paths like every tool", () => {
  const { answers: [list, good, bad, sly] } = ask(dir, LIST, call({ figure: "hero.glb" }), call({ figure: "nobody" }), call({ figure: "hero.glb", path: "/etc" }));
  assert.ok(names(list).includes("weigh")); assert.ok(names(list).includes("make_3d"));
  assert.equal(fs.readFileSync(JSON.parse(good.content[0].text).path, "utf8"), "12 kg"); assert.match(bad.content[0].text, /no such figure/); assert.ok(sly.isError);
});
test("a wrong or broken folder is said, and the other tools still work", () => {
  const broken = path.join(dir, "broken"); fs.mkdirSync(broken); fs.writeFileSync(path.join(broken, "door.mjs"), "export const = ;");
  for (const [folder, words] of [[path.join(dir, "nowhere"), /no door\.mjs/], [broken, /could not be loaded/]]) { const { err, answers } = ask(folder, LIST); assert.match(err, words); assert.ok(names(answers[0]).includes("make_3d")); }
});
test("a tool that says it writes can put its file into the game, under the name the person chose; its time may depend on what is asked", () => {
  const folder = path.join(dir, "writer"), game = path.join(dir, "game"); fs.mkdirSync(folder); fs.mkdirSync(game); fs.writeFileSync(path.join(game, "project.godot"), "");
  fs.writeFileSync(path.join(folder, "door.mjs"), `export const writes = ["thin"], limits = { thin: (args) => (args.slow ? 60000 : 1500) };
export const specs = ["thin", "read"].map((name) => ({ name, description: "Example: {}", inputSchema: { type: "object", properties: {} } }));
export async function run(name, args, { write, n, inGame, name: chosen }) { if (args.wait) await new Promise((d) => setTimeout(d, 4000)); return { text: JSON.stringify({ inGame, path: write((chosen ?? "thin-" + n) + ".txt", Buffer.from("x")).path }) }; }`);
  const thin = (args) => ({ method: "tools/call", params: { name: "thin", arguments: args } }), env = { ...process.env, COMET_OWN_TOOLS: folder };
  const said = spawnSync(process.execPath, [path.join(ROOT, "mcp", "server.mjs"), "--out", path.join(dir, "out2"), "--project", game], { input: `${[LIST, thin({ into: "art", as: "hero" }), thin({}), thin({ wait: true }), thin({ wait: true, slow: true })].map((l, i) => JSON.stringify({ jsonrpc: "2.0", id: i + 1, ...l })).join("\n")}\n`, encoding: "utf8", env });
  const [list, into, plain, late, slow] = said.stdout.trim().split("\n").map((l) => JSON.parse(l)).sort((a, b) => a.id - b.id).map((a) => a.result);
  const has = (name) => Object.hasOwn(list.tools.find((t) => t.name === name).inputSchema.properties, "into"); assert.ok(has("thin") && !has("read"));
  assert.ok(!into.isError, into.content[0].text); assert.equal(fs.readFileSync(path.join(game, "art", "hero.txt"), "utf8"), "x"); assert.equal(JSON.parse(into.content[0].text).inGame, true);
  assert.equal(JSON.parse(plain.content[0].text).inGame, false); assert.ok(late.isError, "stopped after its own short time"); assert.ok(!slow.isError, slow.content[0].text);
});
