// Chiptune music and the sounds that belong to things.   node --test tests/sounds.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { render } from "../audio/render.mjs";
import { TEMPLATES } from "../audio/templates.mjs";
import { THING_SOUNDS } from "../site/thing-sounds.js";

const loudness = (x) => Math.sqrt(x.L.reduce((s, v) => s + v * v, 0) / x.L.length);

test("chiptune: a song and a seamless loop, the same every time, never clipping", () => {
  const recipe = { kind: "music", style: "chiptune", tempo: 150, mood: "driving", length: 8, seed: 3 };
  const a = render(recipe), b = render(recipe);
  assert.equal(a.ok, true, a.error);
  assert.deepEqual(Buffer.from(a.wav), Buffer.from(b.wav));
  assert.ok(loudness(a) > 0.1 && a.L.every((v) => Math.abs(v) <= 0.9) && a.R.every((v) => Math.abs(v) <= 0.9));
  const loop = render({ ...recipe, loop: true, tempo: 120 });
  assert.equal(loop.duration, 8);
  assert.ok(Math.abs(loop.L[0] - loop.L.at(-1)) < 0.001 && Math.abs(loop.R[0] - loop.R.at(-1)) < 0.001, "no click at the seam");
});

test("chiptune sounds different from synthwave, and only it may be faster than 118", () => {
  const base = { kind: "music", length: 6, seed: 7, tempo: 110 };
  assert.notDeepEqual(Buffer.from(render({ ...base, style: "chiptune" }).wav), Buffer.from(render({ ...base, style: "synthwave" }).wav));
  assert.match(render({ ...base, tempo: 150 }).error, /80 to 118/);
  assert.match(render({ ...base, style: "chiptune", tempo: 200 }).error, /80 to 170/);
});

test("every farm thing has a sound that exists and can be made", () => {
  const farm = JSON.parse(fs.readFileSync(new URL("../templates/index.json", import.meta.url))).templates.map((t) => t.name);
  assert.deepEqual(Object.keys(THING_SOUNDS).sort(), farm.sort());
  for (const [thing, id] of Object.entries(THING_SOUNDS)) {
    const sound = TEMPLATES.find((t) => t.id === id);
    assert.ok(sound && sound.kindGroup === "sound", `${thing}: ${id}`);
    assert.equal(render(sound.recipe).ok, true, `${thing}: ${id}`);
  }
});
