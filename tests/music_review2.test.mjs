import test from "node:test";
import assert from "node:assert/strict";
import { render } from "../audio/render.mjs";
import { validateRecipe, SPECS } from "../audio/sfx.mjs";
import { composeMusic } from "../audio/music_theory.mjs";
import { synthMusic } from "../audio/music.mjs";

test("seamless loop wraps with no click: last sample to first is a zero jump", () => {
  for (const [tempo, mood] of [[100, "dark"], [104, "neon"], [116, "driving"], [88, "melancholy"]]) {
    const r = render({ kind: "music", tempo, mood, loop: true, seed: 19 });
    assert.equal(r.ok, true, r.error);
    const N = r.L.length;
    let maxStep = 0;
    for (let i = 1; i < N; i += 1) maxStep = Math.max(maxStep, Math.abs(r.L[i] - r.L[i - 1]));
    const seam = Math.abs(r.L[0] - r.L[N - 1]);
    assert.ok(seam <= 1e-6, `${tempo} BPM: seam jump ${seam.toExponential(2)} must be 0 (crossfade starts on the last sample)`);
    assert.ok(seam <= maxStep * 1.1 + 1e-6, `${tempo} BPM: seam step vs interior max ${maxStep.toFixed(4)}`);
    // The loop is a whole number of bars, so it never cuts through a bar.
    const bars = r.plan.duration / r.plan.barSec;
    assert.equal(Math.abs(bars - Math.round(bars)) < 1e-9, true, `${tempo} BPM: ${bars} bars is whole`);
  }
});

test("laser oscillator runs at the requested frequency (sine takes cycles, not radians)", async () => {
  const { GENERATORS } = await import("../audio/sfx.mjs");
  const { rng } = await import("../audio/prng.mjs");
  const sr = 44100, n = Math.round(0.25 * sr);
  // zap:0 keeps the oscillator only (no hiss, no echo), so pitch is measurable directly.
  const L = GENERATORS.laser({ start: 440, end: 440, zap: 0 }, n, sr, rng(7)).L;
  const apparent = apparentPitch(L, sr);
  assert.ok(Math.abs(apparent - 440) < 44, `laser sounds at ${apparent.toFixed(0)} Hz, expected 440 Hz (the buggy code sounded at 898 Hz)`);
});

/** Zero-crossing rate in Hz: a plain way to read the pitch that actually comes out. */
function apparentPitch(x, sr) {
  let c = 0;
  for (let i = 1; i < x.length; i += 1) if ((x[i - 1] < 0) !== (x[i] < 0)) c += 1;
  return c / (x.length / sr) / 2;
}

test('music accepts the documented "bpm" field and it sets the tempo', () => {
  const v = validateRecipe({ kind: "music", bpm: 112, length: 16, seed: 2 });
  assert.equal(v.ok, true, v.error);
  assert.equal(v.params.tempo, 112);
  const r = render({ kind: "music", bpm: 112, length: 16, seed: 2 });
  assert.equal(r.ok, true, r.error);
  assert.equal(r.plan.bpm, 112);
  // tempo and bpm together: tempo wins, and an out-of-range bpm still gets one clear sentence.
  assert.equal(validateRecipe({ kind: "music", bpm: 40 }).ok, false);
});

test("plain render uses the recipe settings exactly; only variations 1.. add jitter", async () => {
  const { renderParams } = await import("../audio/sfx.mjs");
  const { zeroEnds, softLimit, toWav } = await import("../audio/fx.mjs");
  const { rng, mixSeed } = await import("../audio/prng.mjs");
  const recipe = { kind: "gun", power: SPECS.gun.p.power.max, punch: 0.9, decay: 0.32, echo: 0.15, length: 0.65, seed: 12 };
  const a = render(recipe);
  assert.equal(a.ok, true, a.error);
  const b = render(recipe);
  assert.deepEqual(a.wav, b.wav, "same recipe and seed give the same bytes");
  // Rebuild the exact pipeline with the recipe's own settings (no jitter): bytes must match.
  const v = validateRecipe(recipe);
  const n = Math.max(64, Math.round(0.65 * 44100));
  const ch = renderParams("gun", v.params, n, 44100, rng(mixSeed(12, 0)));
  zeroEnds(ch, 44100, 0.045); softLimit(ch, 0.85); zeroEnds(ch, 44100, 0.03);
  assert.deepEqual(a.wav, toWav(ch, 44100), "plain render equals the exact-settings pipeline (old code jittered power by up to 0.064 here)");
  // Variations 1.. still vary, and variation 0 is the plain render.
  const v0 = render({ ...recipe, variations: 1 });
  assert.deepEqual(v0.wav, a.wav, "variations:1 equals the plain render");
  const many = render({ ...recipe, variations: 3 });
  assert.equal(many.variations.length, 3);
  assert.deepEqual(many.variations[0], a.wav, "variation 0 is the exact settings");
  assert.notDeepEqual(many.variations[1], a.wav, "variation 1 is jittered, as advertised");
});

test("loop render is deterministic and whole-bar at the default length", () => {
  const a = synthMusic(composeMusic({ kind: "music", tempo: 104, loop: true }), 1);
  const b = synthMusic(composeMusic({ kind: "music", tempo: 104, loop: true }), 1);
  assert.deepEqual(a.L, b.L);
  assert.equal(Math.abs(a.L.length / 44100 / (4 * 60 / 104) - 16) < 1e-4, true, "default loop is 16 bars (within one sample)");
});
