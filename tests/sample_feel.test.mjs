// What the sample shows and plays at contact. Both answer to the event, never to a button.
// Run: node --test tests/sample_feel.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { createEffects } from "../site/sample-fx.js";
import { SOUNDS, cueFor, mixSound } from "../site/sample-sounds.js";
import { render } from "../audio/render.mjs";
import { lyingAt, ROOM_WIDE } from "../site/sample-view.js";
import { ROOM } from "../site/sample-moves.js";

const contact = (outcome) => ({ type: "contact", outcome, by: "hero", on: "foe", x: 2, height: 0.6, damage: outcome === "hit" ? 1 : 0 });
const colours = ["#111111", "#222222"];
const after = (event, reduced = false) => {
  const fx = createEffects();
  fx.add(event, colours, reduced);
  return fx;
};

test("a miss, a swing and the end of a fight show nothing at contact", () => {
  for (const event of [contact("miss"), { type: "swing", by: "hero" }, { type: "over", winner: "hero" }]) {
    const fx = after(event);
    assert.deepEqual(fx.list(), []);
    assert.equal(fx.push("foe"), null);
  }
});

test("a hit makes the target give way, flashes at the spot and throws bits of its colours", () => {
  const fx = after(contact("hit"));
  const [flash] = fx.list();
  assert.equal(flash.x, 2);
  assert.equal(flash.height, 0.6);
  assert.ok(flash.bits.length >= 8 && flash.bits.every((b) => colours.includes(b.colour)));
  assert.ok(fx.push("foe").dx > 0, "pushed away from the one who struck");
  assert.ok(fx.push("foe").squash > 0);
  assert.equal(fx.push("hero"), null);
});

test("a block looks different from a hit: smaller, no squash", () => {
  const hit = after(contact("hit")), block = after(contact("block"));
  assert.equal(block.list()[0].kind, "block");
  assert.ok(block.list()[0].bits.length < hit.list()[0].bits.length);
  assert.equal(block.push("foe").squash, 0);
  assert.ok(block.push("foe").dx < hit.push("foe").dx);
});

test("effects are over in under half a second", () => {
  const fx = after(contact("hit"));
  for (let i = 0; i < 27; i += 1) fx.step();
  assert.deepEqual(fx.list(), []);
  assert.equal(fx.push("foe"), null);
});

test("reduced motion: nobody is pushed, fewer bits, a smaller flash", () => {
  const full = after(contact("hit")), calm = after(contact("hit"), true);
  assert.equal(calm.push("foe"), null);
  assert.ok(calm.list()[0].bits.length < full.list()[0].bits.length / 2);
  assert.ok(calm.list()[0].size < full.list()[0].size);
});

test("each event has its own sound and a button press has none", () => {
  assert.equal(cueFor({ type: "swing" }), "swing");
  for (const outcome of ["miss", "hit", "block"]) assert.equal(cueFor(contact(outcome)), outcome);
  assert.equal(cueFor({ type: "over" }), null);
});

test("the four sounds are layered, different, not clipped and end quietly", () => {
  assert.deepEqual(Object.keys(SOUNDS), ["swing", "miss", "hit", "block"]);
  const made = Object.entries(SOUNDS).map(([name, sound]) => {
    assert.ok(sound.layers.length >= 2, `${name} is layered`);
    const { L, R, sampleRate } = mixSound(sound, render);
    const peak = [L, R].reduce((high, side) => side.reduce((m, v) => Math.max(m, Math.abs(v)), high), 0);
    assert.ok(peak > 0.1 && peak <= sound.peak + 1e-6, `${name} peaks at ${peak}`);
    assert.ok(L.length / sampleRate <= 0.5, `${name} is short`);
    assert.ok(Math.abs(L.at(-1)) < 0.01 && Math.abs(R.at(-1)) < 0.01, `${name} is not cut off`);
    return Buffer.from(L.buffer).toString("base64");
  });
  assert.equal(new Set(made).size, 4);
});

test("a beaten fighter lies inside the picture, wherever it fell", () => {
  for (const facing of [1, -1]) {
    for (const x of [ROOM.left, 2, ROOM.right]) {
      const feet = lyingAt(x, facing), head = feet - facing * 1.15;
      for (const end of [feet, head]) assert.ok(end >= -1e-9 && end <= ROOM_WIDE + 1e-9, `${facing} at ${x}: ${end}`);
    }
  }
});
