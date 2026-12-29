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
  const L = new Float32Array(n), R = new Float32Array(n), mid = new Float32Array(n);
  let peak = 0;
  for (let i = 0; i < n; i += 1) {
    const l = dv.getInt16(44 + i * 4, true) / 32768;
    const r = dv.getInt16(44 + i * 4 + 2, true) / 32768;
    L[i] = l; R[i] = r; mid[i] = 0.5 * (l + r);
    peak = Math.max(peak, Math.abs(l), Math.abs(r));
  }
  return { L, R, mid, peak };
}

// Signed stereo jump stats: catches +0.4 -> -0.4 polarity flips that abs() hides.
function signedSpread(L, R) {
  const jumps = [];
  for (let i = 1; i < L.length; i += 1) {
    jumps.push(Math.max(Math.abs(L[i] - L[i - 1]), Math.abs(R[i] - R[i - 1])));
  }
  jumps.sort((a, b) => a - b);
  return { p999: jumps[Math.floor(jumps.length * 0.999)], max: jumps[jumps.length - 1] };
}

// Sub-bass drum energy (46..54 Hz), strictly below the lowest bass note (65.4 Hz).
function subDrumJumps(mid, beatMap) {
  const win = Math.round(0.03 * SR), off = Math.round(0.035 * SR);
  const freqs = [46, 50, 54];
  const coeffs = freqs.map((hz) => 2 * Math.cos(2 * Math.PI * hz / SR));
  const energyAt = (s0) => {
    let sum = 0;
    for (const c of coeffs) {
      let s1 = 0, s2 = 0;
      for (let i = 0; i < win; i += 1) { const s = mid[s0 + i] + c * s1 - s2; s2 = s1; s1 = s; }
      sum += Math.sqrt(Math.max(0, s1 * s1 + s2 * s2 - c * s1 * s2)) / win;
    }
    return sum / freqs.length;
  };
  const jumps = [];
  for (const beat of beatMap.beats) {
    const c = beat.sample;
    if (c < off + win || c + off + win >= mid.length) continue;
    jumps.push(energyAt(c + off) - energyAt(c - off));
  }
  return jumps;
}

// Biquad filter so beat detection reads only the real drum/cymbal band:
// jazz brushed cymbal (> 3.5 kHz) and boss/calm low drum (< 140 Hz).
function drumBand(mid, style) {
  const fc = style === "jazz" ? 3500 : 140;
  const hp = style === "jazz";
  const w = 2 * Math.PI * fc / SR, cw = Math.cos(w), sw = Math.sin(w), a = sw / (2 * 0.7);
  const b0 = hp ? (1 + cw) / 2 : (1 - cw) / 2;
  const b1 = hp ? -(1 + cw) : (1 - cw);
  const b2 = b0;
  const a0 = 1 + a, a1 = -2 * cw, a2 = 1 - a;
  const out = new Float32Array(mid.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < mid.length; i += 1) {
    const x = mid[i];
    const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    out[i] = Math.abs(y);
  }
  return out;
}

// Measure energy at one frequency (Goertzel) inside a short window around beats.
function toneEnergyAtBeats(mid, beatMap, freqHz) {
  const len = Math.round(0.03 * SR);
  const coeff = 2 * Math.cos(2 * Math.PI * freqHz / SR);
  let sum = 0, count = 0;
  for (const beat of beatMap.beats) {
    const start = beat.sample;
    if (start + len >= mid.length) continue;
    let s1 = 0, s2 = 0;
    for (let i = 0; i < len; i += 1) {
      const s0 = mid[start + i] + coeff * s1 - s2;
      s2 = s1; s1 = s0;
    }
    const power = s1 * s1 + s2 * s2 - coeff * s1 * s2;
    sum += Math.sqrt(Math.max(0, power)) / len;
    count += 1;
  }
  return count ? sum / count : 0;
}

// Onset strength: energy just after minus energy just before, per sample hop of 0.5ms.
function onsetAt(sig, sample, pre, post) {
  let a = 0, b = 0;
  for (let i = Math.max(0, sample - pre); i < sample; i += 1) a += sig[i];
  for (let i = sample; i < Math.min(sig.length, sample + post); i += 1) b += sig[i];
  return b / post - a / Math.max(1, pre);
}

