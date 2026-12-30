// The workshop as a workspace: one panel and a tool bar; rounded boxes built once, in slices.
// node --test tests/hero_workshop.test.mjs     (the screen itself: hero_browser.test.mjs)
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { buildLook, warm } from "../site/look-build.js";
import { loadManifold } from "../cad/shapes.mjs";
import { heroOf } from "../site/cast.js";
import { dress } from "../site/looks.js";

const html = fs.readFileSync(new URL("../site/workshop.html", import.meta.url), "utf8");

test("every tool in the bar has its part of the one panel, with Undo and Redo", () => {
  const tools = [...html.matchAll(/data-go="(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(tools, ["hero", "swap", "parts", "move"]);
  for (const id of tools) assert.match(html, new RegExp(`data-tool="${id}"`), id);
  for (const id of ["panel", "undo", "redo"]) assert.match(html, new RegExp(`id="${id}"`), id);
  assert.match(fs.readFileSync(new URL("../site/workshop.css", import.meta.url), "utf8"), /100dvh/);
});

test("warming builds a block hero in slices, and the hero comes out the same", async () => {
  const M = await loadManifold();
  const drawn = dress(heroOf("knight"), "blocks");
  const volumes = () => buildLook(M, drawn).map((p) => { const v = [p.name, Math.round(p.solid.volume())]; p.solid.delete(); return v; });
  const cold = volumes();
  const clock = performance.now.bind(performance);
  let time = 0, turns = 0;
  performance.now = () => { time += 40; return time; }; // every box counts as slow
  const counting = setInterval(() => { turns += 1; }, 0);
  try { await warm(M, dress(heroOf("wizard"), "blocks")); } finally { performance.now = clock; clearInterval(counting); }
  assert.ok(turns > 0, "other work had a turn while it was warming");
  await warm(M, drawn);
  assert.deepEqual(volumes(), cold);
});

test("the Move tool has every move of the Moves page, and an open tool gets more of a phone", async () => {
  const { createMoves } = await import("../site/workshop-moves.js");
  const made = [], row = { children: [], replaceChildren: (...c) => made.push(...c) };
  globalThis.document = { getElementById: (id) => (id === "moves" ? row : { addEventListener() {} }) };
  createMoves({ button: (label) => label, viewer: {} });
  delete globalThis.document;
  assert.deepEqual(made, ["Still", "Idle", "Walk", "Run", "Jump", "Strike", "Dash", "Hurt", "Win"]);
  assert.match(fs.readFileSync(new URL("../site/workshop.css", import.meta.url), "utf8"), /\[data-open\] #stage \{ height: 34vh; height: 34svh; \}/);
});
