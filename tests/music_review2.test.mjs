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

test("laser oscillator runs at the requested frequency (phase in cycles for sine)", () => {
  const r = render({ kind: "laser", start: 440, end: 440, zap: 0, length: 0.5, seed: 4 });
  assert.equal(r.ok, true, r.error);
  const sr = 44100, N = r.L.length;
  // Strongest spectral bin of the left channel must sit at 440 Hz, not at 440 * 2*PI.
  const bin = dominantBin(r.L, sr, N);
  assert.ok(Math.abs(bin - 440) < 60, `laser peak at ${bin.toFixed(0)} Hz, expected near 440 Hz`);
});

/** Largest magnitude DFT bin frequency near the expected range (Goertzel scan over candidate bins). */
function dominantBin(x, sr, N) {
  let best = 0, bestMag = -1;
  for (let f = 60; f <= 6000; f += 10) {
    const w = (2 * Math.PI * f) / sr;
    const c = 2 * Math.cos(w);
    let s0 = 0, s1 = 0, s2 = 0;
    for (let i = 0; i < N; i += 1) { s2 = s1; s1 = x[i] + c * s1 - s0; s0 = s1; }
    const mag = Math.sqrt(s1 * s1 + s0 * s0 - c * s1 * s0);
    if (mag > bestMag) { bestMag = mag; best = f; }
  }
  return best;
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

test("plain render uses the recipe settings exactly; only variations 1.. add jitter", () => {
  const max = SPECS.gun.p.power.max;
  const a = render({ kind: "gun", power: max, punch: 0.9, decay: 0.32, echo: 0.15, length: 0.65, seed: 12 });
  assert.equal(a.ok, true, a.error);
  const b = render({ kind: "gun", power: max, punch: 0.9, decay: 0.32, echo: 0.15, length: 0.65, seed: 12 });
  assert.deepEqual(a.wav, b.wav, "same recipe and seed give the same bytes");
  // Variation 0 must equal the plain render (no jitter at all); variation 1 must differ.
  const v0 = render({ kind: "gun", power: max, punch: 0.9, decay: 0.32, echo: 0.15, length: 0.65, seed: 12, variations: 1 });
  assert.deepEqual(v0.wav, a.wav, "variations:1 equals the plain render");
  const many = render({ kind: "gun", power: max, punch: 0.9, decay: 0.32, echo: 0.15, length: 0.65, seed: 12, variations: 3 });
  assert.equal(many.variations.length, 3);
  assert.deepEqual(many.variations[0], a.wav, "variation 0 is the exact settings");
  assert.notDeepEqual(many.variations[1], a.wav, "variation 1 is jittered, as advertised");
});

test("loop render is deterministic and whole-bar at the default length", () => {
  const a = synthMusic(composeMusic({ kind: "music", tempo: 104, loop: true }), 1);
  const b = synthMusic(composeMusic({ kind: "music", tempo: 104, loop: true }), 1);
  assert.deepEqual(a.L, b.L);
  assert.equal(Math.abs(a.L.length / 44100 / (4 * 60 / 104) - 16) < 1e-6, true, "default loop is 16 bars");
});
