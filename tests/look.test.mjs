// What an AI is shown and can mend: still pictures, direction sheets and the three tools.
//   node --test tests/look.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { exportRecipe } from "../site/recipe-export.js";
import { directionSheet } from "../site/lit-still.js";
import { runToolDirect } from "../mcp/tools.mjs";

const load = (name) => JSON.parse(fs.readFileSync(new URL(`../templates/${name}/recipe.json`, import.meta.url), "utf8"));
const GRASS = [134, 171, 92];
const colours = (p) => new Set(Array.from({ length: p.data.length / 4 }, (_, i) => p.data.slice(i * 4, i * 4 + 3).join()));

test("a direction sheet has one cell per direction and frame, and the thing is in each", () => {
  const made = exportRecipe(load("windmill"));
  const sheet = directionSheet(made, { directions: 4, scale: 2, frames: [0, 1, 2], background: GRASS });
  assert.deepEqual([sheet.width, sheet.height], [sheet.cell.width * 4, sheet.cell.height * 3]);
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      let drawn = 0;
      for (let y = 0; y < sheet.cell.height; y += 1) {
        for (let x = 0; x < sheet.cell.width; x += 1) {
          const at = ((row * sheet.cell.height + y) * sheet.width + col * sheet.cell.width + x) * 4;
          if (sheet.data[at] !== GRASS[0] || sheet.data[at + 1] !== GRASS[1]) drawn += 1;
        }
      }
      assert.ok(drawn > 400, `row ${row} column ${col} shows the thing (${drawn} pixels)`);
    }
  }
});

test("without a background the sheet is see-through around the thing, and nothing is cut off", () => {
  const sheet = directionSheet(exportRecipe(load("barn")), { directions: 8, scale: 2, shadow: false });
  assert.equal(sheet.data[3], 0);
  for (let col = 0; col < 8; col += 1) {
    for (let y = 0; y < sheet.cell.height; y += 1) {
      for (const x of [col * sheet.cell.width, (col + 1) * sheet.cell.width - 1]) {
        assert.equal(sheet.data[(y * sheet.width + x) * 4 + 3], 0, `edge of cell ${col} is empty`);
      }
    }
  }
});

test("night is darker and glowing windows keep their colour", () => {
  const made = exportRecipe(load("house"));
  const day = directionSheet(made, { directions: 1, scale: 3, background: GRASS });
  const night = directionSheet(made, { directions: 1, scale: 3, background: GRASS, hour: 22 });
  const light = (p) => p.data.reduce((sum, v, i) => sum + (i % 4 === 3 ? 0 : v), 0);
  assert.ok(light(night) < light(day) * 0.8);
  assert.ok(colours(night).has("240,205,116"), "the window colour of the recipe shines unchanged");
});

test("look, change_part and get_guide work as tools", async () => {
  const call = (name, args) => runToolDirect(name, args, { outDir: "/nowhere" });
  const guide = await call("get_guide", {});
  assert.match(guide.content[0].text, /"parts"/);
  const barn = load("barn");
  const seen = await call("look", { recipe: barn });
  const png = Buffer.from(seen.content[1].data, "base64");
  assert.equal(png.subarray(1, 4).toString(), "PNG");
  const changed = await call("change_part", { recipe: barn, part: "roof", changes: { colour: "#4a6f9a" } });
  const next = JSON.parse(changed.content[0].text);
  assert.ok(next.parts.filter((p) => p.name === "roof").every((p) => p.colour === "#4a6f9a"));
  assert.notEqual((await call("look", { recipe: next })).content[1].data, seen.content[1].data);
  const wheat = await call("look", { recipe: load("wheat"), state: "ripe", hour: 20 });
  assert.equal(wheat.isError, undefined);
  for (const bad of [{ recipe: barn, hour: 99 }, { recipe: barn, state: "ripe" }, { recipe: { name: "x" } }]) {
    assert.equal((await call("look", bad)).isError, true);
  }
});
