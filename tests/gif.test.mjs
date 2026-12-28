// A GIF made here opens again, its frames, size, speed and loop are right, and the same
// recipe always gives the same bytes.   node --test tests/gif.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { gifBytes } from "../site/gif.js";
import { gifFrames } from "../tools/make_gif.mjs";
import { turnGif } from "../site/gif-thing.js";

/** Enough of a GIF reader to count frames, size, delays and the loop count. */
function readGif(bytes) {
  assert.equal(String.fromCharCode(...bytes.subarray(0, 6)), "GIF89a");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint16(6, true);
  const height = view.getUint16(8, true);
  const packed = bytes[10];
  let at = 13;
  if (packed & 0x80) at += 3 * (1 << ((packed & 7) + 1));
  const delays = [];
  let loop = null;
  let frames = 0;
  while (at < bytes.length) {
    const marker = bytes[at];
    if (marker === 0x3b) break;
    if (marker === 0x21) {
      const label = bytes[at + 1];
      at += 2;
      if (label === 0xf9) { delays.push(view.getUint16(at + 2, true) * 10); }
      if (label === 0xff) {
        const size = bytes[at];
        const name = String.fromCharCode(...bytes.subarray(at + 1, at + 1 + size));
        if (name === "NETSCAPE2.0") loop = view.getUint16(at + 1 + size + 2, true);
      }
      while (bytes[at] !== 0) at += bytes[at] + 1;
      at += 1;
    } else if (marker === 0x2c) {
      frames += 1;
      const local = bytes[at + 9];
      at += 10;
      if (local & 0x80) at += 3 * (1 << ((local & 7) + 1));
      at += 1; // smallest code size
      while (bytes[at] !== 0) at += bytes[at] + 1;
      at += 1;
    } else {
      assert.fail(`unexpected GIF block 0x${marker.toString(16)} at ${at}`);
    }
  }
  return { width, height, frames, delays, loop };
}

const sword = () => JSON.parse(fs.readFileSync(new URL("../docs/fire_sword.json", import.meta.url), "utf8"));

test("the fire sword GIF opens again: frames, size, speed and loop", () => {
  const { frames, delayMs } = gifFrames(sword(), { scale: 6 });
  const gif = gifBytes(frames, { delayMs });
  const read = readGif(gif);
  assert.equal(read.frames, 4, "the burn clip has four frames");
  assert.equal(read.width, 24 * 6);
  assert.equal(read.height, 36 * 6);
  assert.equal(read.delays.every((d) => d === Math.round(delayMs / 10) * 10), true, "every frame shows the same time");
  assert.equal(read.loop, 0, "it loops for ever");
  assert.ok(gif.length < 3e6);
});

test("the same recipe gives the same bytes", () => {
  const one = gifFrames(sword(), { scale: 4 });
  const a = gifBytes(one.frames, { delayMs: one.delayMs });
  const two = gifFrames(sword(), { scale: 4 });
  const b = gifBytes(two.frames, { delayMs: two.delayMs });
  assert.deepEqual(Array.from(a), Array.from(b));
});

test("a turning 3D thing is 480 x 480, one full turn, under 3 MB", () => {
  const box = { name: "box", size: [12, 12, 12], parts: [{ name: "b", shape: "box", at: [2, 2, 0], size: [8, 8, 8], colour: "#b5402f" }] };
  const made = turnGif(box);
  const read = readGif(made.bytes);
  assert.deepEqual([read.width, read.height], [480, 480]);
  assert.equal(read.frames, 24);
  assert.equal(read.loop, 0);
  assert.ok(made.bytes.length < 3e6, `${made.bytes.length} bytes`);
});
