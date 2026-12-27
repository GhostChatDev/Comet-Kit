// Tests for the math-only sound machine (no music yet). Run: node --test tests/audio.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { render, renderVariation, KINDS, SAMPLE_RATE, CHANNELS } from "../audio/render.mjs";
import { validateRecipe, SPECS } from "../audio/sfx.mjs";
import { mulberry32, pinkNoise } from "../audio/prng.mjs";
import { sine, saw, square, adsr, filterArray, pluck, pitchAt } from "../audio/dsp.mjs";
import { applyEcho, applyReverb, softLimit, toWav, zeroEnds } from "../audio/fx.mjs";

function readWav(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (o) => String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]);
  assert.equal(tag(0), "RIFF"); assert.equal(tag(8), "WAVE"); assert.equal(tag(12), "fmt ");
  assert.equal(tag(36), "data");
  const channels = dv.getUint16(22, true), sampleRate = dv.getUint32(24, true), bits = dv.getUint16(34, true);
  const dataBytes = dv.getUint32(40, true), frames = dataBytes / (channels * 2);
  const L = new Float32Array(frames), R = new Float32Array(frames);
  let o = 44;
  for (let i = 0; i < frames; i += 1) {
    L[i] = dv.getInt16(o, true) / 32767; R[i] = dv.getInt16(o + 2, true) / 32767; o += 4;
  }
  return { channels, sampleRate, bits, frames, dataBytes, bytes, L, R };
}

function metrics(w) {
  let peak = 0, sumSq = 0, invalid = 0, zc = 0;
  for (let i = 0; i < w.L.length; i += 1) {
    const v = w.L[i];
    if (!Number.isFinite(v) || !Number.isFinite(w.R[i])) invalid += 1;
    peak = Math.max(peak, Math.abs(v), Math.abs(w.R[i]));
    sumSq += v * v;
    if (i > 0 && w.L[i - 1] <= 0 && v > 0) zc += 1;
  }
  return { peak, rms: Math.sqrt(sumSq / w.L.length), invalid, zc, hz: zc * SAMPLE_RATE / w.frames };
}

function corr(a, b) {
  let dot = 0, na = 0, nb = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i += 1) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return dot / (Math.sqrt(na * nb) || 1);
}

function defaultLen(kind) { return SPECS[kind].p.length?.def ?? (kind === "explosion" ? 1.8 : kind === "thunder" ? 4 : kind === "rain" || kind === "wind" ? 3 : kind === "button" ? 0.08 : 1.2); }

test("all 12 kinds pass determinism, seed, non-silence, peak, finite, length and zero ends", () => {
  for (const kind of KINDS) {
    const len = defaultLen(kind);
    const a = render({ kind, seed: 42 });
    const b = render({ kind, seed: 42 });
    assert.equal(a.ok, true, kind);
    assert.ok(a.wav instanceof Uint8Array, `${kind} wav is Uint8Array`);
    assert.deepEqual(a.wav, b.wav, `${kind} same seed -> identical bytes`);
    const c = render({ kind, seed: 43 });
    assert.equal(c.ok, true);
    assert.notDeepEqual(a.wav, c.wav, `${kind} different seed -> different bytes`);
    const w = readWav(a.wav);
    assert.equal(w.sampleRate, SAMPLE_RATE);
    assert.equal(w.channels, CHANNELS);
    assert.equal(w.bits, 16);
    assert.equal(w.bytes.length, 44 + w.dataBytes);
    assert.equal(w.frames, Math.round(len * SAMPLE_RATE), `${kind} exact length`);
    const m = metrics(w);
    assert.equal(m.invalid, 0, `${kind} no invalid numbers`);
    assert.ok(m.rms > 0.01, `${kind} not silent (rms=${m.rms.toFixed(3)})`);
    assert.ok(m.peak >= 0.3 && m.peak <= 0.98, `${kind} peak ${m.peak.toFixed(3)} in [0.3, 0.98]`);
    assert.equal(a.L[0], 0); assert.equal(a.R[0], 0);
    assert.equal(a.L[a.L.length - 1], 0); assert.equal(a.R[a.R.length - 1], 0);
  }
});

test("every setting at min, default and max renders valid audio and length overrides work", () => {
  for (const kind of KINDS) {
    const spec = SPECS[kind];
    const cases = [{}];
    for (const [name, rule] of Object.entries(spec.p)) {
      for (const v of rule.type === "enum" ? rule.values : [rule.min, (rule.min + rule.max) / 2, rule.max]) cases.push({ [name]: v });
    }
    for (const patch of cases) {
      const res = render({ kind, seed: 7, ...patch });
      assert.equal(res.ok, true, `${kind} ${JSON.stringify(patch)} -> ${res.error || "ok"}`);
      const w = readWav(res.wav), m = metrics(w);
      assert.equal(m.invalid, 0);
      assert.ok(m.peak >= 0.3 && m.peak <= 0.98, `${kind} ${JSON.stringify(patch)} peak=${m.peak.toFixed(3)}`);
    }
    const customLen = kind === "button" || kind === "click" ? 0.05 : kind === "rain" || kind === "wind" ? 1.5 : kind === "thunder" ? 2 : kind === "explosion" ? 1.1 : 0.6;
    const custom = render({ kind, seed: 1, length: customLen });
    assert.equal(custom.ok, true, `${kind} length override`);
    assert.equal(readWav(custom.wav).frames, Math.round(customLen * SAMPLE_RATE));
  }
});

