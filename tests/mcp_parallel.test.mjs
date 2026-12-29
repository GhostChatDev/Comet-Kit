// Two MCP calls at the same moment must never overwrite one file.
//   node --test tests/mcp_parallel.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import readline from "node:readline";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SERVER = path.join(ROOT, "mcp", "server.mjs");

function makeClient(outDir) {
  const child = spawn(process.execPath, [SERVER, "--out", outDir], { stdio: ["pipe", "pipe", "pipe"] });
  let nextId = 1;
  const pending = new Map();
  const stderr = [];
  child.stderr.on("data", (d) => stderr.push(String(d)));
  readline.createInterface({ input: child.stdout }).on("line", (line) => {
    if (!line.trim()) return;
    const msg = JSON.parse(line);
    const p = pending.get(msg.id);
    if (p) { pending.delete(msg.id); clearTimeout(p.timer); msg.error ? p.reject(new Error(msg.error.message)) : p.resolve(msg.result); }
  });
  const request = (method, params = {}, timeoutMs = 25000) => new Promise((resolve, reject) => {
    const id = nextId++;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`timeout on ${method}; stderr=${stderr.join("")}`)); }, timeoutMs);
    pending.set(id, { resolve, reject, timer });
    child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
  });
  return { child, request };
}

const textOf = (res) => res.content.find((c) => c.type === "text")?.text || "";

test("two MCP calls at the same moment give two different files", async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "comet-kit-parallel-"));
  const outDir = path.join(tmp, "out");
  const c = makeClient(outDir);
  t.after(() => {
    try { c.child.kill("SIGKILL"); } catch { /* gone */ }
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  await c.request("initialize", { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "test", version: "1" } });

  // Send both calls before awaiting either, so they run at the same moment.
  const args = { name: "make_sound", arguments: { recipe: { kind: "sword", material: "rusty", weight: "heavy", seed: 7 } } };
  const [a, b] = await Promise.all([
    c.request("tools/call", args),
    c.request("tools/call", args),
  ]);
  assert.notEqual(a.isError, true, textOf(a));
  assert.notEqual(b.isError, true, textOf(b));

  const pathA = JSON.parse(textOf(a)).wavPath;
  const pathB = JSON.parse(textOf(b)).wavPath;
  assert.ok(pathA && pathB, "both calls returned a wav path");
  assert.notEqual(pathA, pathB, "same-moment calls must not share one file name");
  assert.ok(fs.statSync(pathA).size > 0, "first file exists and is not empty");
  assert.ok(fs.statSync(pathB).size > 0, "second file exists and is not empty");
  assert.deepEqual(fs.readFileSync(pathA), fs.readFileSync(pathB), "same recipe, same bytes in both files");

  const leftovers = fs.readdirSync(outDir).filter((f) => f.includes(".tmp-"));
  assert.deepEqual(leftovers, [], "no temp files left behind");

  c.child.kill("SIGKILL");
});

// Two separate server processes can count the same names. They must still
// never overwrite each other: the second write takes the next free name.
test("two servers sharing one folder never overwrite each other's files", async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "comet-kit-shared-"));
  const outDir = path.join(tmp, "out");
  const c1 = makeClient(outDir);
  const c2 = makeClient(outDir);
  t.after(() => {
    try { c1.child.kill("SIGKILL"); } catch { /* gone */ }
    try { c2.child.kill("SIGKILL"); } catch { /* gone */ }
    fs.rmSync(tmp, { recursive: true, force: true });
  });
  for (const c of [c1, c2]) await c.request("initialize", { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "test", version: "1" } });

  // Different seeds, so the bytes differ and an overwrite is visible.
  const call = (seed) => ({ name: "make_sound", arguments: { recipe: { kind: "sword", material: "rusty", weight: "heavy", seed } } });
  const [a, b] = await Promise.all([
    c1.request("tools/call", call(7)),
    c2.request("tools/call", call(9)),
  ]);
  assert.notEqual(a.isError, true, textOf(a));
  assert.notEqual(b.isError, true, textOf(b));
  const pathA = JSON.parse(textOf(a)).wavPath;
  const pathB = JSON.parse(textOf(b)).wavPath;
  assert.ok(pathA && pathB, "both servers returned a wav path");
  assert.notEqual(pathA, pathB, "two servers must not share one file name");
  assert.ok(fs.statSync(pathA).size > 0, "first server's file exists");
  assert.ok(fs.statSync(pathB).size > 0, "second server's file exists");
  assert.notDeepEqual(fs.readFileSync(pathA), fs.readFileSync(pathB), "a later write must not overwrite the earlier file");
});
