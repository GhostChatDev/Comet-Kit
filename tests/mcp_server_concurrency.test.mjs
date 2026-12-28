// Two calls sent at once to the MCP server must save two separate files.
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

test("concurrent make_sound calls never overwrite the same output file", async (t) => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "comet-conc-"));
  t.after(() => fs.rmSync(out, { recursive: true, force: true }));
  const child = spawn(process.execPath, ["mcp/server.mjs", "--out", out], { stdio: ["pipe", "pipe", "ignore"] });
  t.after(() => child.kill());
  const pending = new Map();
  let buf = "";
  child.stdout.on("data", (chunk) => {
    buf += chunk;
    let nl;
    while ((nl = buf.indexOf("\n")) !== -1) {
      const line = buf.slice(0, nl);
      buf = buf.slice(nl + 1);
      if (!line.trim()) continue;
      const msg = JSON.parse(line);
      pending.get(msg.id)?.(msg.result);
      pending.delete(msg.id);
    }
  });
  const call = (id) => new Promise((resolve) => {
    pending.set(id, resolve);
    child.stdin.write(JSON.stringify({
      jsonrpc: "2.0", id, method: "tools/call",
      params: { name: "make_sound", arguments: { recipe: { kind: "coin", seed: 5 } } },
    }) + "\n");
  });

  const results = await Promise.all(Array.from({ length: 10 }, (_, i) => call(100 + i)));
  const files = results.map((r) => {
    assert.notEqual(r.isError, true, r.content?.[0]?.text);
    return JSON.parse(r.content[0].text).wavPath;
  });
  assert.equal(new Set(files).size, 10, `expected 10 distinct files, got ${files}`);
  for (const f of files) assert.ok(fs.existsSync(f), `missing saved file ${f}`);
});