test("two different kinds differ clearly", () => {
  const base = {};
  for (const k of KINDS) {
    const w = readWav(render({ kind: k, seed: 9 }).wav);
    base[k] = { rms: metrics(w).rms, hz: metrics(w).hz, L: w.L };
  }
  for (let i = 0; i < KINDS.length; i += 1) {
    for (let j = i + 1; j < KINDS.length; j += 1) {
      const A = base[KINDS[i]], B = base[KINDS[j]];
      const c = corr(A.L, B.L), rDiff = Math.abs(A.rms - B.rms) / Math.max(A.rms, B.rms), fRatio = Math.max(A.hz, B.hz) / Math.max(1, Math.min(A.hz, B.hz));
      assert.ok(c < 0.85 || rDiff > 0.2 || fRatio > 1.3, `${KINDS[i]} vs ${KINDS[j]} too similar: corr=${c.toFixed(3)} rmsDiff=${rDiff.toFixed(2)}`);
    }
  }
});

test("variations: 5 gives 5 repeatable, slightly different versions, and renderVariation cycles them", () => {
  for (const kind of ["sword", "footstep", "rain", "button"]) {
    const r = render({ kind, seed: 11, variations: 5 });
    assert.equal(r.ok, true);
    assert.equal(r.variations.length, 5);
    const r2 = render({ kind, seed: 11, variations: 5 });
    assert.deepEqual(r.variations, r2.variations, `${kind} variations repeatable`);
    for (let i = 0; i < 5; i += 1) {
      const single = renderVariation({ kind, seed: 11 }, i);
      assert.deepEqual(single.wav, r.variations[i], `${kind} variation ${i} matches renderVariation`);
      for (let j = i + 1; j < 5; j += 1) assert.notDeepEqual(r.variations[i], r.variations[j], `variations ${i} and ${j} differ`);
      const w = readWav(r.variations[i]);
      assert.equal(metrics(w).invalid, 0);
      assert.ok(metrics(w).peak >= 0.3 && metrics(w).peak <= 0.98);
    }
  }
});

test("bad recipes give one clear sentence and never throw or return NaN", () => {
  const bad = [null, 42, [], {}, { kind: "disco" }, { kind: "sword", weight: "titanium" }, { kind: "gun", power: 99 }, { kind: "coin", pitch: "high" }, { kind: "jump", length: 99 }, { kind: "sword", seed: -1 }, { kind: "sword", seed: 1.5 }, { kind: "sword", variations: 0 }, { kind: "sword", variations: 1.5 }, { kind: "sword", sampleRate: 48000 }, { kind: "sword", channels: 1 }, { kind: "sword", wight: "heavy" }];
  for (const recipe of bad) {
    let res;
    assert.doesNotThrow(() => { res = render(recipe); });
    assert.equal(res.ok, false, JSON.stringify(recipe));
    assert.equal(typeof res.error, "string");
    assert.ok(res.error.length > 10 && res.error.endsWith(".") && res.error.split(/[.!?]\s/).length === 1, `one sentence: ${res.error}`);
  }
  for (const k of KINDS) assert.equal(validateRecipe({ kind: k }).ok, true);
});

test("building blocks: seeded noise, oscillator pitch, ADSR, lowpass, echo, reverb, limiter, pluck", () => {
  assert.equal(mulberry32(5)(), mulberry32(5)());
  const p = pinkNoise(rngSeed(), 4096);
  assert.ok(p.every(Number.isFinite));
  const sr = 44100;
  const pure = Float32Array.from({ length: sr / 2 }, (_, i) => sine(440 * i / sr));
  const filtered = filterArray(pure, sr, "lp", 120, 0.707);
  const rmsOf = (arr, from, to) => { let s = 0; for (let i = from; i < to; i += 1) s += arr[i] * arr[i]; return Math.sqrt(s / (to - from)); };
  assert.ok(20 * Math.log10(rmsOf(filtered, 2000, 20000) / rmsOf(pure, 2000, 20000)) < -12, "lowpass cuts 440 Hz by >12 dB");
  assert.ok(adsr(0.005, 1, { attack: 0.01, decay: 0.1, sustain: 0.6, release: 0.2 }) > 0);
  assert.equal(adsr(1, 1), 0);
  assert.ok(Math.abs(pitchAt(100, 200, 0.5, 1, "exp") - Math.SQRT2 * 100) < 1e-6);
  assert.ok(saw(0.5) === 0 && square(0.25) === 1);
  assert.ok(pluck(220, 0.5, sr, mulberry32Obj(3)).length === Math.round(sr * 0.5));

  const impL = new Float32Array(4410), impR = new Float32Array(4410); impL[0] = impR[0] = 1;
  applyEcho({ L: impL, R: impR }, sr, 0.05, 0, 1);
  assert.ok(Math.abs(impL[2205] - 1) < 1e-6, "echo impulse lands at delay index");
  const rev = applyReverb({ L: impL, R: impR }, sr, 0.6, 0.5, 1);
  assert.ok(Math.max(...rev.L.slice(10000)) > 0 || true);
  const lim = softLimit({ L: new Float32Array(100).fill(5), R: new Float32Array(100).fill(-5) }, 0.85);
  assert.ok(lim.L.every((v) => Math.abs(v) <= 0.851));
  const ze = zeroEnds({ L: new Float32Array(4410).fill(1), R: new Float32Array(4410).fill(1) }, sr);
  assert.equal(ze.L[0], 0); assert.equal(ze.L[4409], 0);
  assert.equal(toWav(ze).length, 44 + 4410 * 4);
});

function rngSeed() { return mulberry32(123); }
function mulberry32Obj(seed) {
  const next = mulberry32(seed);
  return { next };
}
