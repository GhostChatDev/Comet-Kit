// The sheet of any move: what the JSON says and the shape a blow leaves.
// node --test tests/hero_sheet.test.mjs     (the pictures themselves: hero_browser.test.mjs)
import test from "node:test";
import assert from "node:assert/strict";
import { heroOf } from "../site/cast.js";
import { dress } from "../site/looks.js";
import { ALL_MOVES } from "../site/moves-more.js";
import { rigFor, trailOf, sheetMeta, CELL } from "../site/hero-sheet.js";

test("the JSON has one row for each way of facing, named for Godot", () => {
  const strike = ALL_MOVES.find((m) => m.id === "strike");
  const meta = sheetMeta("knight_hero", strike, ["down", "left", "up", "right"], [64, 100], [0]);
  assert.deepEqual(meta.cell, [CELL, CELL]);
  assert.deepEqual(meta.rows[1], { view: "left", clip: "strike", y: CELL, frames: 20, fps: 20 });
});

test("only the fast part of a blow leaves a shape, along the blade's path", () => {
  for (const look of ["blocks", "voxels", "classic"]) {
    const drawn = dress(heroOf("knight"), look), rig = rigFor(drawn);
    const trail = trailOf(rig, drawn, "strike", 0.55);
    if (look === "classic") { assert.deepEqual(trail, []); continue; } // the classic knight holds nothing
    assert.equal(trail.length, 7, look);
    const [first, last] = [trail[0][1], trail[6][1]];
    assert.ok(Math.hypot(...first.map((v, i) => v - last[i])) > 10, `${look}: the tip travels`);
    assert.deepEqual(trailOf(rig, drawn, "strike", 0.2), []);
    assert.deepEqual(trailOf(rig, drawn, "walk", 0.55), []);
  }
});

test("a drawn bow shows its string and an arrow past the bow hand", () => {
  for (const look of ["blocks", "voxels"]) {
    const drawn = dress(heroOf("archer"), look), rig = rigFor(drawn);
    const shape = trailOf(rig, drawn, "strike", 0.55);
    assert.equal(shape.length, 7, look);
    const [pull, head] = [shape[5][0], shape[6][0]];
    assert.ok(head[2] - pull[2] > 10 * rig.unit / 2, `${look}: the arrow points forward ${pull} ${head}`);
    assert.deepEqual(trailOf(rig, drawn, "strike", 0.9), []);
  }
});
