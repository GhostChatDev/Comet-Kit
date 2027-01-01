// A block hero really holds what it carries: the hand goes all round the handle. node --test tests/block_grip.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { heroOf } from "../site/cast.js";
import { dress } from "../site/looks.js";

// hero -> the thing in its hand, and which hand
const CARRY = { knight: ["sword", "r"], pirate: ["sword", "r"], ninja: ["sword", "r"], samurai: ["sword", "r"], viking: ["tool", "r"], farmer: ["tool", "r"], adventurer: ["tool", "r"],
  robot: ["tool", "r"], wizard: ["staff", "l"], archer: ["tool", "l"], princess: ["tool", "r"], astronaut: ["tool", "r"], police: ["tool", "r"], grandpa: ["tool", "r"], chef: ["tool", "r"] };
const inside = (b, x, y, z) => [x, y, z].every((v, i) => v >= b.at[i] && v < b.at[i] + b.size[i]);

for (const look of ["blocks", "voxels", "bricks"]) test(`${look}: every hand that carries something closes round it`, () => {
  for (const [hero, [thing, s]] of Object.entries(CARRY)) {
    const { parts } = dress(heroOf(hero), look), of = (name) => parts.filter((p) => p.name === name && p.shape === "box"), hand = of(`hand_${s}`);
    const z = hand[0].at[2] + 2, cells = []; // at the height of the fingers
    for (const b of of(thing)) for (let x = b.at[0]; x < b.at[0] + b.size[0]; x += 1) for (let y = b.at[1]; y < b.at[1] + b.size[1]; y += 1) if (inside(b, x, y, z)) cells.push([x, y]);
    const held = cells.filter(([x, y]) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, c]) => hand.some((h) => inside(h, x + a, y + c, z))));
    assert.ok(held.length >= 4, `${hero}: the hand is round ${held.length} cells of the ${thing}`);
  }
});

test("a hand that carries nothing stays open", () => {
  const { parts } = dress(heroOf("farmer"), "blocks");
  assert.equal(parts.filter((p) => p.name === "hand_l").length, 2);
});
