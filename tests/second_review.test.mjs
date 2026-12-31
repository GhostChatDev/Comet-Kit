// Faults a second reviewer found: each of these failed before its fix.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { frameLoop } from "../site/frame-loop.js";
import { readKit, buildPerson } from "../site/person-kit.js";
import { cutViews } from "../site/photo3d-build.js";
import { runPhotoTool } from "../mcp/tools_photo.mjs";
import { encodePng } from "../mcp/png.mjs";
import { frogViews, paper } from "./photo_views_things.mjs";

test("hiding and showing the page never leaves a second animation loop", () => {
  const waiting = new Map();
  let id = 0, frames = 0;
  const loop = frameLoop(() => { frames += 1; }, (f) => { waiting.set((id += 1), f); return id; }, (i) => waiting.delete(i));
  for (let n = 0; n < 5; n += 1) { loop(true); loop(false); }
  loop(true);
  const due = [...waiting.values()];
  waiting.clear();
  due.forEach((f) => f(0));
  assert.equal(frames, 1);
  assert.equal(waiting.size, 1);
});

test("the eyeballs follow the live eyes slider", () => {
  const bytes = fs.readFileSync(new URL("../site/assets/people/kit.glb", import.meta.url));
  const kit = readKit(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
  const eyes = buildPerson(kit, {}, { morphs: ["eyes"] }).meshes.find((m) => m.mat === "eyes");
  const grown = buildPerson(kit, { sliders: { eyes: 1 } }, { morphs: [] }).meshes.find((m) => m.mat === "eyes");
  eyes.positions.forEach((v, i) => assert.ok(Math.abs(v + eyes.morphs.eyes.positions[i] - grown.positions[i]) < 1e-5));
});

test("two figures side by side are refused, not half used", () => {
  const p = paper(300, 200);
  p.box(40, 20, 100, 180, [200, 40, 40]); p.box(180, 20, 240, 180, [200, 40, 40]);
  assert.throws(() => cutViews({ width: p.width, height: p.height, data: p.rgba }), /Two figures/);
});

test("a choice that three views cannot use is named, not ignored", async () => {
  const dir = fs.mkdtempSync("/tmp/views-"), wide = frogViews();
  fs.writeFileSync(`${dir}/frog.png`, encodePng(wide.width, wide.height, wide.rgba));
  const got = await runPhotoTool({ picture: "frog.png", deep: 2 }, dir, "frog", () => assert.fail("nothing is written"));
  assert.match(got.problem, /"deep" only works with one picture/);
});