function measuredBeatErrors(sig, beatMap) {
  const pre = Math.round(0.006 * SR), post = Math.round(0.012 * SR), win = Math.round(0.04 * SR);
  const errs = [];
  for (const beat of beatMap.beats) {
    const c = beat.sample;
    if (c + post >= sig.length) continue;
    // Beat 0 sits at sample 0: there is no "before", so judge it by how fast
    // the drum/cymbal rises right at the start (a softened first hit fails here).
    if (c < pre + 2) {
      let rise = 0;
      for (let i = 0; i < post; i += 1) rise = Math.max(rise, sig[i]);
      errs.push(rise > 0.01 ? 0 : 99);
      continue;
    }
    let best = c, bestV = -Infinity;
    for (let s = c - win; s <= c + win; s += 22) { // 0.5ms steps
      const v = onsetAt(sig, s, pre, post);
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
      const { L, R, mid, peak } = decodeWav(r.wav);
      assert.ok(peak <= 0.86, `peak ${peak} not clipped`);
      assert.ok(peak > 0.5, `peak ${peak} is not a whisper`);
      // No 1200 Hz beep spike at beats (old metronome tick must be completely gone).
      const e1200 = toneEnergyAtBeats(mid, r.beatMap, 1200);
      const eNeighbors = 0.5 * (toneEnergyAtBeats(mid, r.beatMap, 1000) + toneEnergyAtBeats(mid, r.beatMap, 1400));
      assert.ok(e1200 <= Math.max(eNeighbors * 2.5, 0.015), `1200 Hz beep detected (${e1200.toFixed(4)} vs neighbors ${eNeighbors.toFixed(4)})`);
      // Click check on the SIGNED stereo mix (catches +0.4 -> -0.4 polarity flips).
      const old = render({ kind: "music", style: "synthwave", mood: "dark", tempo: 104, length: 8, seed: 3 });
      const { L: oldL, R: oldR } = decodeWav(old.wav);
      const mine = signedSpread(L, R), ref = signedSpread(oldL, oldR);
      assert.ok(mine.p999 <= ref.p999 * 1.6 + 0.02, `typical signed jump ${mine.p999.toFixed(3)} vs old song ${ref.p999.toFixed(3)}`);
      assert.ok(mine.max <= Math.max(ref.max * 1.25, ref.max + 0.08), `worst signed jump ${mine.max.toFixed(3)} vs old song ${ref.max.toFixed(3)}`);
      assert.ok(Math.abs(r.duration - r.beatMap.durationSec) <= 1 / SR, `file length ${r.duration}s must match beat list ${r.beatMap.durationSec}s`);
      assert.equal(L[L.length - 1], 0);
      assert.equal(R[R.length - 1], 0);
      // Prove real low-drum body exists below every bass note (65.4 Hz) for boss/calm.
      if (style !== "jazz") {
        const sub = subDrumJumps(mid, r.beatMap);
        assert.ok(sub.length >= 8, `only ${sub.length} sub-bass beats checked`);
        const avgSub = sub.reduce((a, b) => a + b, 0) / sub.length;
        assert.ok(avgSub > 0.015, `sub-bass drum (46-54Hz) too weak (${avgSub.toFixed(4)})`);
      }
      // Measure beats strictly from the drum/cymbal band, never from a test beep.
      const errs = measuredBeatErrors(drumBand(mid, style), r.beatMap);
      assert.ok(errs.length >= 12, `only ${errs.length} beats checked`);
      const worst = Math.max(...errs);
      assert.ok(worst <= 5, `worst drum beat error ${worst.toFixed(2)}ms > 5ms`);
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

function decodeStereo(wav) {
  const dv = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  const n = (wav.length - 44) / 4;
  const L = new Float32Array(n), R = new Float32Array(n);
  let peak = 0;
  for (let i = 0; i < n; i += 1) {
    L[i] = dv.getInt16(44 + i * 4, true) / 32768;
    R[i] = dv.getInt16(44 + i * 4 + 2, true) / 32768;
    peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  }
  return { L, R, peak, n };
}

for (const style of Object.keys(TEMPOS)) {
  for (const intensity of Object.keys(TEMPOS[style])) {
    for (const seed of [11, 3]) {
      test(`${style}/${intensity} seed ${seed}: loop is exact length, signed seam clean, peak after fold, beats in time`, () => {
        const r = render({ kind: "music", style, intensity, loop: true, length: 8, seed });
        assert.equal(r.ok, true, r.error);
        assert.ok(Math.abs(r.duration - r.beatMap.durationSec) <= 1 / SR, `loop length ${r.duration}s vs beat list ${r.beatMap.durationSec}s`);
        const { L, R, peak, n } = decodeStereo(r.wav);
        assert.equal(n, Math.round(r.beatMap.durationSec * SR));
        assert.ok(peak <= 0.86, `peak ${peak} after loop fold not clipped`);
        assert.ok(peak > 0.5, `peak ${peak} is not a whisper`);
        // Signed stereo seam: last sample must step smoothly to first on repeat.
        const seamL = Math.abs(L[0] - L[n - 1]), seamR = Math.abs(R[0] - R[n - 1]);
        assert.ok(Math.max(seamL, seamR) < 0.05, `signed loop seam jump L:${seamL.toFixed(4)} R:${seamR.toFixed(4)} is a click`);
        const mid = new Float32Array(n);
        for (let i = 0; i < n; i += 1) mid[i] = 0.5 * (L[i] + R[i]);
        const errs = measuredBeatErrors(drumBand(mid, style), r.beatMap);
        assert.ok(Math.max(...errs) <= 5, `loop worst drum beat error ${Math.max(...errs).toFixed(2)}ms`);
      });
    }
  }
}

test("game music: requested length rounds to whole bars, like old synthwave", () => {
  // Old synthwave also renders whole sections (length 8 at 104bpm -> 6.92s).
  // Game music rounds to whole bars so the beat JSON always ends on a bar.
  for (const style of Object.keys(TEMPOS)) {
    for (const intensity of Object.keys(TEMPOS[style])) {
      const r = render({ kind: "music", style, intensity, length: 4, seed: 7 });
      assert.equal(r.ok, true, r.error);
      const barSec = 4 * 60 / r.beatMap.bpm;
      assert.ok(Math.abs(r.beatMap.durationSec / barSec - Math.round(r.beatMap.durationSec / barSec)) < 1e-9, `${style}/${intensity} not whole bars`);
      assert.ok(Math.abs(r.duration - r.beatMap.durationSec) <= 1 / SR, `${style}/${intensity} file length must match beat JSON`);
    }
  }
});

test("game music: the 9 saved listening WAVs match their beat JSON", async () => {
  const { readFile } = await import("node:fs/promises");
  for (const style of Object.keys(TEMPOS)) {
    for (const intensity of Object.keys(TEMPOS[style])) {
      const base = `audio/game-music/${style}_${intensity}`;
      const wav = new Uint8Array(await readFile(`${base}.wav`));
      const map = JSON.parse(await readFile(`${base}.beats.json`, "utf8"));
      const { L, mid, peak } = decodeWav(wav);
      assert.ok(Math.abs(L.length / SR - map.durationSec) <= 1 / SR, `${base} length ${L.length / SR}s vs ${map.durationSec}s`);
      assert.ok(peak <= 0.86 && peak > 0.5, `${base} peak ${peak}`);
      const e1200 = toneEnergyAtBeats(mid, map, 1200);
      const eNeighbors = 0.5 * (toneEnergyAtBeats(mid, map, 1000) + toneEnergyAtBeats(mid, map, 1400));
      assert.ok(e1200 <= Math.max(eNeighbors * 2.5, 0.015), `${base} 1200 Hz beep (${e1200.toFixed(4)} vs ${eNeighbors.toFixed(4)})`);
      if (style !== "jazz") {
        const sub = subDrumJumps(mid, map);
        const avgSub = sub.reduce((a, b) => a + b, 0) / sub.length;
        assert.ok(avgSub > 0.015, `${base} sub-bass drum (46-54Hz) too weak (${avgSub.toFixed(4)})`);
      }
      const errs = measuredBeatErrors(drumBand(mid, style), map);
      assert.ok(errs.length >= 12, `${base} only ${errs.length} beats`);
      assert.ok(map.beats.length >= 12, `${base} beat JSON has only ${map.beats.length} beats`);
      assert.ok(Math.max(...errs) <= 5, `${base} worst drum beat error ${Math.max(...errs).toFixed(2)}ms`);
    }
  }
});

test("bad game-music recipes are rejected, old synthwave still works unchanged", () => {
  // Typed tempo used to be required to reach this check; it must reject, not throw.
  assert.equal(render({ kind: "music", style: "jazz", intensity: "loud", tempo: 104, length: 6 }).ok, false);
  assert.equal(render({ kind: "music", style: "boss", intensity: "loud", tempo: 132, length: 6 }).ok, false);
  assert.equal(render({ kind: "music", style: "jazz", intensity: "loud", length: 6 }).ok, false);
  assert.equal(render({ kind: "music", style: "synthwave", intensity: "quiet", length: 6 }).ok, false);
  const badStyle = render({ kind: "music", style: "jaz", length: 6 });
  assert.equal(badStyle.ok, false);
  for (const s of ["synthwave", "outrun", "dreamwave", "chiptune", "jazz", "calm", "boss"]) {
    assert.ok(badStyle.error.includes(s), `style error missing ${s}: ${badStyle.error}`);
  }
  const old = render({ kind: "music", style: "synthwave", mood: "dark", tempo: 104, length: 6, seed: 3 });
  assert.equal(old.ok, true, old.error);
  assert.equal(old.beatMap, undefined, "old path must not gain a beatMap");
  const again = render({ kind: "music", style: "synthwave", mood: "dark", tempo: 104, length: 6, seed: 3 });
  assert.deepEqual([...old.wav], [...again.wav]);
});
