// The sound choices all render and differ; your farm survives saving and bad stored text.
// Run: node --test tests/pick_and_farm.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { CHOICES, readPicks } from "../audio/pick_sounds.mjs";
import { render } from "../audio/render.mjs";
import { makeThing, readFarm, placed, unplaced, HALF, LIMIT } from "../site/myfarm-store.js";

test("five sounds, three choices each, all audible and different", () => {
  assert.deepEqual(Object.keys(CHOICES), ["step", "jump", "swing", "hit", "coin"]);
  for (const [key, { options }] of Object.entries(CHOICES)) {
    const wavs = options.map((option) => {
      const out = render(option.recipe);
      assert.ok(out.ok, `${key} ${option.name}: ${out.error}`);
      assert.ok(out.L.some((v) => Math.abs(v) > 0.05), `${key} ${option.name} is silent`);
      return Buffer.from(out.wav).toString("base64");
    });
    assert.equal(new Set(wavs).size, 3, `${key}: three different sounds`);
  }
});

test("only real picks are read back", () => {
  assert.deepEqual(readPicks('{"step":2,"coin":0,"jump":9,"other":1}'), { step: 2, coin: 0 });
  assert.deepEqual(readPicks("not json"), {});
  assert.deepEqual(readPicks(null), {});
});

test("a farm comes back as it was saved, on the grass, without unknown things", () => {
  const farm = [makeThing("barn", 10, -20, 405), makeThing("well", 999, -999)];
  assert.deepEqual(farm[0], { thing: "barn", x: 10, y: -20, turn: 45 });
  assert.deepEqual([farm[1].x, farm[1].y], [HALF[0], -HALF[1]]);
  assert.deepEqual(readFarm(JSON.stringify(farm), ["barn", "well"]), farm);
  assert.deepEqual(readFarm(JSON.stringify([...farm, { thing: "ghost", x: 0, y: 0, turn: 0 }, null]), ["barn", "well"]), farm);
  assert.deepEqual(readFarm("{broken", ["barn"]), []);
  assert.equal(readFarm(JSON.stringify(Array(LIMIT + 5).fill(farm[0])), ["barn"]).length, LIMIT);
});

test("a tap lands on the spot under the finger", () => {
  const [x, y] = unplaced(...placed(37, -52, 0.35), 0.35);
  assert.ok(Math.abs(x - 37) < 1e-9 && Math.abs(y + 52) < 1e-9);
});
