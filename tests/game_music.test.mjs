// Step 3 game music: jazz/calm/boss x quiet/fight/last_phase.
// Beats are measured from the decoded WAV bytes (onset rise near each expected
// beat), not read back from the plan. Old synthwave songs keep their golden hashes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { render } from "../audio/render.mjs";
import { renderGameMusic } from "../audio/game_music.mjs";

const SR = 44100;
const TEMPOS = {
  jazz: { quiet: 84, fight: 112, last_phase: 126 },
  calm: { quiet: 72, fight: 96, last_phase: 108 },
  boss: { quiet: 96, fight: 132, last_phase: 148 },
};

function decodeWav(wav) {
  const dv = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  assert.equal(String.fromCharCode(...wav.slice(0, 4)), "RIFF");
  assert.equal(dv.getUint16(22, true), 2, "stereo");
  assert.equal(dv.getUint16(24, true), SR, "44.1kHz");
  const n = (wav.length - 44) / 4;
  const mono = new Float32Array(n);
  let peak = 0;
  for (let i = 0; i < n; i += 1) {
    const l = dv.getInt16(44 + i * 4, true) / 32768;
    const r = dv.getInt16(44 + i * 4 + 2, true) / 32768;
    mono[i] = Math.max(Math.abs(l), Math.abs(r));
    peak = Math.max(peak, mono[i]);
  }
  return { mono, peak };
}

// Onset strength: energy just after minus energy just before, per sample hop of 0.5ms.
function onsetAt(mono, sample, pre, post) {
  let a = 0, b = 0;
  for (let i = Math.max(0, sample - pre); i < sample; i += 1) a += mono[i];
  for (let i = sample; i < Math.min(mono.length, sample + post); i += 1) b += mono[i];
  return b / post - a / Math.max(1, pre);
}

function measuredBeatErrors(mono, beatMap) {
  const pre = Math.round(0.004 * SR), post = Math.round(0.004 * SR), win = Math.round(0.04 * SR);
  const errs = [];
  for (const beat of beatMap.beats) {
    const c = beat.sample;
    if (c < pre + 2 || c + post >= mono.length) continue;
    let best = c, bestV = -Infinity;
    for (let s = c - win; s <= c + win; s += 44) { // 1ms steps
      const v = onsetAt(mono, s, pre, post);
      if (v > bestV) { bestV = v; best = s; }
    }
    errs.push(Math.abs(best - c) / SR * 1000); // ms
  }
  return errs;
}

for (const style of Object.keys(TEMPOS)) {
  for (const intensity of Object.keys(TEMPOS[style])) {
    test(`${style}/${intensity}: renders, beats within 5ms in the WAV, no clip, no click`, () => {
      const r = render({ kind: "music", style, intensity, length: 12, seed: 7 });
      assert.equal(r.ok, true, r.error);
      assert.ok(r.beatMap, "beatMap present");
      assert.equal(r.beatMap.bpm, TEMPOS[style][intensity]);
      assert.equal(r.beatMap.beats[0].time, 0);
      const { mono, peak } = decodeWav(r.wav);
      assert.ok(peak <= 0.86, `peak ${peak} not clipped`);
      assert.ok(peak > 0.5, `peak ${peak} is not a whisper`);
      // Click check: measure the signed mix (kicks/hats are meant to jump), then
      // look for the jump that stands out from its neighbours. Compare against
      // old synthwave music rendered the same way, which is click-free by design.
      const old = render({ kind: "music", style: "synthwave", mood: "dark", tempo: 104, length: 8, seed: 3 });
      const { mono: oldMono } = decodeWav(old.wav);
      const spread = (arr) => {
        const jumps = [];
        for (let i = 1; i < arr.length; i += 1) jumps.push(Math.abs(arr[i] - arr[i - 1]));
        jumps.sort((a, b) => a - b);
        return { p999: jumps[Math.floor(jumps.length * 0.999)], max: jumps[jumps.length - 1] };
      };
      const mine = spread(mono), ref = spread(oldMono);
      assert.ok(mine.p999 <= ref.p999 * 1.6 + 0.02, `typical loud jump ${mine.p999.toFixed(3)} vs old song ${ref.p999.toFixed(3)}`);
      assert.ok(mine.max <= Math.max(ref.max * 1.25, ref.max + 0.08), `worst jump ${mine.max.toFixed(3)} vs old song ${ref.max.toFixed(3)}`);
      assert.equal(mono[0], 0);
      assert.equal(mono[mono.length - 1], 0);
      const errs = measuredBeatErrors(mono, r.beatMap);
      assert.ok(errs.length >= 12, `only ${errs.length} beats checked`);
      const worst = Math.max(...errs);
      assert.ok(worst <= 5, `worst beat error ${worst.toFixed(2)}ms > 5ms`);
    });
  }
}

test("game music: same recipe renders byte-identical WAV; styles sound different", () => {
  const a = renderGameMusic({ style: "jazz", intensity: "fight", seed: 7, length: 8 });
  const b = renderGameMusic({ style: "jazz", intensity: "fight", seed: 7, length: 8 });
  assert.deepEqual([...a.wav], [...b.wav]);
  const c = renderGameMusic({ style: "boss", intensity: "fight", seed: 7, length: 8 });
  assert.notEqual(createHash("sha256").update(a.wav).digest("hex"),
    createHash("sha256").update(c.wav).digest("hex"));
});

test("presets carry their own tempo when tempo is not typed", () => {
  for (const [style, byIntensity] of Object.entries(TEMPOS)) {
    for (const [intensity, bpm] of Object.entries(byIntensity)) {
      const r = render({ kind: "music", style, intensity, length: 6, seed: 1 });
      assert.equal(r.ok, true, r.error);
      assert.equal(r.beatMap.bpm, bpm, `${style}/${intensity}`);
    }
  }
});

test("bad game-music recipes are rejected, old synthwave still works unchanged", () => {
  assert.equal(render({ kind: "music", style: "jazz", intensity: "loud", length: 6 }).ok, false);
  assert.equal(render({ kind: "music", style: "synthwave", intensity: "quiet", length: 6 }).ok, false);
  const old = render({ kind: "music", style: "synthwave", mood: "dark", tempo: 104, length: 6, seed: 3 });
  assert.equal(old.ok, true, old.error);
  assert.equal(old.beatMap, undefined, "old path must not gain a beatMap");
  const again = render({ kind: "music", style: "synthwave", mood: "dark", tempo: 104, length: 6, seed: 3 });
  assert.deepEqual([...old.wav], [...again.wav]);
});
