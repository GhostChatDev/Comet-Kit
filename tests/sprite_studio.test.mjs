// The Sprite Studio without a browser: new colours for a sheet, and the Godot game it packs.
//   node --test tests/sprite_studio.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { back, dress, exchange, hexOf, lab, rgbOf } from "../site/sprite-colours.js";
import { packOf } from "../site/sprite-pack.js";

const PARTS = [{ name: "cloth", colour: "#a03020", tones: ["#501810", "#a03020", "#d06850", "#111111"] }, { name: "boots", colour: "#604020", tones: ["#604020", "#111111"] }];

test("a colour goes to OKLab and back", () => {
  for (const hex of ["#000000", "#ffffff", "#a03020", "#3f7ab4", "#d6c48f"]) assert.equal(hexOf(back(lab(rgbOf(hex)))), hex);
});

test("new cloth keeps its light and shade, and nothing else changes", () => {
  const map = exchange(PARTS, { cloth: "#2050b0" }), dots = Uint8ClampedArray.from(["#501810", "#a03020", "#d06850", "#604020"].flatMap((h) => [...rgbOf(h), 255]).concat([160, 48, 32, 0]));
  dress(dots, map); const light = (i) => lab([...dots.slice(i * 4, i * 4 + 3)])[0];
  assert.ok(light(0) < light(1) && light(1) < light(2));
  assert.equal(hexOf([...dots.slice(4, 7)]), "#2050b0");
  assert.equal(hexOf([...dots.slice(12, 15)]), "#604020");
  assert.deepEqual([...dots.slice(16)], [160, 48, 32, 0], "an empty dot stays empty");
});

test("a tone two colours share stays with the first, and the first colours change nothing", () => {
  assert.equal(exchange(PARTS, { boots: "#ffffff" }).has(0x111111), false);
  assert.equal(exchange(PARTS, {}).size + exchange(PARTS, { cloth: "#a03020" }).size, 0);
});

test("the pack holds a whole Godot project, the same every time", () => {
  const sheets = { base: { png: Uint8Array.of(1, 2, 3), json: "{}" }, more: { png: Uint8Array.of(4), json: "{}" } }, zip = packOf("knight", sheets, "extends Node"), text = Buffer.from(zip).toString("latin1");
  for (const name of ["project.godot", "main.tscn", "main.gd", "sheet_sprite.gd", "READ-ME.txt", "knight_base.png", "knight_base.json", "knight_more.png", "knight_more.json"]) assert.ok(text.includes(`knight/${name}`), name);
  assert.deepEqual(packOf("knight", sheets, "extends Node"), zip);
  assert.ok(!Buffer.from(packOf("knight", { base: sheets.base }, "")).toString("latin1").includes("J jumps"));
});
