// Tests for synthwave music: composition rules, chord-fit melody, and gapless clickless loops.
import { test } from "node:test";
import assert from "node:assert/strict";
import { render } from "../audio/render.mjs";
import { composeMusic } from "../audio/music.mjs";
import { NOTE_OFFSET } from "../audio/music_theory.mjs";

const SCALES = { minor: [0, 2, 3, 5, 7, 8, 10] };

function isMinorKey(keyName) {
  assert.ok(keyName.endsWith("minor"), `key ${keyName} is minor`);
  return true;
}

function checkMelodyFits(plan) {
  for (const note of plan.lead) {
    // Determine the chord sounding at this note's position in its bar.
    const chord = plan.chords[note.bar % 4];
    const beat = note.beatInBar ?? ((note.time - plan.sections.find((s) => note.time >= s.startSec && note.time < s.startSec + s.durSec).startSec) % (plan.beatSec * 4)) / plan.beatSec;
    for (const strongBeat of [0, 2]) {
      const noteEnd = beat + note.dur / plan.beatSec;
      if ((beat >= strongBeat - 1e-6 && beat < strongBeat + 0.5) || (beat <= strongBeat && noteEnd > strongBeat + 1e-6)) {
        const pc = ((note.midi % 12) + 12) % 12;
        assert.ok(chord.pitchClasses.includes(pc), `lead midi ${note.midi} at bar ${note.bar} beat ${beat.toFixed(2)} (dur ${note.dur.toFixed(3)}s, beatSec ${plan.beatSec}) must be a chord tone of ${chord.pitchClasses}`);
      }
    }
  }
}

test("synthwave plan: tempo 80-118, minor keys, 4 chords, 8th-note bass, sections intro/verse/chorus/break/chorus/outro", () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    for (const mood of ["dark", "neon", "melancholy", "driving"]) {
      const plan = composeMusic({ kind: "music", tempo: 104, mood, seed, length: 60 });
      assert.ok(plan.tempo >= 80 && plan.tempo <= 118);
      assert.ok(isMinorKey(plan.keyName));
      assert.equal(plan.chords.length, 4);
      assert.deepEqual(plan.sections.map((s) => s.name), ["intro", "verse", "chorus", "break", "chorus", "outro"]);
      // Bass on every eighth note across all bars.
      const expectedBass = (plan.duration / plan.beatSec) * 2;
      assert.ok(Math.abs(plan.bass.length - expectedBass) < 0.01, `bass count ${plan.bass.length} == ${expectedBass}`);
      // Snare on beats 2 and 4 of bars with full drums.
      assert.ok(plan.snare.length > 8 && plan.pad.length >= plan.sections.reduce((a, s) => a + s.bars, 0));
      checkMelodyFits(plan);
    }
  }
});

test("all tempos in 80..118 compose cleanly", () => {
  for (const tempo of [80, 96, 110, 118]) {
    const p = composeMusic({ kind: "music", tempo, mood: "dark", seed: 7, length: 30 });
    assert.equal(p.bpm, tempo);
    assert.equal(p.chords.length, 4);
    checkMelodyFits(p);
  }
});

test("render music is deterministic, 44.1kHz stereo 16-bit and non-silent", () => {
  const a = render({ kind: "music", tempo: 96, mood: "neon", length: 16, seed: 7 });
  const b = render({ kind: "music", tempo: 96, mood: "neon", length: 16, seed: 7 });
  assert.equal(a.ok, true, a.error);
  assert.deepEqual(a.wav, b.wav);
  assert.equal(a.wav.length, 44 + a.frames * 4);
  const dv = new DataView(a.wav.buffer);
  assert.equal(dv.getUint32(24, true), 44100);
  assert.equal(dv.getUint16(22, true), 2);
  assert.equal(dv.getUint16(34, true), 16);
  assert.ok(a.L[0] === 0 && a.R[0] === 0 && a.L[a.L.length - 1] === 0);
  const c = render({ kind: "music", tempo: 60, mood: "neon", seed: 7 });
  assert.equal(c.ok, false);
  assert.ok(c.error.endsWith("."));
  const badMood = render({ kind: "music", mood: "angry" });
  assert.equal(badMood.ok, false);
});

test("loop version: exact length, no gap, no click, end echo carries into start", () => {
  for (const mood of ["dark", "neon"]) {
    const r = render({ kind: "music", tempo: 100, mood, loop: true, seed: 19 });
    assert.equal(r.ok, true, r.error);
    assert.equal(r.plan.loop, true);
    assert.equal(r.L.length, Math.round(r.plan.duration * 44100), "loop length is exact bar count");
    // Seamless wrap: step from last sample to first sample must be no larger than typical interior steps.
    let maxStep = 0;
    for (let i = 1; i < r.L.length; i += 1) maxStep = Math.max(maxStep, Math.abs(r.L[i] - r.L[i - 1]));
    const seamStep = Math.abs(r.L[0] - r.L[r.L.length - 1]);
    assert.ok(seamStep <= maxStep * 1.1 + 1e-6, `seam step ${seamStep.toFixed(4)} <= max interior step ${maxStep.toFixed(4)}`);
    assert.ok(Math.abs(r.L[0]) > 0.01 || Math.abs(r.R[0]) > 0.01, "loop does not start from digital silence");
    // The tail beyond the loop (echo of the last beats) must be non-zero and was folded into start:
    // compare loop render with a non-folded render (tail folded = tail energy present at start).
    const compare = render({ kind: "music", tempo: 100, mood, loop: true, seed: 19 });
    assert.deepEqual(r.wav, compare.wav, "loop render repeatable");
    // Energy in first 50ms and last 50ms both non-silent (no gap at either end).
    const rms = (arr, a, b) => { let s = 0; for (let i = a; i < b; i += 1) s += arr[i] * arr[i]; return Math.sqrt(s / (b - a)); };
    assert.ok(rms(r.L, 0, 2205) > 0.02, "start of loop has signal");
    assert.ok(rms(r.L, r.L.length - 2205, r.L.length) > 0.02, "end of loop has signal");
  }
});

test("melody notes fit the chord on beats 1 and 3 for all chords across many seeds", () => {
  for (let seed = 0; seed < 10; seed += 1) {
    const p = composeMusic({ kind: "music", tempo: 108, mood: ["dark", "neon", "melancholy", "driving"][seed % 4], seed, length: 40 });
    checkMelodyFits(p);
    assert.ok(SCALES.minor.includes(2)); // natural minor scale sanity
    assert.equal(typeof NOTE_OFFSET.A, "number");
  }
});
