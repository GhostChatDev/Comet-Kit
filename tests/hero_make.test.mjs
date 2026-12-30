// Make: say it, see it. What Undo keeps, what Save gives, what the page holds.
// node --test tests/hero_make.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHistory } from "../site/hero-history.js";
import { godotProject } from "../site/hero-save.js";

test("Undo and Redo keep every hero, on the device, so another page has them too", () => {
  const kept = new Map(), store = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
  const one = createHistory(store);
  assert.equal(one.undo("a"), null);
  one.push("a");
  one.push("b");
  const two = createHistory(store);
  assert.equal(two.undo("c"), "b");
  assert.equal(two.redo("b"), "c");
  assert.equal(two.undo("c"), "b");
  two.push("b");
  assert.equal(two.redo("d"), null, "a new change ends redo");
  for (let n = 0; n < 60; n += 1) two.push(n);
  assert.ok(JSON.parse(kept.get("comet.past")).past.length <= 30);
  kept.set("comet.past", "{broken");
  assert.equal(createHistory(store).undo("x"), null);
});

test("the Godot project holds the hero's sheet and plays it", () => {
  const files = godotProject({ png: new Uint8Array([1]), meta: { rows: [] }, player: "extends AnimatedSprite2D" });
  const names = files.map((f) => f.name);
  assert.deepEqual(names, ["project.godot", "main.tscn", "main.gd", "sheet_sprite.gd", "hero.png", "hero.json"]);
  const text = (n) => new TextDecoder().decode(files.find((f) => f.name === n).bytes);
  assert.match(text("project.godot"), /main_scene="res:\/\/main\.tscn"/);
  assert.match(text("main.gd"), /load_sheet\("res:\/\/hero\.png", "res:\/\/hero\.json"\)/);
});

test("Make has one main button and pictures, not words, to choose from", () => {
  const html = fs.readFileSync(new URL("../site/make.html", import.meta.url), "utf8");
  assert.equal([...html.matchAll(/class="btn primary/g)].length, 1);
  for (const id of ["words", "said", "presets", "looks", "surprise", "undo", "save-dialog"]) assert.match(html, new RegExp(`id="${id}"`), id);
  for (const link of ["./audio/pick.html", "./audio/index.html", "./myfarm.html"]) assert.ok(html.includes(link), link);
  for (const [, file] of html.matchAll(/src="\.\/(assets\/heroes\/[^"]+)"/g)) assert.ok(fs.existsSync(new URL(`../site/${file}`, import.meta.url)), file);
});

test("the Godot project walks the hero by the sheet's own steps", () => {
  const files = godotProject({ png: new Uint8Array(), meta: {}, player: "" });
  assert.match(new TextDecoder().decode(files.find((f) => f.name === "main.gd").bytes), /position\.x - step/);
  assert.match(fs.readFileSync(new URL("../sheet_sprite.gd", import.meta.url), "utf8"), /meta\.get\("travel"/);
});
