import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { tooHeavy } from "../mcp/heavy.mjs";
import { runToolDirect } from "../mcp/tools.mjs";

const balls = (n) => ({ name: "x", size: [64, 64, 64], palette: { red: "#b5402f" }, parts: Array.from({ length: n }, (_, i) => ({ name: `s${i}`, shape: "sphere", at: [i % 40, (i * 7) % 40, (i * 3) % 40], size: [20, 20, 20], colour: "red" })) });

test("200 overlapping balls get a quick word instead of a long wait", async () => {
  assert.match(tooHeavy(balls(200)), /^200 round shapes .* use fewer/);
  const before = performance.now();
  const answer = await runToolDirect("make_3d", { recipe: balls(200) }, { outDir: "/nowhere" });
  assert.ok(answer.isError && /use fewer/.test(answer.content[0].text) && performance.now() - before < 3000);
});

test("no recipe we ship is refused", () => {
  const files = fs.readdirSync(new URL("../templates/", import.meta.url), { recursive: true }).filter((f) => /recipe[^/]*\.json$/.test(f));
  assert.ok(files.length >= 60);
  for (const f of files) assert.equal(tooHeavy(JSON.parse(fs.readFileSync(new URL(`../templates/${f}`, import.meta.url)))), "", f);
  assert.equal(tooHeavy(balls(50)), "");
});
